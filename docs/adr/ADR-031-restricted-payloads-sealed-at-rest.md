---
id: ADR-031
type: adr
status: accepted
owner: architect
date: 2026-12-13
summary: The Keep seals each restricted payload with AES-256-GCM under a key kept in a file outside the database; volumes sit on an encrypted disk.
tags: [area/security, area/privacy, area/hosting, phase/r1]
related: [ADR-009, ADR-016, ADR-018, ADR-019, REQ-042, REQ-043, TASK-073, TEST-010, DOC-017, FACT-070, ADR-035, DOC-018, FACT-073]
---

# ADR-031: Restricted payloads are sealed at rest on the Keep

## Status

Accepted on 2026-12-13 by the owner, "adrs accepted, go with recommendation"
(FACT-072), which also settles the open points below as proposed. Drafted the same
day by Fable 5.2 (FACT-070).

ADR-035 (proposed) amends decision 3 and corrects the last paragraph of the context:
two lookups do read a key inside a restricted payload.

## Context

REQ-042 asks that payloads with `role` or `participants` visibility are encrypted on
the Keep with a key held outside the database (RISK-01 of DOC-017). Today a Keep stores
each event as one JSON text, header and payload together, in `keep_events.body`, in
SQLite and PostgreSQL alike. Whoever copies the database reads every Report, Call,
Summons and sanction. Only backups are encrypted, with `age`.

The Keep must read these payloads while it runs: its rules reduce a scope's log on each
request. So this is protection for the database file, its dumps and its disk, not
against the running Keep or its operator. That is REQ-043 in r2.

The SQL that looks inside a payload (`circlesOf`, `circlesNaming`, `names`) reads role
grants and memberships, which have `circle` visibility and stay in plain text.

## Decision

1. **What is sealed.** The payload of every event whose visibility names a role,
   `participants` or `attendees`. Headers stay in plain text: they hold types, ids,
   keys, clocks and hashes, and no personal data (ADR-009).
2. **How.** AES-256-GCM from Node's own `node:crypto`, the primitive ADR-018 and
   ADR-019 already use through WebCrypto. One random 96-bit nonce per event. The
   event's id is the associated data, so a sealed payload cannot be moved to another
   event. No new dependency and no primitive of our own.
3. **The stored form.** The body keeps its header and replaces `payload` with
   `sealed: { key, nonce, text }`, where `key` names the key by the first 8 bytes of
   its SHA-256. The storage layer seals on write and opens on read; rules, pulls and
   the audit see events as today.
4. **The key's home.** 32 random bytes in a file that the stack mounts into the Keep
   as a Compose secret (`KEEP_PAYLOAD_KEY_FILE`). It is not in the database, not in
   `.env`, and not in the database backup. `env.sh` creates it once with mode 600. A
   Keep that finds sealed rows and no matching key stops at start with a clear line.
5. **Rotation.** The file may hold several keys; the first seals, all open. A command
   re-seals every row under the first key, after which the old key is removed.
6. **Backups and restore.** A dump holds sealed payloads. The key is copied apart from
   the backups, by the owner, like the `age` secret. The restore drill supplies it
   from outside (TEST-010).
7. **Erasure is unchanged.** A redaction rewrites the body without its sealed payload,
   as it removes a plain one today (ADR-009).
8. **The disk.** The stack's volumes sit on an encrypted filesystem, by the host's
   disk encryption or the provider's. The runbook says how, and the Keep's status
   shows what the host stated.
9. **Left in plain text, on purpose:** `circle`, `order`, `members` and `public`
   payloads; images, which only posts cite; recovery bundles, sealed on the device
   already; push registrations.

## Options considered

- **A key per event, destroyed to erase.** Rejected in ADR-009 for its key management.
- **`pgcrypto` in PostgreSQL.** The key would travel inside SQL statements and reach
  the server's logs, and SQLite would need a second scheme.
- **Disk encryption alone.** It does not meet "additionally encrypted", and a dump or
  a copied database file is plain.
- **libsodium or `age` per payload.** A new dependency, or one process per payload,
  for nothing the platform's AES-GCM lacks here.

## Consequences

- Reading a scope opens every sealed payload in it. The cost is to be measured with
  the load script before this is accepted as built.
- Losing the key loses every restricted payload on that Keep. Devices still hold what
  they pulled and can refill a restored Keep (REQ-058).
- A thief of the running host has the key and the database. This closes copies,
  dumps, backups of the database and discarded disks.

## Open points, settled as proposed (FACT-072)

- Where the key file lives on the real host: beside the stack, or in the provider's
  secret store.
- Whether `circle` payloads (profiles, posts) should be sealed too. REQ-042 does not
  ask for it.

## Validation

A dump of the database shows no restricted payload in plain text, on SQLite and
PostgreSQL. A sealed payload moved to another row fails to open. TEST-010's restore
drill passes with the key supplied from outside, and fails loudly without it.
