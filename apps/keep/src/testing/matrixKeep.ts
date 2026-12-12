// The Keep every TEST-020 cell runs against: the founding, one holder per role, the
// Calls and the Quest the cells answer, and a probe per read.
import { openMemoryDriver } from "@gallants/store/wasm";
import { expect } from "vitest";
import { Keep } from "../keep.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";
import { found } from "./harness.ts";
import { matrixSetup, probe, READS } from "./matrix.ts";
import { orderProbe } from "./matrixChronicle.ts";
import { dispatchSetup } from "./matrixDispatch.ts";
import { questSetup } from "./matrixQuests.ts";
import { ROOT } from "./scenario.ts";

export async function openMatrixKeep(): Promise<Keep> {
  const opened = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(opened);
  const events = [
    ...matrixSetup(),
    ...dispatchSetup(),
    ...questSetup(),
    ...Object.values(READS).map((visibility) => probe(visibility)),
    orderProbe(),
  ];
  const outcomes = await opened.push(events);
  expect(outcomes.filter((o) => o.status !== "accepted")).toEqual([]);
  return opened;
}
