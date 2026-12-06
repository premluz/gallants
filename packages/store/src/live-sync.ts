import type { HttpTransport } from "./http-transport.ts";
import type { LocalStore, SyncReport } from "./store.ts";

export type LiveSync = {
  stop(): void;
  /** Settles with why the socket ended; the caller decides when to reconnect. */
  closed: Promise<string>;
};

export type LiveSyncHandlers = {
  synced?: (report: SyncReport) => void;
  failed: (error: Error) => void;
};

/**
 * Settles with why the socket ended. Node's WebSocket can fire `error` without a
 * following `close` when the handshake is cut, so either event ends it.
 */
function ended(socket: WebSocket): Promise<string> {
  return new Promise((resolve) => {
    socket.addEventListener("close", (event) =>
      resolve(`${event.code} ${event.reason}`),
    );
    socket.addEventListener("error", () => resolve("error"));
  });
}

function opened(socket: WebSocket, end: Promise<string>): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.addEventListener("open", () => resolve(), { once: true });
    end.then((why) => reject(new Error(`subscribe did not open: ${why}`)));
  });
}

/**
 * Keeps a device current while online: the Keep announces new cursors over a
 * WebSocket and the device pulls (SPEC-005). Announcements that arrive during a sync
 * queue exactly one more sync. Periodic sync remains the fallback when it closes.
 */
export async function startLiveSync(
  store: LocalStore,
  transport: HttpTransport,
  scopes: readonly string[],
  handlers: LiveSyncHandlers,
): Promise<LiveSync> {
  const socket = new WebSocket(await transport.subscribeUrl(scopes));
  const closed = ended(socket);
  await opened(socket, closed);
  let running = false;
  let again = false;
  const run = async (): Promise<void> => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    do {
      again = false;
      // Sync before the optional call: `?.` would skip evaluating its argument.
      const report = await store.sync(transport, scopes);
      handlers.synced?.(report);
    } while (again);
    running = false;
  };
  socket.addEventListener("message", () => {
    run().catch((error: unknown) => {
      running = false;
      handlers.failed(
        error instanceof Error ? error : new Error(String(error)),
      );
    });
  });
  return { stop: () => socket.close(), closed };
}
