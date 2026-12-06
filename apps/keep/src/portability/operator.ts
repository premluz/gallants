import { mkdirSync, writeFileSync } from "node:fs";
import { docker, REPO_ROOT } from "../docker.ts";

const OPERATOR = `${REPO_ROOT}.exp005/operator`;
const BACKUP_IMAGE = "gallants-backup:stack";

/** The operator's age key pair; the secret stays here, off both hosts. */
export function operatorKeys(): { identityFile: string; recipient: string } {
  docker(["build", "-q", "-t", BACKUP_IMAGE, `${REPO_ROOT}infra/backup`]);
  const identity = docker([
    "run",
    "--rm",
    "--entrypoint",
    "age-keygen",
    BACKUP_IMAGE,
  ]);
  const recipient = /# public key: (\S+)/.exec(identity)?.[1];
  if (recipient === undefined)
    throw new Error("age-keygen printed no public key");
  mkdirSync(OPERATOR, { recursive: true });
  const identityFile = `${OPERATOR}/identity.txt`;
  writeFileSync(identityFile, identity, { mode: 0o600 });
  return { identityFile, recipient };
}
