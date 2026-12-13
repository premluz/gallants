import {
  chmod,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EDDA } from "@gallants/protocol/testing";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { closeAll, httpFixture } from "../testing/http-fixture.ts";
import { ROOT } from "../testing/scenario.ts";
import { COMMANDS, type Options } from "./commands.ts";
import { readEventFile } from "./eventFile.ts";
import { readKeyFile } from "./keyFile.ts";

const OWNER_ONLY = 0o600;
const PERMISSION_BITS = 0o777;

let dir = "";
const at = (name: string) => join(dir, name);

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "founding-"));
});

afterEach(async () => {
  closeAll();
  await rm(dir, { recursive: true });
});

async function run(name: string, options: Options): Promise<string> {
  const command = COMMANDS[name];
  if (command === undefined) throw new Error(`no command ${name}`);
  return command(options);
}

/** The test Order's founding key as the file the owner would hold. */
async function rootKeyFile(): Promise<string> {
  await writeFile(at("root.key"), ROOT.secretKey, { mode: OWNER_ONLY });
  return at("root.key");
}

describe("the founding key's command line (ADR-032, decision 5)", () => {
  test("a new key is owner-only, never printed and never replaced", async () => {
    const printed = await run("new-key", { "key-file": at("order.key") });
    const { secretKey, publicKey } = await readKeyFile(at("order.key"));
    expect(printed).toContain(publicKey);
    expect(printed).not.toContain(secretKey);
    const { mode } = await stat(at("order.key"));
    expect(mode & PERMISSION_BITS).toBe(OWNER_ONLY);
    await expect(
      run("new-key", { "key-file": at("order.key") }),
    ).rejects.toThrow(/EEXIST/);
    expect((await readKeyFile(at("order.key"))).secretKey).toBe(secretKey);
  });

  test("a key file that others can read is refused", async () => {
    const keyFile = await rootKeyFile();
    await chmod(keyFile, 0o644);
    await expect(readKeyFile(keyFile)).rejects.toThrow(/owner-only/);
  });

  test("a grant sent as a file opens the Keep console; its revocation closes it", async () => {
    const { transport } = await httpFixture(EDDA, null);
    const keyFile = await rootKeyFile();
    const keep = transport.keep;
    await expect(transport.keepStatus()).rejects.toThrow(/403/);

    await run("grant", {
      "key-file": keyFile,
      grantee: EDDA.publicKey,
      role: "seneschal",
      out: at("grant.json"),
    });
    expect(await readFile(at("grant.json"), "utf8")).not.toContain(
      ROOT.secretKey,
    );
    const sent = await run("send", { keep, event: at("grant.json") });
    expect(sent).toMatch(/accepted$/);
    await expect(transport.keepStatus()).resolves.toBeDefined();
    const again = await run("send", { keep, event: at("grant.json") });
    expect(again).toMatch(/duplicate$/);

    const clock = await run("clock", { keep });
    const lamport = /--lamport (\d+)$/.exec(clock)?.[1];
    await run("revoke", {
      "key-file": keyFile,
      grant: at("grant.json"),
      lamport,
      out: at("revocation.json"),
    });
    await run("send", { keep, event: at("revocation.json") });
    await expect(transport.keepStatus()).rejects.toThrow(/403/);
  });

  test("a grant signed by another key is refused", async () => {
    const { keep, transport } = await httpFixture(EDDA, null);
    await run("new-key", { "key-file": at("other.key") });
    await run("grant", {
      "key-file": at("other.key"),
      grantee: EDDA.publicKey,
      role: "seneschal",
      out: at("forged.json"),
    });
    // The sender first asks the Keep which Order it serves.
    await expect(
      run("send", { keep: transport.keep, event: at("forged.json") }),
    ).rejects.toThrow(/another Order/);
    // A sender that skips the question meets the Keep's own check.
    const [outcome] = await keep.push([await readEventFile(at("forged.json"))]);
    expect(outcome).toMatchObject({ status: "rejected" });
    await expect(transport.keepStatus()).rejects.toThrow(/403/);
  });

  test("a revocation cannot be clocked at or below its grant, and an altered file is refused", async () => {
    const keyFile = await rootKeyFile();
    const grant = {
      "key-file": keyFile,
      grantee: EDDA.publicKey,
      role: "seneschal",
      lamport: "7",
      out: at("grant.json"),
    };
    await run("grant", grant);
    await expect(
      run("revoke", {
        "key-file": keyFile,
        grant: at("grant.json"),
        lamport: "7",
        out: at("revocation.json"),
      }),
    ).rejects.toThrow(/above 7/);
    const altered = (await readFile(at("grant.json"), "utf8")).replace(
      '"lamport":7',
      '"lamport":8',
    );
    await writeFile(at("altered.json"), altered);
    await expect(readEventFile(at("altered.json"))).rejects.toThrow(
      /no valid event/,
    );
  });
});
