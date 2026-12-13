import type { IncomingHttpHeaders } from "node:http";
import { request } from "node:https";

/** The response's headers; a repeated one keeps every value. */
function answered(raw: IncomingHttpHeaders): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(raw)) {
    for (const each of [value].flat()) {
      if (each !== undefined) headers.append(name, each);
    }
  }
  return headers;
}

/**
 * A `fetch` for the device side of EXP-005 that trusts the given certificate
 * authorities: each local stack's Caddy signs with its own root, which Node.js's
 * fetch cannot be told about per call. Supports what HttpTransport sends: string
 * bodies, plain headers and an abort signal.
 */
export function fetchTrusting(authorities: readonly string[]): typeof fetch {
  return async (input, init) => {
    if (input instanceof Request) throw new Error("pass a URL, not a Request");
    const body = init?.body;
    if (body !== undefined && body !== null && typeof body !== "string") {
      throw new Error("only string bodies are supported");
    }
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    return new Promise<Response>((resolve, reject) => {
      const outgoing = request(
        new URL(input),
        {
          method: init?.method ?? "GET",
          headers,
          ca: [...authorities],
          ...(init?.signal ? { signal: init.signal } : {}),
        },
        (incoming) => {
          const chunks: Buffer[] = [];
          incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
          incoming.on("error", reject);
          incoming.on("end", () => {
            if (incoming.statusCode === undefined) {
              reject(new Error(`no status from ${String(input)}`));
              return;
            }
            resolve(
              new Response(Buffer.concat(chunks), {
                status: incoming.statusCode,
                headers: answered(incoming.headers),
              }),
            );
          });
        },
      );
      outgoing.on("error", reject);
      outgoing.end(body ?? undefined);
    });
  };
}
