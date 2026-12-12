// Writes moderation (ADR-028, decisions 1 to 6), each event kept on the device first and
// sent with the next sync, so the queue is worked offline and shows as pending until
// the Keep accepts it (decision 15). Each event carries its form's audience and cites
// the grant the device found; the Keep decides on sync (REQ-123).
import {
  EVENT,
  type FlagReason,
  type Hex,
  type JsonObject,
  MAX_FLAGS_PER_OUTCOME,
  MODERATION_AUDIENCES,
  type SanctionKind,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import type {
  FlagGroup,
  ModerationRights,
  ModerationView,
  SanctionItem,
  TargetKind,
} from "../store/moderationMessages.ts";

/** What a Warden may remove (decision 3); Reports, grants and the rest never. */
export const REMOVABLE: readonly TargetKind[] = [
  "post",
  "comment",
  "quest",
  "muster",
];

export class ModerationError extends Error {
  constructor(what: string) {
    super(`Moderation: ${what}`);
    this.name = "ModerationError";
  }
}

/** The Circle and the persona of this device that writes there. */
export type At = Pick<ModerationRights, "scope" | "persona">;

export type Imposition = {
  member: Hex;
  kind: SanctionKind;
  reason: string;
  /** UTC milliseconds; a suspension needs it, other kinds carry none. */
  until: number | null;
  flags: readonly string[];
};

const audience = (type: string): string => {
  const visibility = MODERATION_AUDIENCES[type];
  if (visibility === undefined) throw new ModerationError(`no form ${type}`);
  return visibility;
};

function given(text: string, what: string): string {
  const trimmed = text.trim();
  if (trimmed === "") throw new ModerationError(`give ${what}`);
  return trimmed;
}

function flagIds(ids: readonly string[]): string[] {
  if (ids.length > MAX_FLAGS_PER_OUTCOME) {
    throw new ModerationError(`close at most ${MAX_FLAGS_PER_OUTCOME} flags`);
  }
  return [...ids];
}

const grantOf = (grant: Hex | null, action: string): Hex => {
  if (grant === null) throw new ModerationError(`no role of yours ${action}`);
  return grant;
};

/** Only the fields a sanction holds; a suspension must end after `now`. */
export function impositionPayload(s: Imposition, now: number): JsonObject {
  const reason = given(s.reason, "a reason");
  const payload: JsonObject = {
    member: s.member,
    kind: s.kind,
    reason,
    flags: flagIds(s.flags),
  };
  if (s.kind !== "suspension") return payload;
  if (s.until === null || s.until <= now) {
    throw new ModerationError("a suspension needs an end in the future");
  }
  return { ...payload, until: s.until };
}

export function createModerationService(deps: CircleDeps) {
  const writer = createCircleWriter(deps);

  async function write(
    rights: At,
    type: string,
    auth: Hex | null,
    payload: JsonObject,
    entity: Hex = randomId(),
  ): Promise<void> {
    const by = await writer.keysOf(rights.persona);
    const what = { type, entity, auth, visibility: audience(type) };
    await writer.record(by, rights.scope, what, payload);
  }

  const handling = (rights: ModerationRights) =>
    grantOf(rights.flagsGrant, "handles flags here");

  return {
    async view(): Promise<ModerationView> {
      const { named, masked } = await writer.personas();
      const store = await deps.store();
      return store.moderation([named.publicKey, masked.publicKey]);
    },
    /** Any reader may flag; the flag goes to Wardens and Stewards only. */
    async flag(rights: At, target: string, reason: FlagReason, note: string) {
      const payload: JsonObject = { target, reason };
      if (note.trim() !== "") payload.note = note.trim();
      await write(rights, EVENT.flagRaised, null, payload);
    },
    async dismiss(group: FlagGroup, rights: ModerationRights, reason: string) {
      const flags = flagIds(group.flags.map((f) => f.id));
      const payload = { flags, reason: given(reason, "a reason") };
      await write(rights, EVENT.flagDismissed, handling(rights), payload);
    },
    async remove(group: FlagGroup, rights: ModerationRights, reason: string) {
      if (!REMOVABLE.includes(group.kind)) {
        throw new ModerationError(`a ${group.kind} cannot be removed`);
      }
      const payload = {
        target: group.target,
        reason: given(reason, "a reason"),
        flags: flagIds(group.flags.map((f) => f.id)),
      };
      await write(rights, EVENT.contentRemoved, handling(rights), payload);
    },
    async impose(rights: ModerationRights, imposition: Imposition) {
      if (imposition.member === rights.persona) {
        throw new ModerationError("no one sanctions themselves");
      }
      const payload = impositionPayload(imposition, deps.now());
      const auth = grantOf(rights.sanctionGrant, "imposes sanctions here");
      await write(rights, EVENT.sanctionImposed, auth, payload);
    },
    /** The sanctioned member's one appeal, on the sanction's entity. */
    async appeal(
      sanction: SanctionItem,
      rights: ModerationRights,
      text: string,
    ) {
      const payload = { sanction: sanction.id, text: given(text, "your case") };
      const { entity } = sanction;
      await write(rights, EVENT.sanctionAppealed, null, payload, entity);
    },
    async review(
      sanction: SanctionItem,
      rights: ModerationRights,
      upheld: boolean,
      reason: string,
    ) {
      const auth = grantOf(rights.reviewGrant, "reviews appeals here");
      const payload = {
        sanction: sanction.id,
        upheld,
        reason: given(reason, "a reason"),
      };
      const { entity } = sanction;
      await write(rights, EVENT.sanctionReviewed, auth, payload, entity);
    },
  };
}

export type ModerationService = ReturnType<typeof createModerationService>;
