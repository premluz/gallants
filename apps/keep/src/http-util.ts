import type { IncomingMessage, ServerResponse } from "node:http";

/** Larger pushes must be split by the client; the outbox sends batches of 100. */
export const MAX_BODY_BYTES = 4 * 1024 * 1024;

export const STATUS = {
  ok: 200,
  noContent: 204,
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  conflict: 409,
  tooLarge: 413,
  tooMany: 429,
  internal: 500,
} as const;

const PREFLIGHT_MAX_AGE_SECONDS = 600;

/**
 * Devices call the Keep from another origin: the web app's, or the local one of the
 * mobile shell. A session is a bearer token the client attaches itself, never a
 * cookie, so a page on any origin gains nothing it could not do with its own keys.
 */
export const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, PUT, DELETE",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-max-age": String(PREFLIGHT_MAX_AGE_SECONDS),
} as const;

/** Answers the browser's question before a cross-origin request; no session needed. */
export function sendPreflight(response: ServerResponse): void {
  response.writeHead(STATUS.noContent, CORS_HEADERS);
  response.end();
}

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const NO_ROUTE = "(no route)";
const PARSE_BASE = "http://keep.invalid";

/**
 * One log line for a request that failed (REQ-017). The query never appears: it
 * carries bundle locators, cells and image names. A path nobody serves is the client's
 * text, so it is not repeated. The reason is given only for the Keep's own faults; a
 * refusal's reason quotes what the client sent, and the client has it in the answer.
 */
export function failureLine(
  request: Pick<IncomingMessage, "method" | "url">,
  status: number,
  reason: string,
): string {
  const raw = request.url ?? "/";
  const isServed = status !== STATUS.notFound && URL.canParse(raw, PARSE_BASE);
  const path = isServed ? new URL(raw, PARSE_BASE).pathname : NO_ROUTE;
  const line = `${request.method} ${path} -> ${status}`;
  return status >= STATUS.internal ? `${line}: ${reason}` : line;
}

export async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    if (!(chunk instanceof Buffer)) {
      throw new HttpError(STATUS.badRequest, "unexpected body");
    }
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new HttpError(STATUS.tooLarge, "body too large");
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    throw new HttpError(
      STATUS.badRequest,
      `body is not JSON: ${String(error)}`,
    );
  }
}

export function send(
  response: ServerResponse,
  status: number,
  body: unknown,
): void {
  response.writeHead(status, {
    ...CORS_HEADERS,
    "content-type": "application/json",
  });
  response.end(JSON.stringify(body));
}

export function stringField(body: unknown, field: string): string {
  const value: unknown =
    typeof body === "object" && body !== null
      ? Reflect.get(body, field)
      : undefined;
  if (typeof value !== "string") {
    throw new HttpError(STATUS.badRequest, `${field} must be a string`);
  }
  return value;
}

const FORWARDED_SEPARATOR = ",";

/**
 * Caddy sets X-Forwarded-For and ignores the value a client sends (its reverse_proxy
 * documentation, read 2026-12-07); the last entry is the address the proxy saw.
 */
export function addressOf(
  request: IncomingMessage,
  trustProxy: boolean,
): string {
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

/**
 * The address a request is counted under (TASK-078). Behind the proxy a request with
 * no forwarded address came from inside the stack, as the health probe does, and is
 * counted under its socket's address; `addressOf` would refuse it.
 */
export function callerOf(
  request: IncomingMessage,
  trustProxy: boolean,
): string {
  const isForwarded = typeof request.headers["x-forwarded-for"] === "string";
  return addressOf(request, trustProxy && isForwarded);
}
