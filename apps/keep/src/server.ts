import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { Keep } from "./keep.ts";

/** Larger pushes must be split by the client; the outbox sends batches of 100. */
export const MAX_BODY_BYTES = 4 * 1024 * 1024;

const STATUS = {
  ok: 200,
  badRequest: 400,
  notFound: 404,
  tooLarge: 413,
  internal: 500,
} as const;

const CURSOR = /^\d+$/;

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    if (!(chunk instanceof Buffer))
      throw new HttpError(STATUS.badRequest, "unexpected body");
    size += chunk.length;
    if (size > MAX_BODY_BYTES)
      throw new HttpError(STATUS.tooLarge, "body too large");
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

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

async function route(keep: Keep, request: IncomingMessage): Promise<unknown> {
  const url = new URL(request.url ?? "/", "http://keep.invalid");
  if (request.method === "POST" && url.pathname === "/push") {
    const body = await readJson(request);
    if (!Array.isArray(body))
      throw new HttpError(STATUS.badRequest, "push takes a list");
    return keep.push(body);
  }
  if (request.method === "GET" && url.pathname === "/pull") {
    const scope = url.searchParams.get("scope");
    const cursor = url.searchParams.get("cursor");
    if (scope === null)
      throw new HttpError(STATUS.badRequest, "pull needs a scope");
    if (cursor !== null && !CURSOR.test(cursor)) {
      throw new HttpError(STATUS.badRequest, `cursor ${cursor} is malformed`);
    }
    return keep.pull(scope, cursor);
  }
  throw new HttpError(
    STATUS.notFound,
    `no route ${request.method} ${url.pathname}`,
  );
}

/**
 * The sync endpoints of SPEC-005 over HTTP: push and pull. `hello` (proof of key
 * control and scope list) and `subscribe` (WebSocket) are not built yet (PROG-013).
 */
export function createKeepServer(
  keep: Keep,
  log: (line: string) => void,
): Server {
  return createServer((request, response) => {
    route(keep, request).then(
      (body) => send(response, STATUS.ok, body),
      (error: unknown) => {
        const status =
          error instanceof HttpError ? error.status : STATUS.internal;
        const message = error instanceof Error ? error.message : String(error);
        log(`${request.method} ${request.url} -> ${status}: ${message}`);
        send(response, status, { error: message });
      },
    );
  });
}
