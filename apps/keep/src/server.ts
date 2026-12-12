import { createServer, type IncomingMessage, type Server } from "node:http";
import { ADMIN_ROUTES, type AdminContext, adminRoute } from "./auditRoutes.ts";
import {
  BUNDLE_ROUTES,
  type BundleContext,
  bundleRoute,
  LookupLimit,
} from "./bundleRoutes.ts";
import {
  HttpError,
  readJson,
  STATUS,
  send,
  sendPreflight,
  stringField,
} from "./http-util.ts";
import { DEFAULT_INTAKE, Intake, type IntakeConfig } from "./intake/intake.ts";
import {
  INTAKE_ROUTES,
  type IntakeContext,
  intakeRoute,
} from "./intakeRoutes.ts";
import type { Keep } from "./keep.ts";
import { MEDIA_ROUTES, mediaRoute } from "./mediaRoutes.ts";
import { heraldOn } from "./push/herald.ts";
import {
  DEVICE_ROUTES,
  deviceRoute,
  EVENT_ROUTE,
  eventPush,
} from "./push/pushRoutes.ts";
import type { Sender } from "./push/senders.ts";
import { QUEST_ROUTE, questRoute } from "./questRoutes.ts";
import { type Session, Sessions } from "./sessions.ts";
import { attachSubscriptions } from "./subscribe.ts";

const CURSOR = /^\d+$/;
const BEARER = /^Bearer ([0-9a-f]+)$/;

type Context = {
  keep: Keep;
  sessions: Sessions;
  now: () => number;
} & AdminContext &
  BundleContext &
  IntakeContext;

function sessionOf(context: Context, request: IncomingMessage): Session {
  const match = BEARER.exec(request.headers.authorization ?? "");
  const session =
    match?.[1] === undefined ? null : context.sessions.check(match[1]);
  if (session === null) {
    throw new HttpError(
      STATUS.unauthorized,
      "say hello first: no valid session",
    );
  }
  return session;
}

async function hello(
  context: Context,
  request: IncomingMessage,
): Promise<unknown> {
  const body = await readJson(request);
  const opened = context.sessions.open({
    persona: stringField(body, "persona"),
    challenge: stringField(body, "challenge"),
    signature: stringField(body, "signature"),
  });
  if (opened === null) {
    throw new HttpError(
      STATUS.unauthorized,
      "hello proof or challenge is not valid",
    );
  }
  // A snapshot for the client; every pull checks entitlement again (PROG-019).
  return {
    token: opened.token,
    scopes: await context.keep.scopesFor(opened.session.persona),
  };
}

async function pull(
  context: Context,
  request: IncomingMessage,
  url: URL,
): Promise<unknown> {
  const session = sessionOf(context, request);
  const scope = url.searchParams.get("scope");
  const cursor = url.searchParams.get("cursor");
  if (scope === null)
    throw new HttpError(STATUS.badRequest, "pull needs a scope");
  if (cursor !== null && !CURSOR.test(cursor)) {
    throw new HttpError(STATUS.badRequest, `cursor ${cursor} is malformed`);
  }
  if (!(await context.keep.scopesFor(session.persona)).includes(scope)) {
    throw new HttpError(
      STATUS.forbidden,
      `scope ${scope} is not readable by this persona`,
    );
  }
  return context.keep.pull(scope, cursor, session.persona);
}

async function route(
  context: Context,
  request: IncomingMessage,
): Promise<unknown> {
  const url = new URL(request.url ?? "/", "http://keep.invalid");
  const where = `${request.method} ${url.pathname}`;
  if (where === "GET /hello")
    return { challenge: context.sessions.challenge() };
  if (where === "POST /hello") return hello(context, request);
  if (where === "GET /pull") return pull(context, request, url);
  if (MEDIA_ROUTES.has(where)) {
    const { persona } = sessionOf(context, request);
    const { keep, now } = context;
    return mediaRoute(keep, request, where, url, persona, now());
  }
  if (where === QUEST_ROUTE) {
    return questRoute(context.keep, url, sessionOf(context, request).persona);
  }
  if (ADMIN_ROUTES.has(where)) {
    const { persona } = sessionOf(context, request);
    return adminRoute(context, where, url, persona);
  }
  if (BUNDLE_ROUTES.has(where))
    return bundleRoute(context, request, where, url);
  if (INTAKE_ROUTES.has(where)) {
    if (request.method === "POST") sessionOf(context, request);
    return intakeRoute(context, request, where, url);
  }
  if (DEVICE_ROUTES.has(where)) {
    const { persona } = sessionOf(context, request);
    return deviceRoute(context.keep.wakes, request, where, url, persona);
  }
  if (where === EVENT_ROUTE) {
    sessionOf(context, request);
    return eventPush(context.keep, request, context.refusals);
  }
  throw new HttpError(STATUS.notFound, `no route ${where}`);
}

export interface KeepServerOptions {
  log: (line: string) => void;
  now: () => number;
  /** True only behind a proxy that sets X-Forwarded-For (the Compose stack). */
  trustProxy?: boolean;
  /** Admission gates for Reports from non-members; defaults to DEFAULT_INTAKE. */
  intake?: IntakeConfig;
  /** The software version the Keep's status shows (ADR-028, decision 13). */
  version?: string;
  /** The push channels the host configured (ADR-029, decision 8); none by default. */
  senders?: readonly Sender[];
}

/**
 * The SPEC-005 endpoints: hello, push and pull over HTTP, subscribe over WebSocket;
 * and the recovery bundles of ADR-018, which need no session.
 */
export function createKeepServer(
  keep: Keep,
  options: KeepServerOptions,
): Server {
  const context: Context = {
    keep,
    sessions: new Sessions(options.now),
    now: options.now,
    refusals: { count: 0 },
    version: options.version ?? null,
    senders: (options.senders ?? []).map((sender) => sender.platform),
    bundles: keep.bundles,
    lookups: new LookupLimit(options.now),
    trustProxy: options.trustProxy ?? false,
    intake: new Intake(keep, options.now, options.intake ?? DEFAULT_INTAKE),
  };
  const server = createServer((request, response) => {
    if (request.method === "OPTIONS") {
      sendPreflight(response);
      return;
    }
    route(context, request).then(
      (body) => send(response, STATUS.ok, body),
      (error: unknown) => {
        const status =
          error instanceof HttpError ? error.status : STATUS.internal;
        const message = error instanceof Error ? error.message : String(error);
        options.log(
          `${request.method} ${request.url} -> ${status}: ${message}`,
        );
        send(response, status, { error: message });
      },
    );
  });
  attachSubscriptions(server, context, options.log);
  const { senders = [], now, log } = options;
  if (senders.length > 0) server.on("close", heraldOn(keep, senders, now, log));
  return server;
}
