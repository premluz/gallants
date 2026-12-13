// What the `order` command line does, one function per subcommand; each returns the
// lines to print. `new-key`, `grant` and `revoke` need the founding key and no network;
// `send` and `clock` need a network and no key (ADR-032, decision 5).
import { randomBytes } from "node:crypto";
import { type Hex, isHex256, isRole, type Role } from "@gallants/protocol";
import { orderClock, sendEvent } from "./courier.ts";
import { readEventFile, writeEventFile } from "./eventFile.ts";
import { createKeyFile, readKeyFile } from "./keyFile.ts";
import { grantEvent, revocationEvent } from "./orderRole.ts";

export type Options = { readonly [name: string]: string | undefined };
type Command = (options: Options) => Promise<string>;

// Entity ids and payload salts are 128 random bits (SPEC-003).
const ID_BYTES = 16;
// A grant needs only to come before what its holder does with it.
const FIRST_LAMPORT = "1";

const randomId = (): Hex => randomBytes(ID_BYTES).toString("hex");

function need(options: Options, name: string): string {
  const value = options[name];
  if (value === undefined || value === "") {
    throw new Error(`--${name} is required`);
  }
  return value;
}

function clockValue(text: string): number {
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(`--lamport must be a whole number above 0, not ${text}`);
  }
  return value;
}

function roleNamed(text: string): Role {
  if (!isRole(text)) throw new Error(`${text} is not a role`);
  return text;
}

async function newKey(options: Options): Promise<string> {
  const path = need(options, "key-file");
  const publicKey = await createKeyFile(path);
  return `the founding key is in ${path}\nits public half: ${publicKey}`;
}

async function grant(options: Options): Promise<string> {
  const key = await readKeyFile(need(options, "key-file"));
  const grantee = need(options, "grantee");
  if (!isHex256(grantee)) throw new Error("--grantee must be a persona's key");
  const role = roleNamed(need(options, "role"));
  const lamport = clockValue(options.lamport ?? FIRST_LAMPORT);
  const event = grantEvent(
    key,
    { grantee, role, lamport },
    { now: Date.now(), entity: randomId(), salt: randomId() },
  );
  const out = need(options, "out");
  await writeEventFile(out, event);
  return `${role} grant ${event.id} is in ${out}: keep it, a revocation needs it`;
}

async function revoke(options: Options): Promise<string> {
  const key = await readKeyFile(need(options, "key-file"));
  const granted = await readEventFile(need(options, "grant"));
  const lamport = clockValue(need(options, "lamport"));
  const event = revocationEvent(key, granted, lamport, {
    now: Date.now(),
    salt: randomId(),
  });
  const out = need(options, "out");
  await writeEventFile(out, event);
  return `revocation ${event.id} of grant ${granted.id} is in ${out}`;
}

async function send(options: Options): Promise<string> {
  const event = await readEventFile(need(options, "event"));
  const status = await sendEvent(need(options, "keep"), event);
  return `${event.header.type} ${event.id}: ${status}`;
}

async function clock(options: Options): Promise<string> {
  const highest = await orderClock(need(options, "keep"));
  return `the Order's clock is at ${highest}: revoke with --lamport ${highest + 1}`;
}

export const COMMANDS: { readonly [name: string]: Command } = {
  "new-key": newKey,
  grant,
  revoke,
  send,
  clock,
};
