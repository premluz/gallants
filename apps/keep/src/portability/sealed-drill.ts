import { randomBytes } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { EVENT } from "@gallants/protocol";
import {
  DARA,
  entityId,
  makeEvent,
  reportFields,
} from "@gallants/protocol/testing";
import { REPO_ROOT } from "../docker.ts";
import type { StackHost } from "./stack-host.ts";

/**
 * The part of EXP-005 that is TEST-010's "restricted payloads are unreadable in the
 * raw backup" (ADR-031): one Report only its reporter and the Wardens may read, a
 * check that a copy of the database does not show it, and the payload key kept by the
 * operator, off both hosts, for the restore.
 */
const OPERATOR = `${REPO_ROOT}.exp005/operator`;
const WORDS = "An invented need only a Warden may read";
const KEY_MODE = 0o600;
const KEY_BYTES = 32;
const RESEAL = "apps/keep/src/reseal.ts";

export const sealedNeed = makeEvent({
  type: EVENT.reportSubmitted,
  by: DARA,
  entity: entityId("exp005-sealed-need"),
  lamport: 1,
  visibility: "role:warden+participants",
  fields: reportFields(WORDS),
});

/** Throws unless the host's database holds the Report and not its words. */
export function checkSealed(host: StackHost): void {
  const dump = host.dump();
  if (!dump.includes(sealedNeed.id)) {
    throw new Error(
      `${host.name}: the dump does not hold the restricted Report`,
    );
  }
  if (dump.includes(WORDS)) {
    throw new Error(`${host.name}: the dump shows a restricted payload`);
  }
}

/** The operator's own copy of a host's payload key; returns where it is kept. */
export function keepPayloadKey(host: StackHost): string {
  mkdirSync(OPERATOR, { recursive: true });
  const kept = `${OPERATOR}/payload.key`;
  copyFileSync(host.payloadKeyFile, kept);
  // copyFileSync keeps the source's mode only on some platforms.
  chmodSync(kept, KEY_MODE);
  return kept;
}

/**
 * Replaces the host's payload key as the runbook says (DOC-018): the new key first,
 * re-seal with the Keep stopped, drop the old key, start. The Keep does not start over
 * a row it cannot open, so a row left under the old key fails here.
 */
export function replacePayloadKey(host: StackHost): string {
  const old = readFileSync(host.payloadKeyFile, "utf8").trim();
  const next = randomBytes(KEY_BYTES).toString("hex");
  writeFileSync(host.payloadKeyFile, `${next}\n${old}\n`, { mode: KEY_MODE });
  host.compose("stop", "keep");
  const said = host.compose("run", "--rm", "keep", "node", RESEAL).trim();
  if (!/^re-sealed [1-9]\d* payloads/m.test(said)) {
    throw new Error(`${host.name}: re-sealing said: ${said}`);
  }
  writeFileSync(host.payloadKeyFile, `${next}\n`, { mode: KEY_MODE });
  host.compose("up", "-d", "--wait", "keep");
  checkSealed(host);
  return said;
}
