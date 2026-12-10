import { EVENT, type SignedEvent } from "@gallants/protocol";
import {
  CIRCLE,
  DARA,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
} from "@gallants/protocol/testing";
import { LocalStore } from "../store.ts";
import { openOpfsDriver, removeOpfsFile } from "../wasm-driver.ts";
import type { KeepTransport, PullPage } from "../wire.ts";
import type { ProbeMessage, ProbeRequest, ProbeResult } from "./probe-types.ts";

const PAGE_SIZE = 500;

type WorkerPort = {
  postMessage(message: unknown): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent) => void,
  ): void;
};
const port: WorkerPort = globalThis;

function timed<T>(work: () => T): { value: T; ms: number } {
  const start = performance.now();
  const value = work();
  return { value, ms: Math.round(performance.now() - start) };
}

/** Serves pre-signed events in pages, as a Keep would, without a network. */
function pagedSource(events: readonly SignedEvent[]): KeepTransport {
  return {
    keep: "probe",
    // The probe measures storage: no event it serves names this persona.
    persona: ROOT.publicKey,
    push: async () => [],
    pull: async (_scope, cursor): Promise<PullPage> => {
      const from = cursor === null ? 0 : Number(cursor);
      const to = Math.min(events.length, from + PAGE_SIZE);
      return {
        events: events.slice(from, to),
        cursor: String(to),
        more: to < events.length,
        lineage: "probe",
      };
    },
  };
}

function sign(count: number): SignedEvent[] {
  return Array.from({ length: count }, (_, i) =>
    makeEvent({
      type: EVENT.reportSubmitted,
      by: DARA,
      entity: entityId(`probe-${i}`),
      lamport: i + 1,
      fields: reportFields(`Invented probe request ${i}`),
    }),
  );
}

async function usage(): Promise<{ usage: number; quota: number }> {
  const { usage: used, quota } = await navigator.storage.estimate();
  if (used === undefined || quota === undefined) {
    throw new Error("this browser does not report storage usage");
  }
  return { usage: used, quota };
}

function queries(store: LocalStore, events: number) {
  const count = timed(() => store.countEvents(CIRCLE));
  const byType = timed(() => store.countEvents(CIRCLE, EVENT.reportSubmitted));
  const lookup = timed(() =>
    store.countEntity(entityId(`probe-${events >> 1}`)),
  );
  const model = timed(
    () => Object.keys(store.readModel(CIRCLE).reports).length,
  );
  if (count.value !== events || lookup.value !== 1 || model.value !== events) {
    throw new Error(
      `probe stored ${count.value} events, read model has ${model.value}`,
    );
  }
  return {
    countMs: count.ms,
    countByTypeMs: byType.ms,
    entityLookupMs: lookup.ms,
    readModelMs: model.ms,
  };
}

/** The stage the probe is in, so a failure says where it happened. */
let stage = "starting";

async function probe(request: ProbeRequest): Promise<ProbeResult> {
  stage = "opening the OPFS pool";
  await removeOpfsFile(request.filename);
  stage = "estimating storage";
  const before = await usage();
  stage = "signing events";
  const signed = timed(() => sign(request.events));
  stage = "opening the database";
  const driver = await openOpfsDriver(request.filename);
  stage = "storing events";
  const store = new LocalStore(driver, ROOT.publicKey);
  const start = performance.now();
  const report = await store.sync(pagedSource(signed.value), [CIRCLE]);
  if (report.failed !== null) throw report.failed;
  const ingestMs = Math.round(performance.now() - start);
  stage = "querying";
  const timings = queries(store, request.events);
  driver.close();
  stage = "reopening";
  const reopened = await openOpfsDriver(request.filename);
  const reopenedCount = new LocalStore(reopened, ROOT.publicKey).countEvents(
    CIRCLE,
  );
  const after = await usage();
  reopened.close();
  await removeOpfsFile(request.filename);
  return {
    events: request.events,
    signMs: signed.ms,
    ingestMs,
    ...timings,
    reopenedCount,
    persisted: await navigator.storage.persisted(),
    usageBeforeBytes: before.usage,
    usageAfterBytes: after.usage,
    quotaBytes: after.quota,
  };
}

function parseRequest(data: unknown): ProbeRequest {
  if (typeof data !== "object" || data === null)
    throw new Error("probe request is empty");
  const events = "events" in data ? data.events : undefined;
  const filename = "filename" in data ? data.filename : undefined;
  if (typeof events !== "number" || typeof filename !== "string") {
    throw new Error("probe request needs events and filename");
  }
  return { events, filename };
}

port.addEventListener("message", (event) => {
  const reply = (message: ProbeMessage): void => port.postMessage(message);
  Promise.resolve()
    .then(() => probe(parseRequest(event.data)))
    .then(
      (result) => reply({ kind: "result", result }),
      (error: unknown) =>
        reply({ kind: "error", message: `while ${stage}: ${String(error)}` }),
    );
});
