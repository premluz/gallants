import { DARA, EDDA, ROOT } from "@gallants/protocol/testing";
import { HttpTransport, WrongOrder } from "@gallants/store";
import { afterEach, describe, expect, test } from "vitest";
import { allIds, syncUntilSettled } from "./testing/harness.ts";
import { closeAll, httpFixture } from "./testing/http-fixture.ts";
import {
  CIRCLE,
  FOUNDING_IN_CIRCLE,
  report,
  reviewByBran,
  roles,
  wardenRevoked,
} from "./testing/scenario.ts";

afterEach(closeAll);

const fixture = (cut: { seed: number; cutRate: number } | null) =>
  httpFixture(DARA, cut);

describe("the Keep over HTTP", () => {
  test("TEST-008 over a TCP proxy that cuts connections mid-stream", async () => {
    const { keep, proxy, clock, device, transport } = await fixture({
      seed: 8,
      cutRate: 0.3,
    });
    await keep.push(
      Array.from({ length: 600 }, (_, i) => report(`http-other-${i}`, i + 1)),
    );
    const mine = Array.from({ length: 150 }, (_, i) =>
      report(`http-mine-${i}`, i + 1),
    );
    for (const event of mine) device.record(event);

    await syncUntilSettled(device, transport, clock);
    expect(proxy?.cuts.toKeep).toBeGreaterThan(0);
    expect(proxy?.cuts.toClient).toBeGreaterThan(0);
    const keepIds = await allIds(keep, CIRCLE, DARA.publicKey);
    const expected = 750 + FOUNDING_IN_CIRCLE;
    expect(new Set(keepIds).size).toBe(expected);
    expect(keepIds.length).toBe(expected);
    expect(device.countEvents(CIRCLE)).toBe(expected);
  });

  test("TEST-009 over HTTP: the rejection reason reaches the device", async () => {
    const { keep, clock, device, transport } = await fixture(null);
    const request = report("http-review", 3);
    await keep.push([...roles, request]);
    await syncUntilSettled(device, transport, clock);
    await keep.push([wardenRevoked]);
    const review = reviewByBran(request, 5);
    device.record(review);
    await syncUntilSettled(device, transport, clock);
    expect(device.status().rejected).toMatchObject([
      { id: review.id, reason: "unauthorized" },
    ]);
  });

  test("a browser on another origin is let through, and still needs a session", async () => {
    const { log, transport } = await fixture(null);
    const preflight = await fetch(`${transport.keep}/push`, {
      method: "OPTIONS",
      headers: {
        origin: "https://app.example",
        "access-control-request-method": "POST",
        "access-control-request-headers": "authorization,content-type",
      },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
    expect(preflight.headers.get("access-control-allow-headers")).toBe(
      "authorization, content-type",
    );
    expect(log).toHaveLength(0);

    const refused = await fetch(`${transport.keep}/pull?scope=${CIRCLE}`, {
      headers: { origin: "https://app.example" },
    });
    expect(refused.status).toBe(401);
    expect(refused.headers.get("access-control-allow-origin")).toBe("*");
  });

  test("bad or unauthenticated requests get an error status and are logged", async () => {
    const { log, transport } = await fixture(null);
    await expect(transport.pull(CIRCLE, "not-a-cursor")).rejects.toThrow(/400/);
    const response = await fetch(`${transport.keep}/push`, {
      method: "POST",
      body: "{",
    });
    expect(response.status).toBe(401);
    expect(log).toEqual(["GET /pull -> 400", "POST /push -> 401"]);
  });

  test("REQ-017: a failed request is logged without its query or a stranger's path", async () => {
    const { log, transport } = await fixture(null);
    const locator = "ab".repeat(32);
    await fetch(`${transport.keep}/pull?scope=${locator}&cell=u3qcn`);
    await fetch(`${transport.keep}/people/${locator}`);
    expect(log.join()).not.toContain(locator);
    expect(log.join()).not.toContain("u3qcn");
    expect(log).toEqual(["GET /pull -> 401", "GET (no route) -> 404"]);
  });

  test("ADR-032: the Keep states its Order, and a device of another Order stays out", async () => {
    const { transport } = await fixture(null);
    const stated = await (await fetch(`${transport.keep}/order`)).json();
    expect(stated).toEqual({ root: ROOT.publicKey });
    const direct: typeof fetch = (input, init) => fetch(input, init);
    const mine = new HttpTransport(
      transport.keep,
      DARA,
      direct,
      ROOT.publicKey,
    );
    expect(await mine.scopes()).toContain(CIRCLE);
    const other = new HttpTransport(
      transport.keep,
      DARA,
      direct,
      EDDA.publicKey,
    );
    await expect(other.scopes()).rejects.toBeInstanceOf(WrongOrder);
    // Refused again on the next try: nothing was signed in between.
    await expect(other.push([])).rejects.toBeInstanceOf(WrongOrder);
  });
});
