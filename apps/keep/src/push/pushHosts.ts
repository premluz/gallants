// The push services a web push endpoint may belong to (RISK-06 of DOC-017). The Keep
// calls whatever endpoint a device registers, so an unlisted one could aim it at an
// address inside the host's network. The hosts are the vendors' own (FACT-068).
import { BadRegistration } from "./devices.ts";

const ANY_SUBDOMAIN = "*.";

/** Mozilla, Google (Chrome and others on FCM), Apple, and Microsoft (Edge). */
export const DEFAULT_PUSH_HOSTS: readonly string[] = [
  "updates.push.services.mozilla.com",
  "fcm.googleapis.com",
  "*.push.apple.com",
  "*.notify.windows.com",
];

/** A comma-separated list that replaces the default, for a host that needs another. */
export const PUSH_HOSTS_SETTING = "KEEP_PUSH_HOSTS";
const HOST =
  /^(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

export function pushHostsFrom(
  env: Readonly<Record<string, string | undefined>>,
): readonly string[] {
  const given = env[PUSH_HOSTS_SETTING];
  if (given === undefined || given.trim() === "") return DEFAULT_PUSH_HOSTS;
  const hosts = given.split(",").map((host) => host.trim().toLowerCase());
  const bad = hosts.find((host) => !HOST.test(host));
  if (bad !== undefined) {
    throw new Error(`${PUSH_HOSTS_SETTING} holds "${bad}", which is no host`);
  }
  return hosts;
}

function isListed(host: string, listed: string): boolean {
  if (!listed.startsWith(ANY_SUBDOMAIN)) return host === listed;
  return host.endsWith(listed.slice(ANY_SUBDOMAIN.length - 1));
}

/** Refuses a web push endpoint whose host is on no listed push service. */
export function checkPushHost(endpoint: string, hosts: readonly string[]) {
  const { hostname } = new URL(endpoint);
  if (hosts.some((listed) => isListed(hostname, listed))) return;
  throw new BadRegistration("endpoint is not on a listed push service");
}
