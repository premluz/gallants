// Signs and keeps one Circle event as the right persona, citing the right grant. The
// device checks what it can; the Keep decides on sync (REQ-123).
import {
  type Action,
  derivePersonaKeys,
  EVENT,
  type Hex,
  type JsonObject,
  type KeyPair,
  membershipEntity,
  type PersonaKind,
  roleAllows,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import type { RootSecretVault } from "../platform/rootSecretVault.ts";
import type { StoreClient } from "../store/storeClient.ts";
import { circleEvent } from "./circleEvents.ts";

export interface CircleDeps {
  vault: RootSecretVault;
  store: () => Promise<StoreClient>;
  now: () => number;
}

export const PERSONA_KINDS: readonly PersonaKind[] = ["named", "masked"];

type What = {
  type: string;
  auth: Hex | null;
  entity?: Hex;
  /** Defaults to the Circle's members. */
  visibility?: string;
};

export function createCircleWriter(deps: CircleDeps) {
  const personas = async () => derivePersonaKeys(await deps.vault.open());

  const hasJoined = async (persona: KeyPair, scope: string) =>
    (await (await deps.store()).circles(persona.publicKey)).some(
      (circle) => circle.scope === scope,
    );

  /** The one persona of this device that joined the Circle (REQ-035). */
  async function actor(scope: string): Promise<KeyPair> {
    const keys = await personas();
    for (const kind of PERSONA_KINDS) {
      if (await hasJoined(keys[kind], scope)) return keys[kind];
    }
    throw new Error(`Circles: no persona of this device joined ${scope}`);
  }

  /** `after` is a clock value the event must come after, such as an invite's. */
  async function record(
    by: KeyPair,
    scope: string,
    what: What,
    payload: JsonObject,
    after = 0,
  ): Promise<void> {
    const store = await deps.store();
    const head = await store.head(scope, what.type, by.publicKey);
    const seed = {
      now: deps.now(),
      lamport: Math.max(head.lamport, after) + 1,
      entity: what.entity ?? randomId(),
      salt: randomId(),
    };
    await store.record(circleEvent(by, scope, what, payload, seed));
  }

  /** The actor's working grant that allows `action`, to cite as the event's `auth`. */
  async function authority(scope: string, action: Action) {
    const by = await actor(scope);
    const view = await (await deps.store()).circle(scope);
    const grant = view.grants.find(
      (g) =>
        g.grantee === by.publicKey && g.isHeld && roleAllows(g.role, action),
    );
    if (grant === undefined) {
      throw new Error(`Circles: no role of yours here allows ${action}`);
    }
    return { by, grant };
  }

  /** The keys of one of this device's personas, by its public key. */
  async function keysOf(persona: Hex): Promise<KeyPair> {
    const { named, masked } = await personas();
    const keys = [named, masked].find((k) => k.publicKey === persona);
    if (keys === undefined) throw new Error("not a persona of this device");
    return keys;
  }

  return {
    personas,
    keysOf,
    actor,
    authority,
    record,
    async act(scope: string, action: Action, what: What, payload: JsonObject) {
      const { by, grant } = await authority(scope, action);
      await record(by, scope, { ...what, auth: grant.id }, payload);
    },
    async join(
      persona: PersonaKind,
      scope: string,
      payload: JsonObject,
      after: number,
    ): Promise<string> {
      const keys = await personas();
      const other = keys[persona === "named" ? "masked" : "named"];
      if (await hasJoined(other, scope)) {
        throw new Error("Circles: your other persona already joined here");
      }
      const by = keys[persona];
      const what = {
        type: EVENT.membershipJoined,
        auth: null,
        entity: membershipEntity(scope, by.publicKey),
      };
      await record(by, scope, what, { visor: persona, ...payload }, after);
      return scope;
    },
  };
}
