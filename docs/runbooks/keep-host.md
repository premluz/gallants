---
id: DOC-018
type: reference
status: active
owner: prez
date: 2026-12-13
summary: What the host of a Keep does about encryption at rest: the encrypted disk, the payload key and its copy, replacing the key, and restoring with it.
tags: [area/hosting, area/security, area/privacy, phase/r1]
related: [ADR-031, ADR-035, TASK-073, REQ-042, REQ-055, REQ-057, TEST-010]
---

# Hosting a Keep: encryption at rest

For whoever runs `infra/keep/up.sh` on a real host. Offline does not apply: these are
steps on the host itself.

## 1. The disk

Put Docker's data on an encrypted filesystem before the first `up.sh`: the provider's
volume encryption, or LUKS on the host. The stack does not check this and cannot. Write
down which one was used, and where its key is kept.

## 2. The payload key

`up.sh` makes `infra/keep/payload.key` once, readable by its owner only. The Keep seals
every restricted payload (Reports, Calls, Summonses, sanctions) under it (ADR-031).

- Copy the file off the host on the day it is made, to where the `age` secret is kept,
  and not to where the backups go. No backup holds it.
- Without it a restored Keep does not start, and the restricted payloads in its backups
  cannot be read by anyone. Devices still hold what they pulled.
- Never put it in `.env`, a ticket, a chat or this repository.

## 3. Replacing the key

1. Make a new key: `openssl rand -hex 32`. Put it on the first line of `payload.key`
   and keep the old key on the second line.
2. Stop the Keep: `docker compose stop keep`.
3. Re-seal: `docker compose run --rm keep node apps/keep/src/reseal.ts`. It prints how
   many payloads it moved.
4. Remove the second line and start the Keep: `docker compose up -d --wait keep`. It
   does not start over a payload it cannot open. Copy the new file off the host.
   Backups taken before this day still need the old key: keep it, off the host, until
   they have expired.

The restore drill does these steps on its restored host (`exp005`).

## 4. Restoring

`restore.sh` takes the key from outside, as it takes the `age` secret:

    AGE_IDENTITY=<age secret file> PAYLOAD_KEY=<payload key file> \
    <the up.sh variables> infra/keep/restore.sh <stamp>

It refuses to run without the key, or when the host already holds a different one.
