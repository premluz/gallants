// A new version of the app waits (ADR-033, decision 5; REQ-136). The service worker is
// built to wait, so a downloaded version takes over only when the member agrees here,
// or when the app next starts with no page of it open, which the browser does itself.
// It never replaces a page in use, and it does not touch the device's store.

/** The message the generated service worker waits for before it takes over. */
const TAKE_OVER = { type: "SKIP_WAITING" };

export type AppUpdate = {
  /** Calls `onReady` once a new version waits; returns how to stop watching. */
  watch(onReady: () => void): () => void;
  /** Lets the waiting version take over and starts the app on it. */
  apply(): void;
};

type Stops = (() => void)[];

function listen(
  stops: Stops,
  target: EventTarget,
  type: string,
  on: () => void,
) {
  target.addEventListener(type, on);
  stops.push(() => target.removeEventListener(type, on));
}

function failed(what: string): (error: unknown) => void {
  return (error) => console.warn(`app update: ${what} failed`, error);
}

function follow(
  registration: ServiceWorkerRegistration,
  stops: Stops,
  onReady: () => void,
) {
  const workers = navigator.serviceWorker;
  // A first install has no page to replace: only a worker waiting behind the one that
  // controls this page is an update.
  const note = () => {
    if (registration.waiting !== null && workers.controller !== null) onReady();
  };
  note();
  listen(stops, registration, "updatefound", () => {
    const next = registration.installing;
    if (next !== null) listen(stops, next, "statechange", note);
  });
  // A page left open for days asks when it is looked at again.
  listen(stops, document, "visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    registration.update().catch(failed("asking for a new version"));
  });
}

/** Null where the platform has no service worker, as in the mobile shells. */
export function browserUpdate(): AppUpdate | null {
  if (!("serviceWorker" in navigator)) return null;
  const workers = navigator.serviceWorker;
  let isAsked = false;
  return {
    watch(onReady) {
      const stops: Stops = [];
      const wasControlled = workers.controller !== null;
      workers.ready
        .then((registration) => follow(registration, stops, onReady))
        .catch(failed("reading the service worker"));
      listen(stops, workers, "controllerchange", () => {
        if (isAsked) window.location.reload();
        // Another page of the app agreed: this one runs the old version until reloaded.
        else if (wasControlled) onReady();
      });
      return () => {
        for (const stop of stops.splice(0)) stop();
      };
    },
    apply() {
      workers
        .getRegistration()
        .then((registration) => {
          const waiting = registration?.waiting ?? null;
          if (waiting === null) {
            window.location.reload();
            return;
          }
          isAsked = true;
          waiting.postMessage(TAKE_OVER);
        })
        .catch(failed("applying the new version"));
    },
  };
}
