import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import {
  ALDA,
  BRAN,
  CATO,
  entityId,
  makeEvent,
  ROOT,
} from "../testing/fixtures.ts";
import { ORDER_SCOPE } from "./skills.ts";

function grant(to: typeof ROOT, role: string, lamport: number): SignedEvent {
  return makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId(`grant-${to.publicKey}`),
    lamport,
    scope: ORDER_SCOPE,
    fields: { grantee: to.publicKey, role },
  });
}

function skill(
  by: typeof ROOT,
  lamport: number,
  key: string,
  fields: Record<string, string>,
  auth?: SignedEvent,
): SignedEvent {
  return makeEvent({
    type: EVENT.skillSet,
    by,
    entity: entityId(`skill-${key}-${by.publicKey}`),
    lamport,
    scope: ORDER_SCOPE,
    fields: { skill: key, fields },
    ...(auth === undefined ? {} : { auth }),
  });
}

const aldaIsSeneschal = grant(ALDA, "seneschal", 1);
const branIsSeneschal = grant(BRAN, "seneschal", 1);
const catoIsMarshal = grant(CATO, "marshal", 1);

const added = skill(ALDA, 2, "nursing", { label: "Nursing" }, aldaIsSeneschal);
const marked = skill(BRAN, 3, "nursing", { regulated: "yes" }, branIsSeneschal);
const renamed = skill(
  ALDA,
  4,
  "nursing",
  { label: "Nursing care" },
  aldaIsSeneschal,
);
const byMarshal = skill(CATO, 5, "nursing", { label: "Mine" }, catoIsMarshal);
const uncited = skill(ALDA, 6, "nursing", { label: "No grant cited" });
const badKey = skill(ALDA, 7, "Not a key", { label: "x" }, aldaIsSeneschal);

const EVENTS = [
  aldaIsSeneschal,
  branIsSeneschal,
  catoIsMarshal,
  added,
  marked,
  renamed,
  byMarshal,
  uncited,
  badKey,
];

test("skills set by Seneschals merge per field under one key; later writes win", () => {
  const state = reduceEvents(EVENTS, ROOT.publicKey);
  expect(state.skills).toEqual({
    nursing: { fields: { label: "Nursing care", regulated: "yes" } },
  });
});

test("a skill set without the authority to manage the Order changes nothing", () => {
  const state = reduceEvents(EVENTS, ROOT.publicKey);
  expect(state.skipped[byMarshal.id]).toBe("unauthorized");
  expect(state.skipped[uncited.id]).toBe("unauthorized");
  expect(state.skipped[badKey.id]).toBe("bad_key");
});

test("the list does not depend on the order the events arrive in", () => {
  const forward = reduceEvents(EVENTS, ROOT.publicKey);
  const backward = reduceEvents([...EVENTS].reverse(), ROOT.publicKey);
  expect(backward).toEqual(forward);
});

test("a skill set before its author's grant does not count", () => {
  const early = skill(
    ALDA,
    1,
    "plumbing",
    { label: "Plumbing" },
    aldaIsSeneschal,
  );
  expect(reduceEvents([aldaIsSeneschal, early], ROOT.publicKey).skills).toEqual(
    {},
  );
});
