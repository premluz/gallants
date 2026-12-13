// Where this build keeps its store and finds its Keep. Which Order it belongs to is
// in orderKey.ts.

/** The device's event log on the origin private file system. */
export const STORE_FILENAME = "/gallants.sqlite3";

export const KEEP_PATH = "/keep";

/**
 * Where this build finds its Keep: `VITE_KEEP_URL` when set (the mobile shell has no
 * origin of its own to share), otherwise the app's own origin under `/keep`, where a
 * Compose deployment's proxy puts it (SPEC-005).
 */
export function keepUrl(): string {
  const configured = import.meta.env.VITE_KEEP_URL;
  if (configured !== undefined && configured !== "") return configured;
  return new URL(KEEP_PATH, window.location.origin).href;
}
