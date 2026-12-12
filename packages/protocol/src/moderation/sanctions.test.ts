// ADR-028, decisions 4 to 6: what a sanction does, who imposes it, and one appeal to
// another Steward.
import { expect, test } from "vitest";
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { orderedUnique } from "../order.ts";
import { reduceEvents } from "../reduce.ts";
import { buildAuthority } from "../reducers/authority.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { orderGrant } from "../testing/chronicleEvents.ts";
import { charter, joinAs, stewardStep } from "../testing/circleEvents.ts";
import {
  ALDA,
  BRAN,
  CATO,
  CIRCLE,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
} from "../testing/fixtures.ts";
import {
  appeal,
  MODERATION_LOG,
  review,
  SECOND_STEWARD,
  sanction,
  suspension,
  WARDEN,
} from "../testing/moderationEvents.ts";
import { gallantGrant, STEWARD } from "../testing/questEvents.ts";

const reduce = (events: readonly SignedEvent[]) =>
  reduceEvents([...MODERATION_LOG, ...events], ROOT.publicKey);

/** A member post by `by` at `lamport`, made at `createdAt`. */
function postAt(by: KeyPair, lamport: number, createdAt: number) {
  return makeEvent({
    type: EVENT.postPublished,
    by,
    entity: entityId(`post-${lamport}-${createdAt}`),
    lamport,
    createdAt,
    auth: gallantGrant(by === BRAN ? BRAN : EDDA),
    fields: { kind: "member", body: "Invented", media: [] },
  });
}

const UNTIL = 1_000;

test("a suspension holds back the member's events made before its end, after it", () => {
  const before = postAt(BRAN, 4, 0);
  const held = postAt(BRAN, 6, UNTIL - 1);
  const after = postAt(BRAN, 7, UNTIL);
  const state = reduce([suspension(BRAN, 5, UNTIL), before, held, after]);
  expect(state.skipped[before.id]).toBeUndefined();
  expect(state.skipped[held.id]).toBe("suspended");
  expect(state.skipped[after.id]).toBeUndefined();
  expect(Object.keys(state.chronicle.posts)).toHaveLength(2);
});

test("a suspended Warden's grant does not count until the suspension ends", () => {
  const byAlda = sanction(
    DARA,
    "suspension",
    5,
    { until: UNTIL },
    {
      auth: STEWARD,
    },
    ALDA,
  );
  const events = orderedUnique([...MODERATION_LOG, byAlda]);
  const authority = buildAuthority(events, ROOT.publicKey);
  expect(authority.holds(CIRCLE, DARA.publicKey, "warden")).toBe(true);
  expect(authority.holds(CIRCLE, DARA.publicKey, "warden", 10)).toBe(false);
  expect(authority.holds(CIRCLE, DARA.publicKey, "warden", UNTIL)).toBe(true);
  // An event of hers after the sanction, made during it, acts through no grant.
  expect(authority.sanctions.barredAt(CIRCLE, DARA.publicKey, 6, 10)).toBe(
    true,
  );
});

test("an expulsion ends the membership; a later join waits whatever the join mode", () => {
  const open = charter(ROOT, { join: "open" }, 1);
  const expelled = sanction(CATO, "expulsion", 5);
  const rejoin = joinAs(CATO, "named", 6);
  const admit = stewardStep(EVENT.membershipAdmitted, ALDA, CATO, 7, STEWARD);
  const state = reduce([open, expelled, rejoin, admit]);
  expect(state.memberships[CATO.publicKey]?.status).toBe("requested");
  expect(state.skipped[admit.id]).toBe("expelled");

  const appealed = appeal(CATO, expelled, 8);
  const lifted = review(ALDA, STEWARD, expelled, 9, false);
  const admitted = stewardStep(
    EVENT.membershipAdmitted,
    ALDA,
    CATO,
    10,
    STEWARD,
  );
  const back = reduce([open, expelled, rejoin, appealed, lifted, admitted]);
  expect(back.memberships[CATO.publicKey]?.status).toBe("member");
});

test("who may impose: a Warden or Steward, never on themselves, a suspension with an end", () => {
  const byGallant = sanction(
    CATO,
    "warning",
    5,
    {},
    {
      auth: gallantGrant(BRAN),
    },
    BRAN,
  );
  const onSelf = sanction(DARA, "warning", 5);
  const endless = sanction(BRAN, "suspension", 5);
  const state = reduce([byGallant, onSelf, endless]);
  expect(state.skipped[byGallant.id]).toBe("unauthorized");
  expect(state.skipped[onSelf.id]).toBe("self_sanction");
  expect(state.skipped[endless.id]).toBe("missing_until");
  expect(state.moderation.sanctions).toEqual({});
});

test("an Order-wide suspension needs a Seneschal and holds in the Circle", () => {
  const seneschal = orderGrant(ROOT, ALDA, "seneschal");
  const inOrder = { scope: ORDER_SCOPE, auth: seneschal };
  const orderWide = sanction(
    BRAN,
    "suspension",
    5,
    { until: UNTIL },
    inOrder,
    ALDA,
  );
  const byWarden = sanction(
    BRAN,
    "suspension",
    5,
    { until: UNTIL },
    {
      scope: ORDER_SCOPE,
      auth: WARDEN,
    },
  );
  const held = postAt(BRAN, 6, 10);
  const state = reduce([seneschal, orderWide, byWarden, held]);
  expect(state.skipped[held.id]).toBe("suspended");
  expect(state.skipped[byWarden.id]).toBe("unauthorized");
});

test("one appeal, reviewed by a Steward who did not impose; lifting frees later events", () => {
  const imposed = sanction(
    BRAN,
    "suspension",
    5,
    { until: UNTIL },
    {
      auth: STEWARD,
    },
    ALDA,
  );
  const early = review(EDDA, SECOND_STEWARD, imposed, 6, false);
  const first = appeal(BRAN, imposed, 7);
  const second = appeal(BRAN, imposed, 8);
  const byOther = appeal(CATO, imposed, 7);
  const own = review(ALDA, STEWARD, imposed, 9, false);
  const lifted = review(EDDA, SECOND_STEWARD, imposed, 10, false);
  const stillHeld = postAt(BRAN, 9, 10);
  const freed = postAt(BRAN, 11, 10);
  const state = reduce([
    imposed,
    early,
    first,
    second,
    byOther,
    own,
    lifted,
    stillHeld,
    freed,
  ]);
  expect(state.skipped[early.id]).toBe("no_appeal");
  expect(state.skipped[second.id]).toBe("superseded");
  expect(state.skipped[byOther.id]).toBe("unauthorized");
  expect(state.skipped[own.id]).toBe("own_sanction");
  expect(state.skipped[stillHeld.id]).toBe("suspended");
  expect(state.skipped[freed.id]).toBeUndefined();
  expect(state.moderation.sanctions[imposed.id]).toMatchObject({
    member: BRAN.publicKey,
    kind: "suspension",
    until: UNTIL,
    appeal: { event: first.id },
    review: { event: lifted.id, by: EDDA.publicKey, upheld: false },
  });
});
