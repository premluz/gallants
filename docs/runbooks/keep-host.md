---
id: DOC-018
type: reference
status: active
owner: prez
date: 2026-12-13
summary: What the host of a Keep does about encryption at rest and backups: the encrypted disk, the payload key and its copy, replacing the key, the off-site bucket, and restoring.
tags: [area/hosting, area/security, area/privacy, phase/r1]
related: [ADR-031, ADR-035, TASK-073, TASK-076, REQ-042, REQ-055, REQ-056, REQ-057, TEST-010, FACT-076]
---

# Hosting a Keep: encryption at rest and backups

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

## 5. The off-site bucket

A backup that stays on the host is lost with the host. Give `up.sh` a bucket at another
company than the host's, any that speaks S3 (FACT-076):

    BACKUP_S3_BUCKET=<bucket> BACKUP_S3_ENDPOINT=<https address> \
    BACKUP_S3_REGION=<region> BACKUP_S3_ACCESS_KEY_ID=<id> \
    BACKUP_S3_SECRET_ACCESS_KEY=<secret> <the other up.sh variables> infra/keep/up.sh

- Make the bucket yourself, and keys that may read, write and delete in that bucket
  only. The settings are kept in `infra/keep/offsite.env`, readable by you alone.
- Each backup is copied there before its time is recorded; a copy that fails fails
  the backup, and the Keep console then shows an old time. Backups older than
  `BACKUP_KEEP_DAYS` are removed in the bucket as on the host.
- The bucket holds only files encrypted to the `age` key. Its keys cannot read them.
- What it holds: `docker compose --profile backup run --rm --entrypoint keep-offsite
  backup list`.
- To restore on a new host, give `restore.sh` the same five settings. It fetches a
  backup the host does not hold. The `age` secret and the payload key still come from
  you (sections 2 and 4).
- Without a bucket `up.sh` says so each time it runs, and so does every backup.

The drill `test:offsite` does this against a stand-in bucket: copy, removal of a
backup 40 days old, and a restore from the bucket alone.
