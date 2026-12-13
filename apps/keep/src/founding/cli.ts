// The founding key's command line (ADR-032, decision 5): `pnpm --filter
// @gallants/keep run order <command>`. The steps are in the host's runbook (DOC-018).
import { parseArgs } from "node:util";
import { COMMANDS } from "./commands.ts";

const USAGE = `order <command>
  new-key --key-file <path>
  grant   --key-file <path> --grantee <key> --role <role> [--lamport <n>] --out <file>
  revoke  --key-file <path> --grant <file> --lamport <n> --out <file>
  send    --keep <url> --event <file>
  clock   --keep <url>`;

const text = { type: "string" } as const;
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    "key-file": text,
    grantee: text,
    role: text,
    lamport: text,
    out: text,
    grant: text,
    keep: text,
    event: text,
  },
});
const [name] = positionals;
const command = name === undefined ? undefined : COMMANDS[name];
if (command === undefined || positionals.length !== 1) throw new Error(USAGE);
console.log(await command(values));
