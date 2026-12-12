import type { IncomingMessage } from "node:http";
import { isHex256 } from "@gallants/protocol";
import type { BundleShelf } from "./bundles.ts";
import { addressOf, HttpError, readJson, STATUS } from "./http-util.ts";
import { type RequestGate, WindowLimit } from "./requestLimits.ts";

/**
 * Lookups one address may make per window (ADR-018, decision 5). A member restoring
 * needs one or two; the limit slows someone walking locators from one address, while
 * the operator, who holds every bundle, is not stopped by it.
 */
export const BUNDLE_LOOKUPS_PER_WINDOW = 10;
export const BUNDLE_WINDOW_MS = 60_000;

/** The lookup limit of one Keep server. */
export function lookupLimit(now: () => number): WindowLimit {
  return new WindowLimit(now, {
    perWindow: BUNDLE_LOOKUPS_PER_WINDOW,
    windowMs: BUNDLE_WINDOW_MS,
    what: "bundle lookups",
  });
}

export type BundleContext = {
  bundles: BundleShelf;
  lookups: WindowLimit;
  gate: Pick<RequestGate, "bundleWrites">;
  /** Behind the stack's proxy every request comes from the proxy's address. */
  trustProxy: boolean;
};

export const BUNDLE_ROUTES: ReadonlySet<string> = new Set([
  "GET /bundle",
  "POST /bundle",
  "POST /bundle/delete",
]);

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
  // Writes are signed but cost the Keep storage and a signature check each.
  context.gate.bundleWrites.take(addressOf(request, context.trustProxy));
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
