// TASK-044 over HTTP: the public form's two questions need no session, a Report does.
import { workStamp } from "@gallants/protocol";
import { DARA, EDDA } from "@gallants/protocol/testing";
import { afterEach, expect, test } from "vitest";
import { DEFAULT_INTAKE } from "./intake/intake.ts";
import { closeAll, httpFixture } from "./testing/http-fixture.ts";
import { getJson, postReport, text, tokenFor } from "./testing/intake-http.ts";
import {
  charterSet,
  outsideReport,
  TEST_BITS,
} from "./testing/intake-scenario.ts";
import { CIRCLE } from "./testing/scenario.ts";

afterEach(closeAll);

test("chapters and challenge answer without a session; a bad cell is refused", async () => {
  const { keep, transport } = await httpFixture(DARA, null);
  await keep.push([charterSet({ name: "Mill End", area: "u3h4" }, 3)]);
  const covered = await getJson(`${transport.keep}/intake/chapters?cell=u3h4g`);
  expect(covered).toEqual({
    status: 200,
    body: {
      chapters: [
        { scope: CIRCLE, name: "Mill End", intake: "public", emergency: "" },
      ],
      emergency: DEFAULT_INTAKE.emergency,
    },
  });
  expect(
    (await getJson(`${transport.keep}/intake/chapters?cell=Mill`)).status,
  ).toBe(400);
  expect((await getJson(`${transport.keep}/intake/chapters`)).status).toBe(400);
  const challenge = await getJson(`${transport.keep}/intake/challenge`);
  expect(challenge.body).toMatchObject({ bits: TEST_BITS });
});

test("a Report needs a session and a stamp, then its creator may pull the Circle", async () => {
  const { transport } = await httpFixture(EDDA, null);
  const url = transport.keep;
  const event = outsideReport("over-http");
  const post = (body: unknown, token?: string) => postReport(url, body, token);
  expect((await post({ event, stamp: { salt: "", counter: 0 } })).status).toBe(
    401,
  );
  const token = await tokenFor(url, EDDA);
  expect((await post({ event }, token)).status).toBe(400);

  const { body } = await getJson(`${url}/intake/challenge`);
  const stamp = workStamp(text(body, "salt"), event.id, TEST_BITS);
  const accepted = await post({ event, stamp }, token);
  expect(await accepted.json()).toEqual({ id: event.id, status: "accepted" });
  expect(await (await post({ event, stamp }, token)).json()).toMatchObject({
    reason: "stamp_unknown",
  });
  // The transport says hello afresh and now finds the Circle among its scopes.
  expect(await transport.scopes()).toContain(CIRCLE);
  expect((await transport.pull(CIRCLE, null)).events).toHaveLength(1);
});
