// TASK-078 (RISK-05 of DOC-017): what one client may ask of the Keep.
import { once } from "node:events";
import { signHello } from "@gallants/protocol";
import { DARA } from "@gallants/protocol/testing";
import { afterEach, describe, expect, test } from "vitest";
import { WebSocket } from "ws";
import {
  DEFAULT_REQUEST_LIMITS,
  type RequestLimits,
  requestLimitsFrom,
  WindowLimit,
} from "./requestLimits.ts";
import { Sessions } from "./sessions.ts";
import { allIds, syncUntilSettled } from "./testing/harness.ts";
import { closeAll, httpFixture } from "./testing/http-fixture.ts";
import { CIRCLE, FOUNDING_IN_CIRCLE, report } from "./testing/scenario.ts";

afterEach(closeAll);

const MEMBER = "10.0.0.5";
const STRANGER = "198.51.100.9";
const FLOOD = 300;
const TOO_MANY = 429;
const TIGHT: RequestLimits = {
  ...DEFAULT_REQUEST_LIMITS,
  perAddress: 100,
  helloPerAddress: 5,
  subscriptionsPerSession: 2,
};

const from =
  (address: string): typeof fetch =>
  (input, init) =>
    fetch(input, {
      ...init,
      headers: { ...init?.headers, "x-forwarded-for": address },
    });

const fixture = () =>
  httpFixture(DARA, null, { limits: TIGHT, fetcher: from(MEMBER) });

describe("a window per key", () => {
  test("refuses past its count, one key apart from another, until the window ends", () => {
    const clock = { now: 0 };
    const limit = new WindowLimit(() => clock.now, {
      perWindow: 2,
      windowMs: 1000,
      what: "tries",
    });
    limit.take("a");
    limit.take("a");
    expect(() => limit.take("a")).toThrow(/too many tries/);
    expect(() => limit.take("b")).not.toThrow();
    clock.now = 1000;
    expect(() => limit.take("a")).not.toThrow();
  });
});

describe("the host's settings", () => {
  test("a set limit replaces the default; an unreadable one stops the Keep", () => {
    const set = requestLimitsFrom({ KEEP_REQUESTS_PER_ADDRESS: "50000" });
    expect(set).toEqual({ ...DEFAULT_REQUEST_LIMITS, perAddress: 50_000 });
    expect(requestLimitsFrom({ KEEP_SIGN_INS_PER_ADDRESS: "" })).toEqual(
      DEFAULT_REQUEST_LIMITS,
    );
    expect(() => requestLimitsFrom({ KEEP_SIGN_INS_PER_ADDRESS: "0" })).toThrow(
      /KEEP_SIGN_INS_PER_ADDRESS/,
    );
  });
});

describe("sign-in challenges", () => {
  test("a full table drops its oldest challenge; the newest still signs in", () => {
    const kept = 3;
    const sessions = new Sessions(() => 0, kept);
    const first = sessions.challenge();
    for (let n = 1; n < kept; n += 1) sessions.challenge();
    const newest = sessions.challenge();
    const proofOf = (challenge: string) => ({
      persona: DARA.publicKey,
      challenge,
      signature: signHello(challenge, DARA.secretKey),
    });
    expect(sessions.open(proofOf(first))).toBeNull();
    expect(sessions.open(proofOf(newest))?.session.persona).toBe(
      DARA.publicKey,
    );
  });
});

describe("the Keep over HTTP, behind its proxy", () => {
  test("a member's sync completes while a stranger floods", async () => {
    const { keep, clock, device, transport } = await fixture();
    const mine = Array.from({ length: 40 }, (_, i) =>
      report(`flooded-${i}`, i + 1),
    );
    for (const event of mine) device.record(event);
    const flood = Array.from({ length: FLOOD }, (_, n) =>
      from(STRANGER)(
        `${transport.keep}/${n % 2 === 0 ? "hello" : "pull?scope=x"}`,
      ).then((answer) => answer.status),
    );
    await syncUntilSettled(device, transport, clock);
    const statuses = await Promise.all(flood);

    const refused = statuses.filter((status) => status === TOO_MANY).length;
    expect(refused).toBeGreaterThanOrEqual(FLOOD - TIGHT.perAddress);
    const keepIds = await allIds(keep, CIRCLE, DARA.publicKey);
    expect(keepIds.length).toBe(mine.length + FOUNDING_IN_CIRCLE);
  });

  test("a caller inside the stack, with no forwarded address, is answered", async () => {
    const { transport } = await fixture();
    // The stack's health probe asks the Keep directly, past the proxy.
    expect((await fetch(`${transport.keep}/hello`)).status).toBe(200);
  });

  test("one address asks for only so many sign-ins in a window", async () => {
    const { transport, keepClock } = await fixture();
    const ask = async () =>
      (await from(STRANGER)(`${transport.keep}/hello`)).status;
    for (let n = 0; n < TIGHT.helloPerAddress; n += 1) {
      expect(await ask()).toBe(200);
    }
    expect(await ask()).toBe(TOO_MANY);
    expect((await from(MEMBER)(`${transport.keep}/hello`)).status).toBe(200);
    keepClock.now += TIGHT.windowMs;
    expect(await ask()).toBe(200);
  });

  test("a session holds only so many subscriptions, and gets a place back", async () => {
    const { transport } = await fixture();
    const url = await transport.subscribeUrl([CIRCLE]);
    const opened = async () => {
      const socket = new WebSocket(url);
      await once(socket, "open");
      return socket;
    };
    const first = await opened();
    const second = await opened();
    const refused = new WebSocket(url);
    const [, response] = await once(refused, "unexpected-response");
    expect(response.statusCode).toBe(TOO_MANY);
    response.resume();

    first.close();
    await once(first, "close");
    await expect
      .poll(async () => {
        const again = new WebSocket(url);
        const [event] = await Promise.race([
          once(again, "open").then(() => ["open"]),
          once(again, "unexpected-response").then(() => ["refused"]),
        ]);
        again.close();
        return event;
      })
      .toBe("open");
    second.close();
  });
});
