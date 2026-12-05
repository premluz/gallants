import type { IncomingMessage, ServerResponse } from "node:http";

/** Larger pushes must be split by the client; the outbox sends batches of 100. */
export const MAX_BODY_BYTES = 4 * 1024 * 1024;

export const STATUS = {
  ok: 200,
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  tooLarge: 413,
  internal: 500,
} as const;

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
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
  response.writeHead(status, { "content-type": "application/json" });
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
