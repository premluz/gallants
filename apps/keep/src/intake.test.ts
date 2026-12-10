// TASK-044: the Keep's admission gates for Reports from people outside the Circle
// (ADR-021, decisions 2, 7, 9 and 10).
import { EVENT, parseEvent } from "@gallants/protocol";
import { BRAN, CATO, DARA, EDDA, makeEvent } from "@gallants/protocol/testing";
import { describe, expect, test } from "vitest";
import { FOLLOW_UP_CAP } from "./circleRules.ts";
import { CHALLENGE } from "./intake/challenges.ts";
import { DEFAULT_ALLOWANCES } from "./intake/limits.ts";
import {
  ADDRESS,
  charterSet,
  HOUR_MS,
  intakeFixture,
  outsideReport,
  STEP_VISIBILITY,
  TEST_BITS,
} from "./testing/intake-scenario.ts";
import { CIRCLE, report, roles, warden } from "./testing/scenario.ts";

describe("the stamp (decision 9)", () => {
  test("a Report from outside is taken with a worked stamp, and not without", async () => {
    const { keep, submit } = await intakeFixture();
    const event = outsideReport("stamped");
    expect(await keep.push([event])).toEqual([
      { id: event.id, status: "rejected", reason: "stamp_required" },
    ]);
    expect(await submit(event)).toBe("accepted");
  });

  test("a member's Report needs no stamp", async () => {
    const { keep } = await intakeFixture();
    expect((await keep.push([report("member", 3)]))[0]?.status).toBe(
      "accepted",
    );
  });

  test("a wrong counter, a spent salt and an expired salt are refused", async () => {
    const { intake, clock, stampFor } = await intakeFixture();
    const event = outsideReport("salts");
    const good = stampFor(event);
    const reasonOf = async (stamp: typeof good, of = event) => {
      const outcome = await intake.submit(of, stamp, ADDRESS);
      return "reason" in outcome ? outcome.reason : outcome.status;
    };
    // Worked for another event: the salt is spent by the attempt all the same.
    expect(await reasonOf(good, outsideReport("other"))).toBe("stamp_invalid");
    expect(await reasonOf(good)).toBe("stamp_unknown");

    const late = stampFor(event);
    clock.now += CHALLENGE.ttlMs;
    expect(await reasonOf(late)).toBe("stamp_unknown");

    const fresh = stampFor(event);
    expect(await reasonOf(fresh)).toBe("accepted");
    expect(await reasonOf(fresh)).toBe("stamp_unknown");
  });

  test("only a Report goes through intake", async () => {
    const { intake } = await intakeFixture();
    const join = makeEvent({
      type: EVENT.membershipJoined,
      by: EDDA,
      entity: outsideReport("x").header.entity,
      lamport: 1,
      fields: { visor: "named" },
    });
    const outcome = await intake.submit(
      join,
      { salt: "", counter: 0 },
      ADDRESS,
    );
    expect(outcome).toMatchObject({ reason: "not_a_report" });
  });
});

describe("rate limits (decision 9)", () => {
  test("a scripted flood from one address is throttled, then the hour passes", async () => {
    const { submit, clock } = await intakeFixture();
    const { perHour, perDay } = DEFAULT_ALLOWANCES.address;
    const flood = Array.from({ length: 50 }, (_, n) =>
      outsideReport(`flood-${n}`),
    );
    const results: string[] = [];
    for (const event of flood) results.push(await submit(event));
    expect(results.filter((r) => r === "accepted")).toHaveLength(perHour);
    expect(new Set(results.slice(perHour))).toEqual(new Set(["rate_limited"]));

    // Each later hour admits the hourly allowance until the day's is used up.
    let taken = perHour;
    for (let hour = 1; hour < 24 && taken < perDay; hour += 1) {
      clock.now += HOUR_MS;
      for (let n = 0; n < perHour + 1; n += 1) {
        const outcome = await submit(outsideReport(`hour-${hour}-${n}`));
        if (outcome === "accepted") taken += 1;
      }
    }
    expect(taken).toBe(perDay);
    expect(await submit(outsideReport("over-the-day"))).toBe("rate_limited");
  });

  test("the same contact detail is limited across addresses, however it is typed", async () => {
    const { submit } = await intakeFixture();
    const typed = [
      "+48 600 100 200",
      "48600100200",
      "+48-600-100-200",
      "48 600 100 200",
    ];
    const results: string[] = [];
    for (const [n, contact] of typed.entries()) {
      const event = outsideReport(`contact-${n}`, EDDA, contact);
      results.push(await submit(event, `198.51.100.${n}`));
    }
    const { perHour } = DEFAULT_ALLOWANCES.contact;
    expect(results).toEqual([
      ...Array.from({ length: perHour }, () => "accepted"),
      "rate_limited",
    ]);
  });

  test("a refused Report counts against no one", async () => {
    const { intake, submit } = await intakeFixture();
    const { perHour } = DEFAULT_ALLOWANCES.address;
    for (let n = 0; n < perHour * 2; n += 1) {
      const event = outsideReport(`unstamped-${n}`);
      await intake.submit(
        event,
        { salt: "00".repeat(16), counter: 0 },
        ADDRESS,
      );
    }
    expect(await submit(outsideReport("after-noise"))).toBe("accepted");
  });
});

