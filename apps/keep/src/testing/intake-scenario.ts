import {
  EVENT,
  type KeyPair,
  type SignedEvent,
  type Stamp,
  workStamp,
} from "@gallants/protocol";
import {
  EDDA,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
} from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { DEFAULT_INTAKE, Intake } from "../intake/intake.ts";
import { Keep } from "../keep.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";
import { found } from "./harness.ts";

/** Little work, so tests spend their time on the gates. */
export const TEST_BITS = 8;
export const ADDRESS = "203.0.113.7";
export const HOUR_MS = 60 * 60_000;

/** The step visibility of ADR-021, decision 6. */
export const STEP_VISIBILITY = "role:warden+participants";

export function charterSet(
  fields: Record<string, string>,
  lamport: number,
): SignedEvent {
  return makeEvent({
    type: EVENT.charterSet,
    by: ROOT,
    entity: entityId("charter"),
    lamport,
    fields: { fields },
  });
}

/** A Report by someone outside the Circle, about an invented person. */
export function outsideReport(
  label: string,
  by: KeyPair = EDDA,
  contact = `Invented contact ${label}`,
): SignedEvent {
  const { fields } = reportFields(`Invented request ${label}`);
  return makeEvent({
    type: EVENT.reportSubmitted,
    by,
    entity: entityId(`outside-${label}`),
    lamport: 1,
    visibility: STEP_VISIBILITY,
    fields: { fields: { ...(fields as Record<string, string>), contact } },
  });
}

export async function intakeFixture() {
  const keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  const clock = { now: 0 };
  const intake = new Intake(keep, () => clock.now, {
    ...DEFAULT_INTAKE,
    bits: TEST_BITS,
  });
  const stampFor = (event: SignedEvent): Stamp => {
    const challenge = intake.challenge();
    if (challenge === null) throw new Error("the Keep issued no challenge");
    return workStamp(challenge.salt, event.id, challenge.bits);
  };
  /** Submits with a fresh, worked stamp and returns the reason or the status. */
  const submit = async (event: SignedEvent, address = ADDRESS) => {
    const outcome = await intake.submit(event, stampFor(event), address);
    return "reason" in outcome ? outcome.reason : outcome.status;
  };
  return { keep, clock, intake, stampFor, submit };
}
