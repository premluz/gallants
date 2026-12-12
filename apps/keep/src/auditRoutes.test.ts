// `GET /audit` and `GET /keep/status` over HTTP (ADR-028, decisions 7 and 13): both
// need a session; the audit log answers a Steward of the Circle, the status a holder
// of `manage_order`, and anyone else is refused with 403.
import { once } from "node:events";
import type { Server } from "node:http";
import { EVENT } from "@gallants/protocol";
import {
  ALDA,
  CIRCLE,
  DARA,
  EDDA,
  entityId,
  foundingGallant,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { HttpTransport, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { afterEach, beforeEach, expect, test } from "vitest";
import { STATUS } from "./http-util.ts";
import { Keep } from "./keep.ts";
import { createKeepServer } from "./server.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { found } from "./testing/harness.ts";
import { bearer, json, session } from "./testing/httpSession.ts";
import { member } from "./testing/scenario.ts";

const LOOPBACK = "127.0.0.1";
const VERSION = "0.0.0-test";
let server: Server;
let base: string;

beforeEach(async () => {
  const keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  const steward = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("audit-route-steward"),
    lamport: 1,
    fields: { grantee: EDDA.publicKey, role: "steward" },
  });
  await keep.push([member(EDDA), foundingGallant(EDDA), steward]);
  const options = { log: () => undefined, now: () => 0, version: VERSION };
  server = createKeepServer(keep, options);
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
});

const audit = `/audit?scope=${encodeURIComponent(CIRCLE)}`;
const get = (path: string, token?: string) =>
  fetch(
    `${base}${path}`,
    token === undefined ? {} : { headers: bearer(token) },
  );

test("the audit log serves a Steward headers without payloads; others get 403", async () => {
  expect((await get(audit)).status).toBe(STATUS.unauthorized);
  const dara = await session(base, DARA);
  expect((await get(audit, dara)).status).toBe(STATUS.forbidden);
  const edda = await session(base, EDDA);
  expect((await get("/audit", edda)).status).toBe(STATUS.badRequest);
  const served = await get(audit, edda);
  expect(served.status).toBe(STATUS.ok);
  const { headers } = await json(served);
  expect(Array.isArray(headers) && headers.length > 0).toBe(true);
  const payloads = Array.isArray(headers)
    ? headers.map((h: unknown) =>
        typeof h === "object" && h !== null && "payload" in h ? h.payload : 1,
      )
    : [];
  expect(payloads.every((payload) => payload === null)).toBe(true);
});

test("the device's transport syncs the log into the store's audit tables", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  const kept = await store.audit().sync(new HttpTransport(base, EDDA), CIRCLE);
  const log = store.audit().log(CIRCLE);
  expect(kept).toBeGreaterThan(0);
  expect(log.headers).toHaveLength(kept);
  expect(log.headers.every((header) => header.payload === null)).toBe(true);
  expect(store.countEvents(CIRCLE)).toBe(0);
  const refused = store.audit().sync(new HttpTransport(base, DARA), CIRCLE);
  await expect(refused).rejects.toThrow("403");
});

test("the status answers a Seneschal with sessions, refusals and version", async () => {
  const edda = await session(base, EDDA);
  expect((await get("/keep/status", edda)).status).toBe(STATUS.forbidden);
  const alda = await session(base, ALDA);
  await fetch(`${base}/push`, {
    method: "POST",
    headers: bearer(alda),
    body: JSON.stringify([{ not: "an event" }]),
  });
  const served = await get("/keep/status", alda);
  expect(served.status).toBe(STATUS.ok);
  const body = await json(served);
  expect(body.version).toBe(VERSION);
  expect(body.sync).toEqual({ sessions: 2, refusals: 1 });
  expect(body.lastBackup).toBeNull();
  const status = await new HttpTransport(base, ALDA).keepStatus();
  expect(status).toMatchObject({ version: VERSION, lastBackup: null });
  await expect(new HttpTransport(base, EDDA).keepStatus()).rejects.toThrow(
    "403",
  );
});
