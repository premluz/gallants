// A Fellowship assisting a Chapter, as the Keep enforces it (ADR-023, decision 15):
// which Fellowship scopes a Chapter's Marshal is listed, what of them the Marshal is
// served, and whether a Summons may name a Fellowship's member.

import {
  ASSIST_ROSTER_TYPES,
  canRead,
  circleScopeOf,
  EVENT,
  type Fellows,
  foundingKeyOf,
  type Hex,
  isAssisting,
  reduceEvents,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { NO_ENTITY, READER_TYPES } from "./ruleTables.ts";

type Load = (
  scope: string,
  entity: string,
  types: readonly string[],
) => Promise<SignedEvent[]>;

const AGREEMENT: readonly string[] = [EVENT.assistAgreed];
const NO_PARTICIPANTS: ReadonlySet<string> = new Set();
/** A lent roster is read as the Fellowship's own Marshal reads it, and no further. */
const AS_ITS_MARSHAL = {
  isMember: () => true,
  holds: (_persona: Hex, role: string) => role === "marshal",
  isOrderMember: () => false,
};

const textOf = (event: SignedEvent, field: string): string | null => {
  const value = event.payload?.[field];
  return typeof value === "string" ? value : null;
};

export class AssistRules {
  private readonly load: Load;
  private readonly root: Hex;
  private readonly agreedChapters: (fellowship: string) => Promise<string[]>;

  constructor(
    load: Load,
    root: Hex,
    agreedChapters: (fellowship: string) => Promise<string[]>,
  ) {
    this.load = load;
    this.root = root;
    this.agreedChapters = agreedChapters;
  }

  /** The Fellowship's log as far as it decides who assists and who is a member. */
  private async stateOf(fellowship: string) {
    const types = [...READER_TYPES, EVENT.assistAgreed];
    return reduceEvents(
      await this.load(fellowship, NO_ENTITY, types),
      this.root,
    );
  }

  private async isMarshal(chapter: Hex, persona: Hex): Promise<boolean> {
    const scope = circleScopeOf(chapter);
    const log = await this.load(scope, NO_ENTITY, READER_TYPES);
    return scopeReaders(log, scope, this.root).holds(persona, "marshal");
  }

  /**
   * Chapters an agreement in `fellowship` names, standing or ended, where `persona`
   * is a Marshal. An ended one still lists the scope, so the device is served the end.
   */
  async chaptersOf(fellowship: string, persona: Hex): Promise<Hex[]> {
    // From the Keep's own note: an ended agreement's payload is erased (ADR-009).
    const named = await this.agreedChapters(fellowship);
    const chapters: Hex[] = [];
    for (const chapter of named) {
      if (await this.isMarshal(chapter, persona)) chapters.push(chapter);
    }
    return chapters;
  }

  /**
   * What a Marshal of an assisted Chapter is served from the Fellowship's scope, or
   * null when no agreement ever named a Chapter of theirs: the roster while one
   * stands, then only the agreements and their redactions.
   */
  async lent(
    fellowship: string,
    persona: Hex,
  ): Promise<((event: SignedEvent) => boolean) | null> {
    const chapters = await this.chaptersOf(fellowship, persona);
    if (chapters.length === 0) return null;
    const state = await this.stateOf(fellowship);
    const stands = chapters.some((chapter) => isAssisting(state, chapter));
    const types = stands ? ASSIST_ROSTER_TYPES : AGREEMENT;
    const reads = (event: SignedEvent) =>
      types.includes(event.header.type) &&
      canRead(event, persona, AS_ITS_MARSHAL, NO_PARTICIPANTS);
    const served = new Set(
      (await this.load(fellowship, NO_ENTITY, types))
        .filter(reads)
        .map((event) => event.id),
    );
    return (event) =>
      reads(event) ||
      (event.header.type === EVENT.redacted &&
        served.has(textOf(event, "target") ?? ""));
  }

  /**
   * For a Summons naming a Fellowship: whether that Fellowship assists the Summons'
   * Chapter now and the Gallant is its member. Null for any other event, whose
   * Summons was checked when it arrived.
   */
  async fellowsFor(event: SignedEvent): Promise<Fellows | null> {
    const named = textOf(event, "fellowship");
    const chapter = foundingKeyOf(event.header.scope);
    if (event.header.type !== EVENT.summonsSent || named === null) return null;
    if (chapter === null || foundingKeyOf(named) === null) return () => false;
    const state = await this.stateOf(named);
    return (fellowship, gallant) =>
      fellowship === named &&
      isAssisting(state, chapter) &&
      state.memberships[gallant]?.status === "member";
  }
}
