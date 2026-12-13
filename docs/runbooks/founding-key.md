---
id: DOC-019
type: reference
status: active
owner: prez
date: 2026-12-13
summary: What the holder of the Order's founding key does with it: making the key, granting and revoking roles in the Order from a machine with no network, and sending the signed files to a Keep.
tags: [area/security, area/roles, area/admin, area/hosting, phase/r1]
related: [ADR-032, ADR-022, TASK-081, TASK-074, TASK-085, REQ-119, DOC-018, Q-033]
---

# The founding key: making it and granting roles in the Order

For the owner of an Order. The founding key is the only key that may grant a role in
the Order's scope, a Seneschal's included (REQ-119). Whoever holds it holds the Order,
and it cannot be replaced (ADR-032). So it lives on a machine with no network, signs
files there, and another machine sends them. The tool is
`pnpm --filter @gallants/keep run order <command>`, written `order` below.

## 1. Make the key, once

On the machine with no network, with this repository and its dependencies installed:

    order new-key --key-file <path>

- The file is readable by you alone and is never replaced by a second run. The command
  prints only the public half.
- The public half is the Order: give it to a release build as `VITE_ORDER_ROOT_KEY` and
  to `up.sh` as `KEEP_ROOT`.
- Copy the file to two places that are offline. Lost or leaked, the Order as founded is
  over; nothing here can undo either.

## 2. Grant a role

Ask the member for their persona code: 64 characters, shown on the Keep tab to anyone
who is not a Seneschal yet, and on a Circle's page. Then, without a network:

    order grant --key-file <path> --grantee <persona code> --role seneschal --out <file>

- The file holds the signed grant and no secret. Carry it to a machine with a network
  and keep a copy: a revocation needs it.
- `--role` takes any role; in the Order's scope `seneschal`, `herald` and `steward`
  mean something (Q-033), and `warden` works the Order's queue: Reports for places no
  Chapter covers (ADR-022, decision 9). A pilot with one Chapter needs one such Warden,
  or those Reports are read by nobody.

## 3. Send a file

On any machine with a network; it needs no key:

    order send --keep <the Keep's https address> --event <file>

- The sender first asks the Keep which Order it serves and stops if it is another.
- `accepted` means the Keep holds it; `duplicate` means it already did. The member's
  device reads the grant at its next sync, and the Keep tab then opens for a Seneschal.

## 4. Revoke a role

What the member did with the role up to a clock value stays; what they sign above it
stops standing. Read the value to use from the Keep, with a network:

    order clock --keep <the Keep's https address>

Then, without a network, with the grant's file:

    order revoke --key-file <path> --grant <grant file> --lamport <value> --out <file>

Send the file as in section 3. A lower value also undoes what the member did above it,
such as recognizing a Circle: choose one only to undo.

## 5. What is tested

`apps/keep/src/founding/founding.test.ts` runs these steps against a Keep: a grant
opens the Keep console for its grantee and the revocation closes it; a grant signed by
another key is refused by the sender and by the Keep; an altered file is refused.
