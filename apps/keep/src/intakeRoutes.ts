import type { IncomingMessage } from "node:http";
import { isHex128 } from "@gallants/protocol";
import { addressOf, HttpError, readJson, STATUS } from "./http-util.ts";
import type { Intake } from "./intake/intake.ts";

export type IntakeContext = { intake: Intake; trustProxy: boolean };

/** The first two need no session: the public form asks before it has a key in use. */
export const INTAKE_ROUTES: ReadonlySet<string> = new Set([
  "GET /intake/chapters",
  "GET /intake/challenge",
  "POST /intake/report",
]);

const CELL = /^[0-9bcdefghjkmnpqrstuvwxyz]{1,12}$/;

function field(body: unknown, name: string): unknown {
  return typeof body === "object" && body !== null
    ? Reflect.get(body, name)
    : undefined;
}

async function report(
  context: IntakeContext,
  request: IncomingMessage,
): Promise<unknown> {
  const body = await readJson(request);
  const stamp = field(body, "stamp");
  const salt = field(stamp, "salt");
  const counter = field(stamp, "counter");
  if (!isHex128(salt) || typeof counter !== "number") {
    throw new HttpError(
      STATUS.badRequest,
      "a Report needs a stamp: a salt from /intake/challenge and a counter",
    );
  }
  return context.intake.submit(
    field(body, "event"),
    { salt, counter },
    addressOf(request, context.trustProxy),
  );
}

/** One of the INTAKE_ROUTES (ADR-021, decisions 2 and 9). */
export async function intakeRoute(
  context: IntakeContext,
  request: IncomingMessage,
  where: string,
  url: URL,
): Promise<unknown> {
  if (where === "GET /intake/chapters") {
    const cell = url.searchParams.get("cell");
    if (cell === null || !CELL.test(cell)) {
      throw new HttpError(STATUS.badRequest, "cell must be a geohash");
    }
    return context.intake.coverage(cell);
  }
  if (where === "GET /intake/challenge") {
    const challenge = context.intake.challenge();
    if (challenge === null) {
      throw new HttpError(STATUS.tooMany, "too many open challenges; wait");
    }
    return challenge;
  }
  if (where === "POST /intake/report") return report(context, request);
  throw new HttpError(STATUS.notFound, `no intake route ${where}`);
}
