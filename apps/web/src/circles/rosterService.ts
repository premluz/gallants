// A member's card in each Circle they joined, leaving, and a Steward's confirmation
// of a regulated craft (ADR-023, decisions 1 and 3). Signed and kept on the device
// first (REQ-046); a card can lag the profile until the device next writes it.
import {
  cardEntity,
  cardWrites,
  EVENT,
  type Hex,
  type KeyPair,
  membershipEntity,
  personaScopeOf,
} from "@gallants/protocol";
import {
  type CircleDeps,
  createCircleWriter,
  PERSONA_KINDS,
} from "./circleWriter.ts";

export interface RosterService {
  /**
   * Writes to each Circle's card what differs from the persona's profile, a field the
   * profile lost as empty. Returns how many events it wrote; none when all agree.
   */
  syncCards(): Promise<number>;
  /** Empties the card, then leaves the Circle. */
  leave(scope: string): Promise<void>;
  /** Says a credential was seen; nothing of it is stored (REQ-067). */
  confirmCraft(scope: string, member: Hex, craft: string): Promise<void>;
  /** A redaction is its author's, so only the Steward who confirmed withdraws. */
  withdrawConfirmation(scope: string, id: Hex): Promise<void>;
}

const WITHDRAWN = "withdrawn";
type Fields = { readonly [name: string]: string };

type Context = {
  deps: CircleDeps;
  writer: ReturnType<typeof createCircleWriter>;
};

async function writeCard(
  { deps, writer }: Context,
  by: KeyPair,
  scope: string,
  profile: Fields,
): Promise<number> {
  const { roster } = await (await deps.store()).circle(scope);
  const mine = roster.find((entry) => entry.persona === by.publicKey);
  const writes = cardWrites(profile, mine?.fields ?? {});
  for (const { audience, fields } of writes) {
    const what = {
      type: EVENT.profileSet,
      auth: null,
      entity: cardEntity(scope, by.publicKey),
      visibility: audience,
    };
    await writer.record(by, scope, what, { fields });
  }
  return writes.length;
}

async function syncCards(context: Context): Promise<number> {
  const keys = await context.writer.personas();
  const store = await context.deps.store();
  let written = 0;
  for (const kind of PERSONA_KINDS) {
    const by = keys[kind];
    const scope = personaScopeOf(by.publicKey);
    const profile = await store.profile(scope, by.publicKey);
    if (profile === null || profile.removed) continue;
    for (const circle of await store.circles(by.publicKey)) {
      // A card counts only from a standing member; the Keep refuses any other.
      if (circle.status !== "member") continue;
      written += await writeCard(context, by, circle.scope, profile.fields);
    }
  }
  return written;
}

export function createRosterService(deps: CircleDeps): RosterService {
  const writer = createCircleWriter(deps);
  const context = { deps, writer };
  return {
    syncCards: () => syncCards(context),
    async leave(scope) {
      const by = await writer.actor(scope);
      await writeCard(context, by, scope, {});
      const entity = membershipEntity(scope, by.publicKey);
      const what = { type: EVENT.membershipLeft, auth: null, entity };
      await writer.record(by, scope, what, {});
    },
    confirmCraft: (scope, member, craft) =>
      writer.act(
        scope,
        "manage_members",
        { type: EVENT.craftConfirmed, auth: null },
        { member, craft },
      ),
    async withdrawConfirmation(scope, id) {
      const by = await writer.actor(scope);
      const what = { type: EVENT.redacted, auth: null };
      await writer.record(by, scope, what, { target: id, reason: WITHDRAWN });
    },
  };
}
