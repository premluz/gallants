// ADR-026 on the Keep: the scenario test:postgres also runs, the address's filters,
// and `GET /quests` needing a session.
import { once } from "node:events";
import type { Server } from "node:http";
import { ROOT } from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { afterEach, expect, test } from "vitest";
import { HttpError, STATUS } from "./http-util.ts";
import { Keep } from "./keep.ts";
import { queryOf } from "./questRoutes.ts";
import { createKeepServer } from "./server.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { questScenario } from "./testing/quest-scenario.ts";

const LOOPBACK = "127.0.0.1";
let server: Server | null = null;

afterEach(() => {
  server?.close();
  server = null;
});

const openKeep = async () =>
  Keep.open(sqliteStorage(await openMemoryDriver()), ROOT.publicKey);

test("refusals, Order-wide serving, the attendees place and search on SQLite", async () => {
  expect(await questScenario(await openKeep())).toContain("searched");
});

test("the address's filters become the query; a bad one is refused", () => {
  const url = new URL(
    "http://keep.invalid/quests?from=u33dc&after=5&kind=muster&places=yes&text=fence",
  );
  expect(queryOf(url)).toEqual({
    from: "u33dc",
    after: 5,
    kind: "muster",
    hasPlaces: true,
    text: "fence",
  });
  const bad = (query: string) => () =>
    queryOf(new URL(`http://keep.invalid/quests?${query}`));
  for (const query of ["after=soon", "kind=feast", "places=maybe"]) {
    expect(bad(query)).toThrow(HttpError);
  }
});

test("GET /quests needs a session", async () => {
  const keep = await openKeep();
  server = createKeepServer(keep, { log: () => undefined, now: () => 0 });
  server.listen(0, LOOPBACK);
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string")
    throw new Error("no port");
  const response = await fetch(`http://${LOOPBACK}:${address.port}/quests`);
  expect(response.status).toBe(STATUS.unauthorized);
});
