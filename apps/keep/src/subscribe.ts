import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { type WebSocket, WebSocketServer } from "ws";
import type { Arrival } from "./arrivals.ts";
import type { Keep } from "./keep.ts";
import type { RequestGate } from "./requestLimits.ts";
import type { Sessions } from "./sessions.ts";

/**
 * SPEC-005 `subscribe`: a WebSocket that announces new cursors; the client then pulls.
 * Token and scopes travel in the query, because browsers cannot set headers on a
 * WebSocket. Entitlement and session are checked again before every message.
 */
export const SUBSCRIBE_PATH = "/subscribe";

const REFUSE = {
  unauthorized: "401 Unauthorized",
  forbidden: "403 Forbidden",
  notFound: "404 Not Found",
  tooMany: "429 Too Many Requests",
  internal: "500 Internal Server Error",
} as const;
/** RFC 6455 close code for "policy violation". */
const POLICY_VIOLATION = 1008;
/** RFC 6455 close code for "internal error". */
const INTERNAL_ERROR = 1011;

type Log = (line: string) => void;

function refuse(socket: Duplex, status: string, why: string, log: Log): void {
  log(`upgrade -> ${status}: ${why}`);
  socket.end(
    `HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
  );
}

function follow(
  socket: WebSocket,
  context: {
    keep: Keep;
    sessions: Sessions;
    token: string;
    scopes: Set<string>;
  },
  log: Log,
): void {
  const { keep, sessions, token, scopes } = context;
  const announce = async ({ scope, cursor }: Arrival): Promise<void> => {
    if (!scopes.has(scope)) return;
    const session = sessions.check(token);
    if (
      session === null ||
      !(await keep.scopesFor(session.persona)).includes(scope)
    ) {
      socket.close(
        POLICY_VIOLATION,
        "session ended or scope no longer readable",
      );
      return;
    }
    socket.send(JSON.stringify({ scope, cursor }), (error) => {
      // ws reports success as null or undefined.
      if (error instanceof Error)
        log(`subscribe: send failed: ${error.message}`);
    });
  };
  const stop = keep.onArrival((arrival) => {
    announce(arrival).catch((error: unknown) => {
      log(`subscribe: announcing failed: ${String(error)}`);
      socket.close(INTERNAL_ERROR, "the Keep could not check this session");
    });
  });
  socket.on("close", stop);
  socket.on("error", (error) => {
    log(`subscribe: socket error: ${error.message}`);
    stop();
  });
}

export function attachSubscriptions(
  server: Server,
  context: { keep: Keep; sessions: Sessions; gate: RequestGate },
  log: Log,
): void {
  const sockets = new WebSocketServer({ noServer: true });
  server.on(
    "upgrade",
    (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      const url = new URL(request.url ?? "/", "http://keep.invalid");
      if (url.pathname !== SUBSCRIBE_PATH) {
        refuse(socket, REFUSE.notFound, url.pathname, log);
        return;
      }
      const token = url.searchParams.get("token") ?? "";
      const session = context.sessions.check(token);
      if (session === null) {
        refuse(socket, REFUSE.unauthorized, "no valid session", log);
        return;
      }
      const scopes = url.searchParams.getAll("scope");
      context.keep.scopesFor(session.persona).then(
        (readable) => {
          if (
            scopes.length === 0 ||
            scopes.some((scope) => !readable.includes(scope))
          ) {
            refuse(socket, REFUSE.forbidden, `scopes ${scopes.join(" ")}`, log);
            return;
          }
          const leave = context.gate.subscriptions.enter(token);
          if (leave === null) {
            refuse(socket, REFUSE.tooMany, "subscriptions are full", log);
            return;
          }
          socket.once("close", leave);
          sockets.handleUpgrade(request, socket, head, (ws) =>
            follow(ws, { ...context, token, scopes: new Set(scopes) }, log),
          );
        },
        (error: unknown) => refuse(socket, REFUSE.internal, String(error), log),
      );
    },
  );
}
