// The device's local store (REQ-045) for the web app. It runs in a dedicated worker
// because the OPFS database needs synchronous file handles, which pages do not get.
import { LocalStore, type SqlDriver } from "@gallants/store";
import { openOpfsDriver } from "@gallants/store/wasm";
import {
  parseRequest,
  requestIdOf,
  type StoreCall,
  type StoreReply,
} from "./messages.ts";

type WorkerPort = {
  postMessage(message: StoreReply): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent) => void,
  ): void;
};
const port: WorkerPort = globalThis;

let opened: { driver: SqlDriver; store: LocalStore } | null = null;

function store(): LocalStore {
  if (opened === null) throw new Error("the store is not open");
  return opened.store;
}

async function answer(call: StoreCall): Promise<unknown> {
  switch (call.kind) {
    case "open": {
      if (opened !== null) throw new Error("the store is already open");
      const driver = await openOpfsDriver(call.filename);
      opened = { driver, store: new LocalStore(driver, call.root) };
      return null;
    }
    case "record":
      store().record(call.event);
      return null;
    case "profile":
      return store().readModel(call.scope).profiles[call.persona] ?? null;
    case "close":
      opened?.driver.close();
      opened = null;
      return null;
  }
}

async function reply(data: unknown): Promise<void> {
  // An unaddressed failure makes the page fail every waiting call.
  const id = requestIdOf(data);
  try {
    const value = await answer(parseRequest(data));
    port.postMessage({ id, ok: true, value });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    port.postMessage({ id, ok: false, message });
  }
}

// Opening is asynchronous, so requests are answered strictly in arrival order.
let queue: Promise<void> = Promise.resolve();
port.addEventListener("message", (event) => {
  queue = queue.then(() => reply(event.data));
});
