import fc from "fast-check";
import type { JsonObject } from "../canonical.ts";
import { CIRCLE_KINDS, VISORS } from "../circles/scope.ts";
import type { KeyPair } from "../crypto.ts";
import { ROLES } from "../permissions.ts";
import { EVENT } from "../schemas.ts";
import { reportFields } from "./fixtures.ts";

type Payloads = Readonly<Record<string, fc.Arbitrary<JsonObject>>>;

const WORKING_ROLES = ["steward", "warden", "marshal"] as const;
const text = fc.string({ maxLength: 12 });

const none: fc.Arbitrary<JsonObject> = fc.constant({});
const member = (person: fc.Arbitrary<KeyPair>) =>
  fc.record({ member: person.map((key) => key.publicKey) });

function payloads(
  person: fc.Arbitrary<KeyPair>,
  entity: fc.Arbitrary<string>,
): Payloads {
  return {
    [EVENT.profileSet]: fc.record({
      fields: fc.dictionary(fc.constantFrom("alias", "about", "area"), text),
    }),
    [EVENT.skillSet]: fc.record({
      skill: fc.constantFrom("carpentry", "nursing", "Not a key"),
      fields: fc.dictionary(
        fc.constantFrom("label", "group", "regulated"),
        text,
      ),
    }),
    [EVENT.roleGranted]: fc.record({
      grantee: person.map((key) => key.publicKey),
      role: fc.constantFrom(...WORKING_ROLES, ...WORKING_ROLES, ...ROLES),
    }),
    [EVENT.roleRevoked]: none,
    [EVENT.reportSubmitted]: text.map((words) =>
      reportFields(`Invented ${words}`),
    ),
    [EVENT.reportReviewStarted]: none,
    [EVENT.reportInfoRequested]: fc.record({ question: text }),
    [EVENT.reportInfoAdded]: fc.record({ info: text }),
    [EVENT.reportQualified]: none,
    [EVENT.reportMerged]: fc.record({ into: entity }),
    [EVENT.reportReferred]: fc.record({ to: text }),
    [EVENT.reportRejected]: fc.record({ reason: text }),
    [EVENT.reportWithdrawn]: none,
    [EVENT.summonsSent]: fc.record({
      call: entity,
      gallant: person.map((key) => key.publicKey),
    }),
    [EVENT.summonsAccepted]: none,
    [EVENT.summonsDeclined]: none,
    [EVENT.summonsWithdrawn]: none,
    [EVENT.circleRecognized]: fc.record({
      circle: person.map((key) => key.publicKey),
      kind: fc.constantFrom(...CIRCLE_KINDS),
    }),
    [EVENT.charterSet]: fc.record({
      fields: fc.dictionary(
        fc.constantFrom("name", "join"),
        fc.constantFrom("open", "request", "invite", "Mill"),
      ),
    }),
    // Mostly named, or a role holder's later masked join would void most roles.
    [EVENT.membershipJoined]: fc.record({
      visor: fc.constantFrom("named", "named", "named", ...VISORS),
    }),
    [EVENT.membershipAdmitted]: member(person),
    [EVENT.membershipLeft]: none,
    [EVENT.membershipRemoved]: member(person),
    [EVENT.vouchGiven]: member(person),
  };
}

/** Every event type the generators produce; redactions are built separately. */
export const payloadTypes: readonly string[] = Object.keys(
  payloads(fc.constant({ secretKey: "", publicKey: "" }), fc.constant("")),
);

export function payloadFor(
  type: string,
  person: fc.Arbitrary<KeyPair>,
  entity: fc.Arbitrary<string>,
): fc.Arbitrary<JsonObject> {
  return payloads(person, entity)[type] ?? none;
}
