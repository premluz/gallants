// The image routes over HTTP (ADR-025, decision 9): both need a session, and an image
// a persona may not read answers as if it did not exist. The bytes are invented.
import { once } from "node:events";
import type { Server } from "node:http";
import { EVENT, type KeyPair, sha256HexOfBytes } from "@gallants/protocol";
import {
  CATO,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { afterEach, beforeEach, expect, test } from "vitest";
import { STATUS } from "./http-util.ts";
import { Keep } from "./keep.ts";
import { createKeepServer } from "./server.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { found } from "./testing/harness.ts";
import { bearer, json, session as openSession } from "./testing/httpSession.ts";

const IMAGE = Buffer.from("Invented image bytes").toString("base64");
const LOOPBACK = "127.0.0.1";
let keep: Keep;
let server: Server;
let base: string;

beforeEach(async () => {
  keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  server = createKeepServer(keep, { log: () => undefined, now: () => 0 });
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

const session = (keys: KeyPair) => openSession(base, keys);

test("an image is uploaded and read under a session, by readers only", async () => {
  const anonymous = await fetch(`${base}/media`, {
    method: "POST",
    body: JSON.stringify({ data: IMAGE }),
  });
  expect(anonymous.status).toBe(STATUS.unauthorized);
  const dara = await session(DARA);
  const uploaded = await fetch(`${base}/media`, {
    method: "POST",
    headers: bearer(dara),
    body: JSON.stringify({ data: IMAGE }),
  });
  const { name } = await json(uploaded);
  if (typeof name !== "string") throw new Error("no image name");
  const allowed = makeEvent({
    type: EVENT.charterSet,
    by: ROOT,
    entity: entityId("charter-squires"),
    lamport: 3,
    fields: { fields: { squires_post: "yes" } },
  });
  const cited = makeEvent({
    type: EVENT.postPublished,
    by: DARA,
    entity: entityId("post-over-http"),
    lamport: 4,
    fields: { kind: "member", body: "Invented", media: [name] },
  });
  const outcomes = await keep.push([allowed, cited]);
  expect(outcomes.map((o) => o.status)).toEqual(["accepted", "accepted"]);
  const read = (token: string) =>
    fetch(`${base}/media?name=${name}`, { headers: bearer(token) });
  expect(await json(await read(dara))).toEqual({ data: IMAGE });
  expect((await read(await session(CATO))).status).toBe(STATUS.notFound);
});

test("the device's transport uploads under the bytes' SHA-256 and fetches by citation", async () => {
  const dara = new HttpTransport(base, DARA);
  const name = await dara.uploadMedia(IMAGE);
  expect(name).toBe(sha256HexOfBytes(Buffer.from(IMAGE, "base64")));
  const allowed = makeEvent({
    type: EVENT.charterSet,
    by: ROOT,
    entity: entityId("charter-transport"),
    lamport: 3,
    fields: { fields: { squires_post: "yes" } },
  });
  const cited = makeEvent({
    type: EVENT.postPublished,
    by: DARA,
    entity: entityId("post-by-transport"),
    lamport: 4,
    fields: { kind: "member", body: "Invented", media: [name] },
  });
  const outcomes = await keep.push([allowed, cited]);
  expect(outcomes.map((o) => o.status)).toEqual(["accepted", "accepted"]);
  expect(await dara.fetchMedia(name)).toBe(IMAGE);
  expect(await new HttpTransport(base, CATO).fetchMedia(name)).toBeNull();
});
