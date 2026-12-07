import type { IncomingMessage } from "node:http";
import { isHex256 } from "@gallants/protocol";
import type { BundleShelf } from "./bundles.ts";
import { HttpError, readJson, STATUS } from "./http-util.ts";

/**
 * Lookups one address may make per window (ADR-018, decision 5). A member restoring
 * needs one or two; the limit slows someone walking locators from one address, while
 * the operator, who holds every bundle, is not stopped by it.
 */
export const BUNDLE_LOOKUPS_PER_WINDOW = 10;
export const BUNDLE_WINDOW_MS = 60_000;

/** A fixed window per address; old windows are dropped as they are seen. */
export class LookupLimit {
  private readonly now: () => number;
  private readonly windows = new Map<
    string,
    { start: number; count: number }
  >();

  constructor(now: () => number) {
    this.now = now;
  }

  take(address: string): void {
    const now = this.now();
    for (const [key, window] of this.windows) {
      if (now - window.start >= BUNDLE_WINDOW_MS) this.windows.delete(key);
    }
    const window = this.windows.get(address) ?? { start: now, count: 0 };
    if (window.count >= BUNDLE_LOOKUPS_PER_WINDOW) {
      throw new HttpError(
        STATUS.tooMany,
        "too many bundle lookups; wait a minute",
      );
    }
    this.windows.set(address, { ...window, count: window.count + 1 });
  }
}

export type BundleContext = {
  bundles: BundleShelf;
  lookups: LookupLimit;
  /** Behind the stack's proxy every request comes from the proxy's address. */
  trustProxy: boolean;
};

export const BUNDLE_ROUTES: ReadonlySet<string> = new Set([
  "GET /bundle",
  "POST /bundle",
  "POST /bundle/delete",
]);

const FORWARDED_SEPARATOR = ",";

/**
 * Caddy sets X-Forwarded-For and ignores the value a client sends (its reverse_proxy
 * documentation, read 2026-12-07); the last entry is the address the proxy saw.
 */
function addressOf(request: IncomingMessage, trustProxy: boolean): string {
  const forwarded = request.headers["x-forwarded-for"];
  const address = trustProxy
    ? (typeof forwarded === "string" ? forwarded : "")
        .split(FORWARDED_SEPARATOR)
        .at(-1)
        ?.trim()
    : request.socket.remoteAddress;
  if (address === undefined || address === "") {
    throw new HttpError(STATUS.badRequest, "the client address is unknown");
  }
  return address;
}

/** One of the BUNDLE_ROUTES. */
export async function bundleRoute(
  context: BundleContext,
  request: IncomingMessage,
  where: string,
  url: URL,
): Promise<unknown> {
  if (where === "GET /bundle") {
    const locator = url.searchParams.get("locator");
    if (!isHex256(locator)) {
      throw new HttpError(STATUS.badRequest, "locator must be 32 bytes of hex");
    }
    context.lookups.take(addressOf(request, context.trustProxy));
    // Not found is an answer, not an error: nothing about the locator reaches the log.
    return { bundle: await context.bundles.read(locator) };
  }
  if (where === "POST /bundle") {
    await context.bundles.write(await readJson(request));
    return { stored: true };
  }
  if (where === "POST /bundle/delete") {
    await context.bundles.remove(await readJson(request));
    return { deleted: true };
  }
  throw new HttpError(STATUS.notFound, `no bundle route ${where}`);
}
