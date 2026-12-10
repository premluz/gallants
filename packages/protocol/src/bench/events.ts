import { type KeyPair, publicKeyOf, sha256Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";
import {
  ALDA,
  BRAN,
  entityId,
  makeEvent,
  personaScope,
  qualified,
  ROOT,
  reportFields,
} from "../testing/fixtures.ts";

const MEMBERS = 50;
const EVENTS_PER_REPORT = 3;
const PROFILE_SHARE = 0.4;

function member(index: number): KeyPair {
  const secretKey = sha256Hex(`bench-member-${index}`);
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}

function reportEvents(
  index: number,
  by: KeyPair,
  warden: SignedEvent,
): SignedEvent[] {
  const entity = entityId(`bench-report-${index}`);
  const lamport = warden.header.lamport + 1 + index;
  return [
    makeEvent({
      type: EVENT.reportSubmitted,
      by,
      entity,
      lamport,
      fields: reportFields(`Invented request number ${index}`),
    }),
    makeEvent({
      type: EVENT.reportReviewStarted,
      by: BRAN,
      entity,
      lamport: lamport + 1,
      auth: warden,
    }),
    makeEvent({
      type: EVENT.reportQualified,
      by: BRAN,
      entity,
      lamport: lamport + 2,
      auth: warden,
      fields: { call: entityId(`call-${entity}`) },
    }),
  ];
}

function wardenGrant(): SignedEvent[] {
  const steward = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("bench-steward"),
    lamport: 1,
    fields: { grantee: ALDA.publicKey, role: "steward" },
  });
  const warden = makeEvent({
    type: EVENT.roleGranted,
    by: ALDA,
    entity: entityId("bench-warden"),
    lamport: 2,
    auth: steward,
    fields: { grantee: BRAN.publicKey, role: "warden" },
  });
  // The Warden and the Steward who granted it must be qualified (ADR-020).
  return [...qualified(ALDA, BRAN), steward, warden];
}

function profileEvent(index: number, by: KeyPair): SignedEvent {
  return makeEvent({
    type: EVENT.profileSet,
    by,
    entity: entityId(`bench-profile-${index % MEMBERS}`),
    lamport: index + 1,
    scope: personaScope(by),
    fields: { fields: { alias: `Member ${index}` } },
  });
}

/** A Circle history of `total` events: profile edits and reports taken through review. */
export function benchEvents(total: number): SignedEvent[] {
  const members = Array.from({ length: MEMBERS }, (_, index) => member(index));
  const pick = (index: number): KeyPair => members[index % MEMBERS] ?? ROOT;
  const events = wardenGrant();
  const warden = events.at(-1);
  if (warden === undefined) throw new Error("benchEvents: no warden grant");
  const share = Math.floor(total * PROFILE_SHARE);
  // Extra profile edits absorb the remainder, so the history is exactly `total` long.
  const profiles =
    share + ((total - events.length - share) % EVENTS_PER_REPORT);
  for (let index = 0; index < profiles; index += 1) {
    events.push(profileEvent(index, pick(index)));
  }
  for (let index = 0; events.length < total; index += 1) {
    events.push(...reportEvents(index, pick(index), warden));
  }
  return events;
}
