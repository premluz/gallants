import { signHello } from "@gallants/protocol";
import { BRAN, DARA, EDDA } from "@gallants/protocol/testing";
import { afterEach, describe, expect, test } from "vitest";
import { SESSION } from "./sessions.ts";
import { closeAll, httpFixture } from "./testing/http-fixture.ts";
import { CIRCLE, member, report, reportBy, roles } from "./testing/scenario.ts";

afterEach(closeAll);

async function challengeFrom(keep: string): Promise<string> {
  const body: unknown = await (await fetch(`${keep}/hello`)).json();
  if (typeof body !== "object" || body === null || !("challenge" in body)) {
    throw new Error("no challenge");
  }
  return String(body.challenge);
}

function postHello(keep: string, proof: object): Promise<Response> {
  return fetch(`${keep}/hello`, {
    method: "POST",
    body: JSON.stringify(proof),
  });
}

describe("hello (SPEC-005)", () => {
  test("a wrong signature and a reused challenge are both refused", async () => {
    const { transport } = await httpFixture(DARA, null);
    const challenge = await challengeFrom(transport.keep);
    const forged = {
      persona: DARA.publicKey,
      challenge,
      signature: signHello(challenge, EDDA.secretKey),
    };
    expect((await postHello(transport.keep, forged)).status).toBe(401);
    const genuine = {
      ...forged,
      signature: signHello(challenge, DARA.secretKey),
    };
    expect((await postHello(transport.keep, genuine)).status).toBe(401);
    const fresh = await challengeFrom(transport.keep);
    const proof = {
      ...genuine,
      challenge: fresh,
      signature: signHello(fresh, DARA.secretKey),
    };
    expect((await postHello(transport.keep, proof)).status).toBe(200);
  });

  test("a Circle is listed only for its members (ADR-020, decision 9)", async () => {
    const { keep, transport } = await httpFixture(EDDA, null);
    await keep.push([...roles, report("hello-scopes", 1)]);
    // Bran holds a grant there but only asked to join; a role alone gives no reads.
    expect(await keep.scopesFor(BRAN.publicKey)).not.toContain(CIRCLE);
    expect(await keep.scopesFor(DARA.publicKey)).toContain(CIRCLE);
    expect(await transport.scopes()).toEqual([
      "order",
      `persona:${EDDA.publicKey}`,
    ]);
    await expect(transport.pull(CIRCLE, null)).rejects.toThrow(/403/);
  });

  test("entitlement is checked per pull, so a join opens the Circle", async () => {
    // Regression: scopes used to be fixed at hello, so a new member could never read
    // the Circle in that session (found by test:container).
    const { transport } = await httpFixture(EDDA, null);
    await expect(transport.pull(CIRCLE, null)).rejects.toThrow(/403/);
    // Anyone may report, but one who is not a member needs a stamp (ADR-021).
    expect(await transport.push([reportBy(EDDA, "first-write", 1)])).toEqual([
      expect.objectContaining({ reason: "stamp_required" }),
    ]);
    await expect(transport.pull(CIRCLE, null)).rejects.toThrow(/403/);
    await transport.push([member(EDDA, 3)]);
    // The Charter, Dara's join and Edda's own join.
    expect((await transport.pull(CIRCLE, null)).events).toHaveLength(3);
  });

  test("an expired session fails once, then the client says hello again", async () => {
    const { keepClock, transport } = await httpFixture(DARA, null);
    const scope = `persona:${DARA.publicKey}`;
    await transport.pull(scope, null);
    keepClock.now += SESSION.sessionTtlMs;
    await expect(transport.pull(scope, null)).rejects.toThrow(/401/);
    expect((await transport.pull(scope, null)).events).toEqual([]);
  });
});