describe("the Charter's switch and the Chapter lookup (decisions 2, 9, 10)", () => {
  test("members only: outsiders are refused, members are not", async () => {
    const { keep, submit } = await intakeFixture();
    await keep.push([charterSet({ intake: "members" }, 3)]);
    expect(await submit(outsideReport("closed"))).toBe("members_only");
    expect((await keep.push([report("member-closed", 4)]))[0]?.status).toBe(
      "accepted",
    );
    await keep.push([charterSet({ intake: "public" }, 5)]);
    expect(await submit(outsideReport("reopened"))).toBe("accepted");
  });

  test("the lookup lists Chapters whose area covers the cell", async () => {
    const { keep, intake } = await intakeFixture();
    await keep.push([
      charterSet({ name: "Mill End", area: "u3h4 u3h5g", emergency: "112" }, 3),
    ]);
    const listing = {
      scope: CIRCLE,
      name: "Mill End",
      intake: "public",
      emergency: "112",
    };
    // A finer cell inside the area, the area's own cell, and a coarser one around it.
    for (const cell of ["u3h4g", "u3h4", "u3h5"]) {
      expect((await intake.coverage(cell)).chapters).toEqual([listing]);
    }
    expect((await intake.coverage("u3h6g")).chapters).toEqual([]);
    await keep.push([charterSet({ intake: "members" }, 4)]);
    expect((await intake.coverage("u3h4g")).chapters).toEqual([
      { ...listing, intake: "members" },
    ]);
  });
});

describe("a creator outside the Circle (decision 7)", () => {
  test("pulls only their own Report's readable events, headers included", async () => {
    const { keep, submit } = await intakeFixture();
    await keep.push([...roles, report("someone-elses", 3)]);
    expect(await keep.scopesFor(EDDA.publicKey)).not.toContain(CIRCLE);

    const mine = outsideReport("mine");
    expect(await submit(mine)).toBe("accepted");
    expect(await keep.scopesFor(EDDA.publicKey)).toContain(CIRCLE);

    const byWarden = (
      type: string,
      visibility: string,
      lamport: number,
      fields = {},
    ) =>
      makeEvent({
        type,
        by: BRAN,
        entity: mine.header.entity,
        lamport,
        auth: warden,
        visibility,
        fields,
      });
    const review = byWarden(EVENT.reportReviewStarted, STEP_VISIBILITY, 4);
    // What Wardens keep to themselves stays `role:warden` (ADR-022, decision 1).
    const wardensOnly = byWarden(EVENT.reportAssessed, "role:warden", 5, {
      fields: { urgency: "high" },
    });
    const outcomes = await keep.push([review, wardensOnly]);
    expect(outcomes.map((o) => o.status)).toEqual(["accepted", "accepted"]);

    const idsFor = async (reader: typeof EDDA) =>
      (await keep.pull(CIRCLE, null, reader.publicKey)).events.map(
        (input) => parseEvent(input)?.id,
      );
    expect(await idsFor(EDDA)).toEqual([mine.id, review.id]);
    // Another outsider's Report opens the scope to them, and nothing of Edda's.
    const theirs = outsideReport("theirs", CATO);
    expect(await submit(theirs, "198.51.100.9")).toBe("accepted");
    expect(await idsFor(CATO)).toEqual([theirs.id]);
    // The Warden reads every step; a member without the role reads none of them.
    expect(await idsFor(BRAN)).toEqual(
      expect.arrayContaining([mine.id, review.id, wardensOnly.id, theirs.id]),
    );
    const daras = await idsFor(DARA);
    for (const hidden of [mine, review, wardensOnly, theirs]) {
      expect(daras).not.toContain(hidden.id);
    }
  });

  test(`adds at most ${FOLLOW_UP_CAP} events to one Report`, async () => {
    const { keep, submit } = await intakeFixture();
    const mine = outsideReport("chatty");
    expect(await submit(mine)).toBe("accepted");
    const notes = Array.from({ length: FOLLOW_UP_CAP + 1 }, (_, n) =>
      makeEvent({
        type: EVENT.reportInfoAdded,
        by: EDDA,
        entity: mine.header.entity,
        lamport: n + 2,
        visibility: STEP_VISIBILITY,
        fields: { info: `Invented detail ${n}` },
      }),
    );
    const outcomes = await keep.push(notes);
    expect(outcomes.slice(0, FOLLOW_UP_CAP).map((o) => o.status)).toEqual(
      notes.slice(0, FOLLOW_UP_CAP).map(() => "accepted"),
    );
    expect(outcomes.at(-1)).toMatchObject({ reason: "too_many_follow_ups" });
  });
});

test("the challenge names the Keep's difficulty and a time limit", async () => {
  const { intake, clock } = await intakeFixture();
  clock.now = 1000;
  const challenge = intake.challenge();
  expect(challenge).toMatchObject({
    bits: TEST_BITS,
    expires: 1000 + CHALLENGE.ttlMs,
  });
  expect(challenge?.salt).toMatch(/^[0-9a-f]{32}$/);
});
