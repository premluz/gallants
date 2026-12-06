import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { type WebSocket, WebSocketServer } from "ws";
import type { Arrival, Keep } from "./keep.ts";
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
} as const;
/** RFC 6455 close code for "policy violation". */
const POLICY_VIOLATION = 1008;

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
  const announce = ({ scope, cursor }: Arrival): void => {
    if (!scopes.has(scope)) return;
    const session = sessions.check(token);
    if (session === null || !keep.scopesFor(session.persona).includes(scope)) {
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
  const stop = keep.onArrival(announce);
  socket.on("close", stop);
  socket.on("error", (error) => {
    log(`subscribe: socket error: ${error.message}`);
    stop();
  });
}

export function attachSubscriptions(
  server: Server,
  context: { keep: Keep; sessions: Sessions },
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
      const readable = context.keep.scopesFor(session.persona);
      if (
        scopes.length === 0 ||
        scopes.some((scope) => !readable.includes(scope))
      ) {
        refuse(socket, REFUSE.forbidden, `scopes ${scopes.join(" ")}`, log);
        return;
      }
      sockets.handleUpgrade(request, socket, head, (ws) =>
        follow(ws, { ...context, token, scopes: new Set(scopes) }, log),
      );
    },
  );
}
