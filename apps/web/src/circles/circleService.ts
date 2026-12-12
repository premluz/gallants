// Founding, inviting, joining and the Steward's work in a Circle (ADR-020), as signed
// events kept on the device first (REQ-046). The Keep decides on the next sync.
import {
  circleScopeOf,
  EVENT,
  generateRootSecret,
  type Hex,
  INVITE_VALIDITY_MS,
  MAX_INVITE_USES,
  membershipEntity,
  type PersonaKind,
  type Role,
  signInvite,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import type { CircleSummary, CircleView } from "../store/circleMessages.ts";
import {
  type Founding,
  foundingEvents,
  foundingKeyPair,
  inviteCode,
  parseCircleCode,
  parseInviteCode,
} from "./circleEvents.ts";
import {
  type CircleDeps,
  createCircleWriter,
  PERSONA_KINDS,
} from "./circleWriter.ts";

export type { CircleDeps };
export type CircleEntry = CircleSummary & { persona: PersonaKind };

export interface CircleService {
  /** The Circles either persona joined, the named persona's first. */
  list(): Promise<CircleEntry[]>;
  view(scope: string): Promise<CircleView>;
  /** Returns the new Circle's scope; it waits on the device until recognized. */
  found(founding: Founding): Promise<string>;
  /**
   * An invite code from a Steward's grant, valid for seven days (decision 6); `uses`
   * joins it admits, 1 to MAX_INVITE_USES (ADR-028, decision 11).
   */
  invite(scope: string, uses?: number): Promise<string>;
  /** An invite code, or a Circle code to ask to join; returns the Circle's scope. */
  join(code: string, persona: PersonaKind): Promise<string>;
  admit(scope: string, member: Hex): Promise<void>;
  vouch(scope: string, member: Hex): Promise<void>;
  /** Grants `role`; for `gallant` this confirms an Accolade (decision 7). */
  grant(scope: string, member: Hex, role: Role): Promise<void>;
  revoke(scope: string, grantId: Hex): Promise<void>;
}

export class CircleCodeError extends Error {
  constructor() {
    super("Circles: this is neither an invite code nor a Circle code");
    this.name = "CircleCodeError";
  }
}

export function createCircleService(deps: CircleDeps): CircleService {
  const writer = createCircleWriter(deps);
  const { act } = writer;

  return {
    async list() {
      const keys = await writer.personas();
      const store = await deps.store();
      const entries: CircleEntry[] = [];
      for (const persona of PERSONA_KINDS) {
        const circles = await store.circles(keys[persona].publicKey);
        entries.push(...circles.map((c) => ({ ...c, persona })));
      }
      return entries;
    },
    view: async (scope) => (await deps.store()).circle(scope),
    async found(founding) {
      const founder = (await writer.personas()).named;
      const events = foundingEvents(
        founding,
        { founding: foundingKeyPair(generateRootSecret()), founder },
        { now: deps.now(), id: randomId },
      );
      const store = await deps.store();
      for (const event of events) await store.record(event);
      const [charter] = events;
      if (charter === undefined) throw new Error("Circles: no Charter signed");
      return charter.header.scope;
    },
    async invite(scope, uses = 1) {
      if (!Number.isSafeInteger(uses) || uses < 1 || uses > MAX_INVITE_USES) {
        throw new Error(
          `Circles: an invite admits 1 to ${MAX_INVITE_USES} joins`,
        );
      }
      const { by, grant } = await writer.authority(scope, "manage_members");
      const store = await deps.store();
      const head = await store.head(
        scope,
        EVENT.membershipJoined,
        by.publicKey,
      );
      const { foundingKey } = await store.circle(scope);
      const terms = {
        circle: foundingKey,
        grant: grant.id,
        lamport: head.lamport,
        expires: deps.now() + INVITE_VALIDITY_MS,
        nonce: randomId(),
        ...(uses === 1 ? {} : { uses }),
      };
      return inviteCode(signInvite(terms, by.secretKey));
    },
    async join(code, persona) {
      const invite = parseInviteCode(code);
      if (invite !== null) {
        const scope = circleScopeOf(invite.circle);
        return writer.join(
          persona,
          scope,
          { invite: { ...invite } },
          invite.lamport,
        );
      }
      const circle = parseCircleCode(code);
      if (circle === null) throw new CircleCodeError();
      return writer.join(persona, circleScopeOf(circle.foundingKey), {}, 0);
    },
    admit: (scope, member) =>
      act(
        scope,
        "manage_members",
        {
          type: EVENT.membershipAdmitted,
          auth: null,
          entity: membershipEntity(scope, member),
        },
        { member },
      ),
    vouch: (scope, member) =>
      act(scope, "vouch", { type: EVENT.vouchGiven, auth: null }, { member }),
    grant: (scope, member, role) =>
      act(
        scope,
        "manage_members",
        { type: EVENT.roleGranted, auth: null },
        { grantee: member, role },
      ),
    async revoke(scope, grantId) {
      const view = await (await deps.store()).circle(scope);
      const target = view.grants.find((g) => g.id === grantId);
      if (target === undefined) {
        throw new Error(`Circles: no standing grant ${grantId} to revoke`);
      }
      await act(
        scope,
        "manage_members",
        { type: EVENT.roleRevoked, auth: null, entity: target.entity },
        {},
      );
    },
  };
}
