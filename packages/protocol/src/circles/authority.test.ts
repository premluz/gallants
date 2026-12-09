import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { reduceCircle, reduceEvents } from "../reduce.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { EVENT } from "../schemas.ts";
import { grantRole, joinAs, vouchFor } from "../testing/circleEvents.ts";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  EDDA,
  entityId,
  foundingGallant,
  makeEvent,
  namedMember,
  qualified,
  ROOT,
  reportFields,
} from "../testing/fixtures.ts";

const steward = grantRole(ROOT, ALDA, "steward", 1);
const bransStatus = foundingGallant(BRAN);
const catosStatus = foundingGallant(CATO);
const base = [...qualified(BRAN, CATO), namedMember(ALDA), steward];
const reduce = (events: SignedEvent[]) => reduceEvents(events, ROOT.publicKey);

/** A Report and a Warden's first step on it, at `lamport`, citing `warden`. */
function review(by: typeof DARA, warden: SignedEvent, lamport: number) {
  const entity = entityId(`report-${lamport}`);
  const step = (
    type: string,
    author: typeof DARA,
    at: number,
    auth?: SignedEvent,
  ) =>
    makeEvent({
      type,
      by: author,
      entity,
      lamport: at,
      fields: type === EVENT.reportSubmitted ? reportFields("Invented") : {},
      ...(auth === undefined ? {} : { auth }),
    });
  return [
    step(EVENT.reportSubmitted, EDDA, 1),
    step(EVENT.reportReviewStarted, by, lamport, warden),
  ];
}

const statusAfter = (events: SignedEvent[], lamport: number) =>
  reduce(events).reports[entityId(`report-${lamport}`)]?.status;

test("a Gallant grant stands only after two distinct authorized vouches", () => {
  const grant = grantRole(ALDA, EDDA, "gallant", 5, steward);
  const stands = (vouches: SignedEvent[]) =>
    reduce([...base, ...vouches, grant]).grants[grant.id]?.stands;
  const bran = vouchFor(BRAN, EDDA, 3, bransStatus);
  const cato = vouchFor(CATO, EDDA, 3, catosStatus);
  expect(stands([bran])).toBe(false);
  expect(stands([bran, vouchFor(BRAN, EDDA, 4, bransStatus)])).toBe(false);
  expect(stands([bran, vouchFor(DARA, EDDA, 3, bransStatus)])).toBe(false);
  expect(stands([bran, cato])).toBe(true);
  // Vouches made after the grant do not count for it.
  expect(stands([bran, vouchFor(CATO, EDDA, 6, catosStatus)])).toBe(false);
});

test("Warden, Marshal and Steward work only for a named visor with Gallant status", () => {
  const warden = grantRole(ALDA, DARA, "warden", 2, steward);
  const roles = [...base, warden];
  expect(
    statusAfter(
      [
        ...roles,
        joinAs(DARA, "masked", 1),
        foundingGallant(DARA),
        ...review(DARA, warden, 3),
      ],
      3,
    ),
  ).toBe("submitted");
  expect(
    statusAfter(
      [...roles, joinAs(DARA, "named", 1), ...review(DARA, warden, 3)],
      3,
    ),
  ).toBe("submitted");
  const qualifiedDara = [...roles, ...qualified(DARA)];
  expect(statusAfter([...qualifiedDara, ...review(DARA, warden, 3)], 3)).toBe(
    "in_review",
  );
  // Joining again as masked stops the role from then on, not before.
  const masked = joinAs(DARA, "masked", 4);
  expect(
    statusAfter([...qualifiedDara, masked, ...review(DARA, warden, 3)], 3),
  ).toBe("in_review");
  expect(
    statusAfter([...qualifiedDara, masked, ...review(DARA, warden, 5)], 5),
  ).toBe("submitted");
});

test("founding Stewards need the named visor but no vouches", () => {
  const grantsWarden = (visor: "named" | "masked") => {
    const warden = grantRole(ALDA, DARA, "warden", 2, steward);
    return reduce([
      joinAs(ALDA, visor, 0),
      steward,
      warden,
      ...qualified(DARA),
      ...review(DARA, warden, 3),
    ]);
  };
  expect(grantsWarden("named").reports[entityId("report-3")]?.status).toBe(
    "in_review",
  );
  expect(grantsWarden("masked").reports[entityId("report-3")]?.status).toBe(
    "submitted",
  );
});

test("a Circle counts only once a Seneschal of the Order recognizes it", () => {
  const recognize = (by: typeof DARA, auth?: SignedEvent) =>
    makeEvent({
      type: EVENT.circleRecognized,
      by,
      entity: entityId("recognition"),
      lamport: 2,
      scope: ORDER_SCOPE,
      fields: { circle: ROOT.publicKey, kind: "fellowship" },
      ...(auth === undefined ? {} : { auth }),
    });
  const orderSeneschal = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("seneschal"),
    lamport: 1,
    scope: ORDER_SCOPE,
    fields: { grantee: DARA.publicKey, role: "seneschal" },
  });
  const order = reduce([
    orderSeneschal,
    recognize(DARA, orderSeneschal),
    recognize(EDDA),
  ]);
  expect(order.circles).toEqual({ [ROOT.publicKey]: { kind: "fellowship" } });

  const circle = base;
  expect(Object.keys(reduceCircle(circle, ROOT.publicKey, {}).grants)).toEqual(
    [],
  );
  expect(
    new Set(Object.values(reduceCircle(circle, ROOT.publicKey, {}).skipped)),
  ).toEqual(new Set(["unrecognized"]));
  expect(
    reduceCircle(circle, ROOT.publicKey, order.circles).grants[steward.id]
      ?.stands,
  ).toBe(true);
});
