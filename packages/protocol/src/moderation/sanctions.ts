// Sanctions as the authority checks read them (ADR-028, decisions 4 to 6). Like a
// revocation, a sanction or a review acts only on events with a higher lamport than its
// own, so every check moves to a strictly lower lamport and the recursion through
// `SanctionRules` terminates.
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { compareEvents } from "../order.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { readText } from "../schemas.ts";
import {
  APPEAL_AUDIENCE,
  isSanctionKind,
  SANCTION_AUDIENCE,
  type SanctionKind,
} from "./forms.ts";

import type { Sanction, SanctionRules, Sanctions } from "./sanctionTypes.ts";

export type { Sanction, SanctionRules, Sanctions } from "./sanctionTypes.ts";

function parse(event: SignedEvent): Sanction | null {
  const { payload } = event;
  if (payload === null || !isSanctionKind(payload.kind)) return null;
  const until = typeof payload.until === "number" ? payload.until : null;
  // A suspension without an end would be an expulsion that no join could see.
  if (payload.kind === "suspension" && until === null) return null;
  return {
    event,
    member: readText(payload, "member"),
    kind: payload.kind,
    until: payload.kind === "suspension" ? until : null,
  };
}

const THREAD: ReadonlySet<string> = new Set([
  EVENT.sanctionAppealed,
  EVENT.sanctionReviewed,
]);

const sanctionNamed = (event: SignedEvent) =>
  event.payload === null || !THREAD.has(event.header.type)
    ? null
    : readText(event.payload, "sanction");

const sameThread = (event: SignedEvent, sanction: SignedEvent) =>
  event.header.entity === sanction.header.entity &&
  event.header.scope === sanction.header.scope &&
  event.header.lamport > sanction.header.lamport;

/** An Order-wide sanction holds in every Circle and in the Order (decision 4). */
const reaches = (sanction: Sanction, scope: string) =>
  sanction.event.header.scope === scope ||
  sanction.event.header.scope === ORDER_SCOPE;

const push = <T>(map: Map<string, T[]>, key: string, item: T) =>
  map.set(key, [...(map.get(key) ?? []), item]);

class SanctionIndex implements Sanctions {
  private readonly byId = new Map<string, Sanction>();
  private readonly byMember = new Map<Hex, Sanction[]>();
  private readonly appeals = new Map<string, SignedEvent>();
  private readonly reviews = new Map<string, SignedEvent[]>();
  private readonly standing = new Map<string, boolean>();
  private readonly rules: SanctionRules;

  /** `ordered` is in protocol order, so the first appeal met is the one that counts. */
  constructor(ordered: readonly SignedEvent[], rules: SanctionRules) {
    this.rules = rules;
    for (const event of ordered) {
      const sanction =
        event.header.type === EVENT.sanctionImposed ? parse(event) : null;
      if (sanction !== null) {
        this.byId.set(event.id, sanction);
        push(this.byMember, sanction.member, sanction);
      }
      this.thread(event);
    }
  }

  private thread(event: SignedEvent): void {
    const { type, author, visibility } = event.header;
    const named = sanctionNamed(event);
    const sanction = named === null ? undefined : this.byId.get(named);
    if (named === null || sanction === undefined) return;
    if (!sameThread(event, sanction.event)) return;
    const isAppeal =
      type === EVENT.sanctionAppealed &&
      author === sanction.member &&
      visibility === APPEAL_AUDIENCE;
    if (isAppeal && !this.appeals.has(named)) this.appeals.set(named, event);
    if (type === EVENT.sanctionReviewed) push(this.reviews, named, event);
  }

  stands(event: SignedEvent): boolean {
    const known = this.standing.get(event.id);
    if (known !== undefined) return known;
    const sanction = this.byId.get(event.id);
    const decision =
      sanction !== undefined &&
      sanction.member !== event.header.author &&
      event.header.visibility === SANCTION_AUDIENCE &&
      this.rules.imposes(event);
    this.standing.set(event.id, decision);
    return decision;
  }

  appealOf(sanctionId: string): SignedEvent | null {
    return this.appeals.get(sanctionId) ?? null;
  }

  reviewOf(sanctionId: string): SignedEvent | null {
    const sanction = this.byId.get(sanctionId);
    if (sanction === undefined) return null;
    return this.reviewBelow(sanction.event, Number.POSITIVE_INFINITY);
  }

  private counts(review: SignedEvent, sanction: SignedEvent): boolean {
    const appeal = this.appeals.get(sanction.id);
    return (
      appeal !== undefined &&
      compareEvents(appeal, review) < 0 &&
      review.header.author !== sanction.header.author &&
      review.header.visibility === SANCTION_AUDIENCE &&
      this.rules.reviews(review)
    );
  }

  /** The first counting review below `lamport`; reviews after it change nothing. */
  private reviewBelow(sanction: SignedEvent, lamport: number) {
    for (const review of this.reviews.get(sanction.id) ?? []) {
      if (review.header.lamport >= lamport) return null;
      if (this.counts(review, sanction)) return review;
    }
    return null;
  }

  private inForce(sanction: Sanction, lamport: number): boolean {
    if (sanction.event.header.lamport >= lamport) return false;
    if (!this.stands(sanction.event)) return false;
    const review = this.reviewBelow(sanction.event, lamport);
    return review === null || review.payload?.upheld !== false;
  }

  private holding(scope: string, persona: Hex, kind: SanctionKind) {
    return (this.byMember.get(persona) ?? []).filter(
      (sanction) => sanction.kind === kind && reaches(sanction, scope),
    );
  }

  suspendedAt(scope: string, persona: Hex, lamport: number, at: number) {
    return this.holding(scope, persona, "suspension").some(
      (sanction) =>
        this.inForce(sanction, lamport) && at < (sanction.until ?? at),
    );
  }

  expelledAt(scope: string, persona: Hex, lamport: number) {
    return this.holding(scope, persona, "expulsion").some((sanction) =>
      this.inForce(sanction, lamport),
    );
  }

  barredAt(scope: string, persona: Hex, lamport: number, at: number) {
    return (
      this.expelledAt(scope, persona, lamport) ||
      this.suspendedAt(scope, persona, lamport, at)
    );
  }

  clearNow(scope: string, persona: Hex, now?: number) {
    const ever = Number.POSITIVE_INFINITY;
    if (this.expelledAt(scope, persona, ever)) return false;
    return now === undefined || !this.suspendedAt(scope, persona, ever, now);
  }
}

export function indexSanctions(
  ordered: readonly SignedEvent[],
  rules: SanctionRules,
): Sanctions {
  return new SanctionIndex(ordered, rules);
}
