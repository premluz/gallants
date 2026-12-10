// ADR-023, decisions 8 to 14, against any running Keep, so both storages are
// exercised: a Summons walked to its Deed, what the Keep refuses on the way, a closed
// Call, and what a Gallant, a Squire and a Marshal are each served.
import assert from "node:assert/strict";
import {
  EVENT,
  type KeyPair,
  parseEvent,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  briefFields,
  CATO,
  DARA,
  entityId,
  summonsFields,
} from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import {
  callOf,
  card,
  deedFor,
  dispatchRoles,
  dispatchStep,
  summon,
} from "./dispatchEvents.ts";
import { CIRCLE, founding } from "./scenario.ts";
import type { KeepEndpoint } from "./sync-scenarios.ts";
import { reasonOf } from "./transfer-scenario.ts";

const CALL = entityId("ds-call");
const SUMMONS = entityId("ds-summons");
const OTHERS = entityId("ds-other");
const FIRST_STEP = 9;

type Told = (...events: SignedEvent[]) => Promise<(string | undefined)[]>;

const onSummons = (type: string, by: KeyPair, n: number, fields = {}) =>
  dispatchStep(type, SUMMONS, { by, lamport: FIRST_STEP + n, fields });

/** Alda's Summons to its Deed; no one but a Marshal confirms or records. */
async function walk(told: Told): Promise<void> {
  const brief = { ...briefFields() };
  const deed = deedFor(SUMMONS, ALDA);
  assert.deepEqual(
    await told(
      summon(SUMMONS, CALL, ALDA),
      summon(OTHERS, CALL, DARA),
      summon(entityId("ds-no-call"), entityId("ds-never-opened"), ALDA),
      onSummons(EVENT.summonsAccepted, ALDA, 0),
      onSummons(EVENT.summonsConfirmed, BRAN, 1, brief),
      onSummons(EVENT.summonsConfirmed, DARA, 1, brief),
      onSummons(EVENT.summonsConfirmed, CATO, 1, brief),
      deed,
    ),
    [
      "accepted",
      "accepted",
      "no_call",
      "accepted",
      "unauthorized",
      "unauthorized",
      "accepted",
      "no_summons",
    ],
  );
  assert.deepEqual(
    await told(
      onSummons(EVENT.summonsDone, ALDA, 2),
      deedFor(SUMMONS, ALDA, BRAN),
      deedFor(entityId("ds-never-sent"), ALDA),
      deedFor(SUMMONS, DARA),
      deed,
    ),
    ["accepted", "unauthorized", "no_summons", "no_summons", "accepted"],
  );
}

/** Protocol order decides: only what sorts after the closure is late. */
async function close(told: Told): Promise<void> {
  const after = (type: string, entity: string, n: number, fields = {}) =>
    dispatchStep(type, entity, { lamport: FIRST_STEP + n, fields });
  assert.deepEqual(
    await told(
      after(EVENT.callClosed, CALL, 3, { outcome: "done" }),
      after(EVENT.summonsSent, entityId("ds-late"), 4, {
        ...summonsFields(CALL, DARA.publicKey),
      }),
    ),
    ["accepted", "closed"],
  );
}

/** Works on an empty Keep and on one that already holds the founded test Circle. */
export async function dispatchScenario(keep: KeepEndpoint): Promise<object> {
  const as = (keys: KeyPair) => new HttpTransport(keep.url, keys);
  const told: Told = async (...events) =>
    (await as(CATO).push(events)).map(reasonOf);
  const call = callOf(CALL);
  const shown = card(ALDA, { name: "Alda" });
  const availability = card(
    ALDA,
    { "availability:now": "yes" },
    "role:marshal",
  );
  const seed = [...founding, ...dispatchRoles, ...call, shown, availability];
  const seeded = await as(DARA).push(seed);
  assert.ok(seeded.every((outcome) => outcome.status !== "rejected"));
  await walk(told);
  await close(told);

  const probes = [
    call.at(-1),
    summon(SUMMONS, CALL, ALDA),
    shown,
    availability,
  ];
  const served = async (reader: KeyPair) => {
    const page = await as(reader).pull(CIRCLE, null);
    const ids = page.events.map((input) => parseEvent(input)?.id);
    return probes.map((event) => ids.includes(event?.id));
  };
  // Call, Alda's Summons, her card, her availability (her own, so served to her).
  assert.deepEqual(await served(ALDA), [false, true, true, true]);
  assert.deepEqual(await served(DARA), [false, false, true, false]);
  assert.deepEqual(await served(CATO), [true, true, true, true]);
  return { deeds: 1, refused: 7 };
}
