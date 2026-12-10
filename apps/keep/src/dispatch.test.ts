// TASK-051: the Keep enforces dispatch (ADR-023, decisions 1, 8 to 14). A device not
// served the Call or the Summons takes these events on trust, so each is refused here.
import { EVENT, type SignedEvent } from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { afterEach, beforeEach, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { dispatchScenario } from "./testing/dispatch-scenario.ts";
import {
  callOf,
  card,
  dispatchRoles,
  summon,
} from "./testing/dispatchEvents.ts";
import { found } from "./testing/harness.ts";
import { closeAll, httpFixture } from "./testing/http-fixture.ts";

const PLAIN = entityId("d-call");
const SENSITIVE = entityId("d-call-sensitive");
let keep: Keep;

afterEach(closeAll);

const told = async (...events: SignedEvent[]) =>
  (await keep.push(events)).map((o) => ("reason" in o ? o.reason : o.status));

beforeEach(async () => {
  keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  const setup = [
    ...dispatchRoles,
    ...callOf(PLAIN),
    ...callOf(SENSITIVE, { sensitive: "yes" }),
  ];
  expect(await told(...setup)).toEqual(setup.map(() => "accepted"));
});

test("a card is taken from a member, on the member's own card entity", async () => {
  const stray = makeEvent({
    type: EVENT.profileSet,
    by: ALDA,
    entity: entityId("d-not-the-card"),
    lamport: 4,
    fields: { fields: { alias: "Stray" } },
  });
  expect(
    await told(
      card(ALDA, { name: "Alda" }),
      card(ROOT, { name: "Root" }),
      stray,
    ),
  ).toEqual(["accepted", "not_a_member", "not_card_entity"]);
});

test("a Summons names only a persona who may be summoned to that Call", async () => {
  const to = (label: string, call: string, who: typeof ALDA, by = CATO) =>
    summon(entityId(`d-${label}`), call, who, by);
  expect(
    await told(
      to("squire", PLAIN, DARA),
      to("outsider", PLAIN, ROOT),
      to("squire-sensitive", SENSITIVE, DARA),
      to("masked-sensitive", SENSITIVE, EDDA),
      to("named-sensitive", SENSITIVE, ALDA),
      to("no-call", entityId("d-never-opened"), ALDA),
      to("by-warden", PLAIN, ALDA, BRAN),
    ),
  ).toEqual([
    "accepted",
    "not_summonable",
    "not_summonable",
    "not_summonable",
    "accepted",
    "no_call",
    "unauthorized",
  ]);
});

test("a Summons walks to its Deed, a closed Call takes none, readers get their own", async () => {
  const { transport } = await httpFixture(DARA, null);
  expect(
    await dispatchScenario({ url: transport.keep, port: () => 0 }),
  ).toEqual({ deeds: 1, refused: 7 });
});
