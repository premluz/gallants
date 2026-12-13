import { createServer, type IncomingMessage, type Server } from "node:http";
import { ADMIN_ROUTES, type AdminContext, adminRoute } from "./auditRoutes.ts";
import {
  BUNDLE_ROUTES,
  type BundleContext,
  bundleRoute,
  lookupLimit,
} from "./bundleRoutes.ts";
import {
  callerOf,
  failureLine,
  HttpError,
  STATUS,
  send,
  sendPreflight,
} from "./http-util.ts";
import { DEFAULT_INTAKE, Intake } from "./intake/intake.ts";
import {
  INTAKE_ROUTES,
  type IntakeContext,
  intakeRoute,
} from "./intakeRoutes.ts";
import type { Keep } from "./keep.ts";
import { MEDIA_ROUTES, mediaRoute } from "./mediaRoutes.ts";
import { heraldOn } from "./push/herald.ts";
import { DEFAULT_PUSH_HOSTS } from "./push/pushHosts.ts";
import {
  DEVICE_ROUTES,
  deviceRoute,
  EVENT_ROUTE,
  eventPush,
} from "./push/pushRoutes.ts";
import { DEFAULT_REQUEST_LIMITS, RequestGate } from "./requestLimits.ts";
import type { KeepServerOptions } from "./serverOptions.ts";

export type { KeepServerOptions };

import { QUEST_ROUTE, questRoute } from "./questRoutes.ts";
import { type Session, Sessions } from "./sessions.ts";
import { attachSubscriptions } from "./subscribe.ts";
import { hello, pull } from "./syncRoutes.ts";

const BEARER = /^Bearer ([0-9a-f]+)$/;
const ORDER_ROUTE = "GET /order";

type Context = {
  keep: Keep;
  sessions: Sessions;
  now: () => number;
  gate: RequestGate;
  pushHosts: readonly string[];
} & AdminContext &
  BundleContext &
  IntakeContext;

function sessionOf(context: Context, request: IncomingMessage): Session {
  const match = BEARER.exec(request.headers.authorization ?? "");
  const token = match?.[1];
  const session = token === undefined ? null : context.sessions.check(token);
  if (token === undefined || session === null) {
    throw new HttpError(
      STATUS.unauthorized,
      "say hello first: no valid session",
    );
  }
  context.gate.session(token);
  return session;
}

async function route(
  context: Context,
  request: IncomingMessage,
): Promise<unknown> {
  const url = new URL(request.url ?? "/", "http://keep.invalid");
  const where = `${request.method} ${url.pathname}`;
  if (where === "GET /hello") {
    context.gate.hello(callerOf(request, context.trustProxy));
    return { challenge: context.sessions.challenge() };
  }
  if (where === "POST /hello") return hello(context, request);
  // Public: a device checks the Order before it signs in (ADR-032, decision 4).
  if (where === ORDER_ROUTE) return { root: context.keep.root };
  if (where === "GET /pull") {
    return pull(context.keep, url, sessionOf(context, request).persona);
  }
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
    return deviceRoute(context, request, where, url, persona);
  }
  if (where === EVENT_ROUTE) {
    sessionOf(context, request);
    return eventPush(context.keep, request, context.refusals);
  }
  throw new HttpError(STATUS.notFound, `no route ${where}`);
}

/** Counts the request against its address before anything else is done for it. */
async function admitted(
  context: Context,
  request: IncomingMessage,
): Promise<unknown> {
  context.gate.request(callerOf(request, context.trustProxy));
  return route(context, request);
}

/**
 * The SPEC-005 endpoints: hello, push and pull over HTTP, subscribe over WebSocket;
 * and the recovery bundles of ADR-018, which need no session.
 */
export function createKeepServer(
  keep: Keep,
  options: KeepServerOptions,
): Server {
  const limits = options.limits ?? DEFAULT_REQUEST_LIMITS;
  const context: Context = {
    keep,
    sessions: new Sessions(options.now, limits.challenges),
    gate: new RequestGate(options.now, limits),
    now: options.now,
    refusals: { count: 0 },
    version: options.version ?? null,
    senders: options.senders ?? [],
    pushHosts: options.pushHosts ?? DEFAULT_PUSH_HOSTS,
    bundles: keep.bundles,
    lookups: lookupLimit(options.now),
    trustProxy: options.trustProxy ?? false,
    intake: new Intake(keep, options.now, options.intake ?? DEFAULT_INTAKE),
  };
  const server = createServer((request, response) => {
    if (request.method === "OPTIONS") {
      sendPreflight(response);
      return;
    }
    admitted(context, request).then(
      (body) => send(response, STATUS.ok, body),
      (error: unknown) => {
        const status =
          error instanceof HttpError ? error.status : STATUS.internal;
        const message = error instanceof Error ? error.message : String(error);
        options.log(failureLine(request, status, message));
        send(response, status, { error: message });
      },
    );
  });
  attachSubscriptions(server, context, options.log);
  const { senders = [] } = options;
  if (senders.length > 0)
    server.on("close", heraldOn(keep, { ...options, senders }));
  return server;
}
