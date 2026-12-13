// `GET /push/key`, `PUT /push` and `DELETE /push` (ADR-029, decision 5): a device learns
// the subscription keys, then registers or removes push for the persona whose session
// it holds; and `POST /push`, the event push.

import type { IncomingMessage } from "node:http";
import type { Hex } from "@gallants/protocol";
import { HttpError, readJson, STATUS } from "../http-util.ts";
import type { Keep } from "../keep.ts";
import {
  BadRegistration,
  DEVICE_ID,
  DEVICE_LIMITS,
  parseRegistration,
} from "./devices.ts";
import { checkPushHost } from "./pushHosts.ts";
import type { Sender } from "./senders.ts";
import type { WakeDesk } from "./wakeDesk.ts";

const REGISTER = "PUT /push";
const REMOVE = "DELETE /push";
const KEY = "GET /push/key";
export const DEVICE_ROUTES: ReadonlySet<string> = new Set([
  REGISTER,
  REMOVE,
  KEY,
]);

/** What the device routes need of the server. */
export type DeviceContext = {
  keep: Keep;
  senders: readonly Sender[];
  pushHosts: readonly string[];
};

/** Each configured platform's subscription key; a device subscribes to what is on. */
function keys(senders: readonly Sender[]) {
  return Object.fromEntries(senders.map((s) => [s.platform, s.publicKey]));
}

async function register(
  desk: WakeDesk,
  request: IncomingMessage,
  persona: Hex,
  hosts: readonly string[],
) {
  try {
    const registration = parseRegistration(await readJson(request));
    if (registration.platform === "web") {
      checkPushHost(registration.endpoint, hosts);
    }
    await desk.register(persona, registration);
    return { registered: registration.device, types: registration.types };
  } catch (error) {
    if (error instanceof BadRegistration) {
      throw new HttpError(STATUS.badRequest, error.message);
    }
    throw error;
  }
}

async function remove(desk: WakeDesk, url: URL, persona: Hex) {
  const device = url.searchParams.get("device");
  const fits = device !== null && device.length <= DEVICE_LIMITS.idChars;
  if (!fits || !DEVICE_ID.test(device)) {
    throw new HttpError(STATUS.badRequest, "device is missing or malformed");
  }
  await desk.unregister(device, persona);
  return { removed: device };
}

export function deviceRoute(
  context: DeviceContext,
  request: IncomingMessage,
  where: string,
  url: URL,
  persona: Hex,
): Promise<unknown> {
  const desk = context.keep.wakes;
  if (where === KEY) return Promise.resolve(keys(context.senders));
  if (where === REGISTER) {
    return register(desk, request, persona, context.pushHosts);
  }
  return remove(desk, url, persona);
}

export const EVENT_ROUTE = "POST /push";

/** Files the pushed events and counts the refused for the Keep's status. */
export async function eventPush(
  keep: Keep,
  request: IncomingMessage,
  refusals: { count: number },
): Promise<unknown> {
  const body = await readJson(request);
  if (!Array.isArray(body)) {
    throw new HttpError(STATUS.badRequest, "push takes a list");
  }
  const outcomes = await keep.push(body);
  refusals.count += outcomes.filter((o) => o.status === "rejected").length;
  return outcomes;
}
