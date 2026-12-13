// TASK-070: `PUT` and `DELETE /push`, and the Keep waking registered devices on events
// it accepts (ADR-029, decisions 5, 6 and 8). Wakes are captured, not sent.
import { once } from "node:events";
import type { Server } from "node:http";
import { EVENT } from "@gallants/protocol";
import {
  ALDA,
  CATO,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { STATUS } from "../http-util.ts";
import { Keep } from "../keep.ts";
import { createKeepServer } from "../server.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";
import { CapturingSender } from "../testing/capturing-sender.ts";
import { callOf, dispatchRoles, summon } from "../testing/dispatchEvents.ts";
import { found } from "../testing/harness.ts";
import { bearer, json, session } from "../testing/httpSession.ts";
import { pushScenario } from "../testing/push-scenario.ts";
import { TEST_PUSH_HOSTS, webDevice } from "../testing/pushDevices.ts";

const LOOPBACK = "127.0.0.1";
const CALL = entityId("push-call");
const NONCE = /^[0-9a-f]{32}$/;
let keep: Keep;
let server: Server;
let base: string;
let sender: CapturingSender;
const logged: string[] = [];

beforeEach(async () => {
  keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  await keep.push([...dispatchRoles, ...callOf(CALL)]);
  sender = new CapturingSender();
  const log = (line: string) => logged.push(line);
  server = createKeepServer(keep, {
    log,
    now: Date.now,
    senders: [sender],
    pushHosts: TEST_PUSH_HOSTS,
  });
  server.listen(0, LOOPBACK);
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the Keep is not on a TCP port");
  }
  base = `http://${LOOPBACK}:${address.port}`;
});

afterEach(() => {
  server.close();
  server.closeAllConnections();
  logged.length = 0;
});

const put = (body: unknown, token?: string) =>
  fetch(`${base}/push`, {
    method: "PUT",
    body: JSON.stringify(body),
    ...(token === undefined ? {} : { headers: bearer(token) }),
  });

test("a session registers and removes its device; the status names the sender", async () => {
  const device = webDevice("alda-phone", ["summons"]);
  expect((await put(device)).status).toBe(STATUS.unauthorized);
  const alda = await session(base, ALDA);
  const unknown = { ...device, types: ["gossip"] };
  expect((await put(unknown, alda)).status).toBe(STATUS.badRequest);
  const plain = { ...device, endpoint: "http://push.example.invalid/x" };
  expect((await put(plain, alda)).status).toBe(STATUS.badRequest);
  // An address inside the host's network, which the Keep must never be made to call.
  const inside = { ...device, endpoint: "https://169.254.169.254/latest" };
  expect((await put(inside, alda)).status).toBe(STATUS.badRequest);
  expect((await put(device, alda)).status).toBe(STATUS.ok);
  expect(await keep.wakes.devices()).toEqual([
    { ...device, persona: ALDA.publicKey },
  ]);
  const removed = await fetch(`${base}/push?device=alda-phone`, {
    method: "DELETE",
    headers: bearer(alda),
  });
  expect(removed.status).toBe(STATUS.ok);
  expect(await keep.wakes.devices()).toEqual([]);
  const status = await json(
    await fetch(`${base}/keep/status`, { headers: bearer(alda) }),
  );
  expect(status.push).toEqual(["web"]);
  const keys = await json(
    await fetch(`${base}/push/key`, { headers: bearer(alda) }),
  );
  expect(keys).toEqual({ web: sender.publicKey });
});

test("a Summons wakes its Gallant only, with a type and a nonce", async () => {
  await keep.wakes.register(ALDA.publicKey, webDevice("alda", ["summons"]));
  await keep.wakes.register(DARA.publicKey, webDevice("dara", ["summons"]));
  await keep.wakes.register(CATO.publicKey, webDevice("cato", ["summons"]));
  const quiet = webDevice("alda-quiet", ["call_waiting"]);
  await keep.wakes.register(ALDA.publicKey, quiet);
  const pushed = await keep.push([summon(entityId("push-s"), CALL, ALDA)]);
  expect(pushed.map((o) => o.status)).toEqual(["accepted"]);
  await vi.waitFor(() => expect(sender.sent).toHaveLength(1));
  const [wake] = sender.sent;
  expect(wake?.device).toBe("alda");
  const body: unknown = JSON.parse(wake?.body ?? "null");
  expect(Object.keys(body ?? {}).sort()).toEqual(["n", "t"]);
  expect(body).toMatchObject({ t: "summons", n: expect.stringMatching(NONCE) });
});

test("a role granted wakes its grantee, not every member who reads it", async () => {
  await keep.wakes.register(ALDA.publicKey, webDevice("alda", ["role"]));
  await keep.wakes.register(DARA.publicKey, webDevice("dara", ["role"]));
  const grant = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("push-grant-dara"),
    lamport: 1,
    fields: { grantee: DARA.publicKey, role: "steward" },
  });
  expect((await keep.push([grant])).map((o) => o.status)).toEqual(["accepted"]);
  await vi.waitFor(() => expect(sender.sent).toHaveLength(1));
  expect(sender.sent.map((wake) => wake.device)).toEqual(["dara"]);
});

test("a device the platform calls gone loses its registrations", async () => {
  await keep.wakes.register(ALDA.publicKey, webDevice("alda", ["summons"]));
  sender.gone.add("alda");
  await keep.push([summon(entityId("push-gone"), CALL, ALDA)]);
  await vi.waitFor(async () => expect(await keep.wakes.devices()).toEqual([]));
  expect(logged.some((line) => line.includes("alda is gone"))).toBe(true);
});

test("registrations are filed, replaced and removed per device and persona", async () => {
  expect(await pushScenario(keep)).toContain("3 registrations");
});
