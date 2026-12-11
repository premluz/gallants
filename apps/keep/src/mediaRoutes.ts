// The image routes of ADR-025, decision 9. Both need a session: uploads come from a
// persona, and an image is served only to a reader of an event citing it.
import type { IncomingMessage } from "node:http";
import type { Hex } from "@gallants/protocol";
import { HttpError, readJson, STATUS, stringField } from "./http-util.ts";
import type { Keep } from "./keep.ts";

export const MEDIA_ROUTES: ReadonlySet<string> = new Set([
  "GET /media",
  "POST /media",
]);

/** One of the MEDIA_ROUTES, for the persona the session proved. */
export async function mediaRoute(
  keep: Keep,
  request: IncomingMessage,
  where: string,
  url: URL,
  persona: Hex,
  now: number,
): Promise<unknown> {
  if (where === "POST /media") {
    const body = await readJson(request);
    return { name: await keep.media.upload(stringField(body, "data"), now) };
  }
  const name = url.searchParams.get("name") ?? "";
  const data = await keep.media.read(name, persona, (...at) =>
    keep.rules.visible(...at),
  );
  // Unknown and unreadable look alike, so a name says nothing about what is held.
  if (data === null) throw new HttpError(STATUS.notFound, "no such image");
  return { data };
}
