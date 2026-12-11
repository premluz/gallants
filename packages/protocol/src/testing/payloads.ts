import fc from "fast-check";
import type { JsonObject } from "../canonical.ts";
import { CIRCLE_KINDS, VISORS } from "../circles/scope.ts";
import type { KeyPair } from "../crypto.ts";
import { ROLES } from "../permissions.ts";
import { isAssessment } from "../reports/qualification.ts";
import { EVENT } from "../schemas.ts";
import { chroniclePayloads } from "./chroniclePayloads.ts";
import {
  briefFields,
  callFields,
  reportFields,
  summonsFields,
} from "./fixtures.ts";
import { questPayloads } from "./questPayloads.ts";

// Uniform choices almost never line up into an authorized chain, so the generators
// lean towards the types that build one.
export const COMMON_TYPES = [
  EVENT.roleGranted,
  EVENT.roleGranted,
  EVENT.roleGranted,
  EVENT.reportSubmitted,
  EVENT.reportSubmitted,
  EVENT.reportSubmitted,
  EVENT.reportReviewStarted,
  EVENT.reportReviewStarted,
  EVENT.reportQualified,
  EVENT.reportQualified,
  EVENT.reportRejected,
  EVENT.reportInfoAdded,
  EVENT.reportWithdrawn,
  EVENT.reportAssessed,
  EVENT.callOpened,
  EVENT.roleRevoked,
  EVENT.summonsSent,
  EVENT.summonsSent,
  EVENT.summonsAccepted,
  EVENT.summonsAccepted,
  EVENT.summonsConfirmed,
  EVENT.summonsConfirmed,
  EVENT.summonsDone,
  EVENT.deedRecorded,
  EVENT.profileSet,
  EVENT.skillSet,
  EVENT.membershipJoined,
  EVENT.membershipJoined,
  EVENT.vouchGiven,
  EVENT.vouchGiven,
  EVENT.postPublished,
  EVENT.postPublished,
  EVENT.commentAdded,
  EVENT.reactionSet,
];

type Payloads = Readonly<Record<string, fc.Arbitrary<JsonObject>>>;

const WORKING_ROLES = ["steward", "warden", "marshal"] as const;
const text = fc.string({ maxLength: 12 });

const none: fc.Arbitrary<JsonObject> = fc.constant({});
const CALL_FIELDS = callFields("Invented");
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
    [EVENT.reportQualified]: fc.record({ call: entity }),
    [EVENT.reportAssessed]: fc.record({
      fields: fc
        .dictionary(
          fc.constantFrom("urgency", "sensitive", "gallants"),
          fc.constantFrom("high", "yes", "2"),
          { minKeys: 1 },
        )
        .filter(isAssessment),
    }),
    [EVENT.reportTransferred]: fc.record({
      to: person.map((key) => key.publicKey),
      as: entity,
    }),
    [EVENT.callOpened]: fc.record({
      report: entity,
      fields: fc.constant(CALL_FIELDS),
    }),
    [EVENT.reportMerged]: fc.record({ into: entity }),
    [EVENT.reportReferred]: fc.record({ to: text }),
    [EVENT.reportRejected]: fc.record({ reason: text }),
    [EVENT.reportWithdrawn]: none,
    [EVENT.callClosed]: fc.record({
      outcome: fc.constantFrom("done", "unmet"),
    }),
    [EVENT.reportFeedback]: fc.record({ helped: fc.constantFrom("yes", "no") }),
    [EVENT.craftConfirmed]: fc.record({
      member: person.map((key) => key.publicKey),
      craft: fc.constantFrom("nursing", "carpentry"),
    }),
    [EVENT.summonsSent]: fc
      .tuple(entity, person)
      .map(([call, gallant]) => summonsFields(call, gallant.publicKey)),
    [EVENT.summonsAccepted]: none,
    [EVENT.summonsDeclined]: none,
    [EVENT.summonsWithdrawn]: none,
    [EVENT.summonsConfirmed]: fc.constant(briefFields()),
    [EVENT.summonsNote]: fc.record({ text }),
    [EVENT.summonsDone]: none,
    [EVENT.deedRecorded]: fc.record({
      summons: entity,
      gallant: person.map((key) => key.publicKey),
    }),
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
    ...chroniclePayloads(),
    ...questPayloads(person),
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
