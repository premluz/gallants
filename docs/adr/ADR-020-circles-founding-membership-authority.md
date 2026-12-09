---
id: ADR-020
type: adr
status: accepted
owner: architect
date: 2026-12-09
summary: A Circle is named by a one-use founding key a Seneschal recognizes; joining, invites, vouches and the visor are Circle events; the Keep serves events by visibility.
tags: [area/circles, area/roles, area/security, area/privacy, phase/r1]
related: [ADR-002, ADR-003, ADR-009, ADR-011, SPEC-003, SPEC-004, SPEC-012, SPEC-013, REQ-026, REQ-034, REQ-035, REQ-038, REQ-111, REQ-112, REQ-119, REQ-120, REQ-122, REQ-123, TASK-015, Q-018, Q-022, FACT-045, FACT-046]
---

# ADR-020: Circles: founding, membership and authority

## Status

Proposed on 2026-12-09 for TASK-015, answering Q-022, and accepted by the owner the
same day (FACT-046). Drafted by Opus 5.5 at the owner's instruction instead of the
architect (FACT-045). Adds to ADR-002 and ADR-003; supersedes nothing.

## Context

The protocol judges every scope against one founding key, the Order's (Q-018), and the
Keep lets a persona read any Circle where it holds a grant. TEST-019 and TEST-020 need
Circles with their own authority chains (REQ-026, REQ-111), joining by open door,
request or invite usable offline (REQ-112), the Accolade (REQ-038), sensitive roles only
for named personas (REQ-122) without linking personas (REQ-034), and reads filtered by
membership and role (REQ-120). Reducers may use only event content (ADR-011).

## Decision

1. **A Circle is named by its founding key.** The founder's device draws a fresh Ed25519
   key pair. The Circle's scope is `circle:<founding public key>`, so every party finds
   the root of its authority chain in the scope name, with no registry to ask. The Order
   scope keeps its root as today (Q-018).
2. **A Seneschal recognizes the Circle.** A `circle.recognized` event in the `order`
   scope, citing a grant that allows `manage_order`, names the founding key and the kind
   (`chapter` or `fellowship`). Devices and the Keep apply no event in a Circle scope
   until it is recognized and refuse it at the Keep; a device holds its own pending.
   A Gallant founding with a Seneschal's approval (REQ-111) sends the key to a Seneschal,
   who recognizes it; a Seneschal founding alone does both.
3. **The founding key is used once.** It signs the Charter and the founding Steward
   grants, then the device forgets it. A key that is root forever outranks every
   revocation, so keeping it would be a permanent risk. Stewards carry the Circle from
   then on, and a Steward may grant Steward (REQ-118 needs a Circle that runs without a
   Seneschal). A Circle whose Stewards are all gone needs a new Circle; stated, not solved.
4. **The Charter** is `charter.set` with a text map (`name`, `description`, `rules`,
   `join`: `open`, `request` or `invite`, `area`: cells separated by spaces), merged per
   field, last write wins, among authors allowed `manage_members` (SPEC-003).
5. **Membership is a state machine** on one entity per persona and Circle, the first 16
   bytes of SHA-256 over `gallants/v1/membership`, the scope and the persona key:
   - `membership.joined` by the persona, payload `visor` (`named` or `masked`) and an
     optional `invite`. To `member` in an open Circle or with a valid invite, otherwise
     to `requested`.
   - `membership.admitted` by `manage_members`: `requested` to `member`.
   - `membership.left` by the persona and `membership.removed` by `manage_members`: to
     `gone`. A later `joined` starts again.
   A member with no grant is a Squire; anyone else is a Visitor in that Circle.
6. **An invite is a signed statement, not an event.** Fields: `circle`, `grant` (the id
   of the signer's grant allowing `manage_members`), `expires` (milliseconds), `nonce`
   (16 random bytes), `key` and `sig` over the canonical rest with context
   `gallants/v1/invite`. It travels as a QR code or a link and is checked offline for
   its signature and expiry; the grant behind it is checked when the join syncs. The
   join counts as invited when the signature holds, `expires` is after the join's
   `created_at`, and the grant was authorized and not revoked below the join's lamport.
   Each nonce admits once: the first join citing it in event order wins, later ones
   land in `requested`. Default validity: seven days.
7. **The Accolade is a vouched grant.** `vouch.given` (payload `member`, the persona
   key) by a persona allowed `vouch` adds to an add-only set. A Steward confirms by
   granting `gallant`, and that grant counts only when two distinct authorized vouches
   with lower lamports name the grantee. Status, Accolade count and membership age are
   derived from these events (REQ-071). Grants signed by the founding key are exempt,
   so founding Stewards hold Gallant status.
8. **Sensitive roles need the named visor, declared in the Circle.** A grant of Warden,
   Marshal or Steward counts only when the grantee's membership declares `visor: named`
   and the grantee holds Gallant status there. The declaration is made in the Circle
   only, never in the persona scope, so it says nothing about the member's other
   persona. It is a commitment, not a proof: a masked persona that declares itself named
   has to show a name and pass two in-person vouches, which is the accountability
   REQ-122 asks for. The device stops one member posting with both personas in one
   Circle (REQ-035); no one else can, by design.
9. **The Keep serves by visibility.** Per event: `order` to any signed-in persona,
   `circle` to members of that Circle, `role:<role>` to holders of that role there,
   `participants` to personas the entity names. A page skips what the reader may not
   see and still moves the cursor past it. `hello` lists only Circles where the persona
   is a member. Membership and grants are reduced with the reducers in
   `packages/protocol`, the same table the client uses (REQ-120). Holding `manage_order`
   gives no Circle reads (SPEC-013); a Keep operator still reads the database until
   payloads are encrypted (REQ-043, r2).
10. **Roles take effect on sync** (REQ-123): a revocation stops the Keep accepting the
    holder's events at once, and stops the device at its next sync.

## Options considered

- **A registry of Circles kept by the Keep.** Simple lookups, but the Keep becomes an
  authority, against ADR-002 and REQ-118. Rejected.
- **The founder's persona key as the founding key.** One key less, but one persona could
  found only one Circle and the founder would stay root forever. Rejected.
- **Keeping the founding key.** Recovers a Circle that lost every Steward, at the cost of
  a key no revocation can stop. Rejected for r1; can be revisited with key splitting.
- **Persona kind declared in the persona's profile.** Visible to everyone in every Circle
  and checkable once, but it labels each persona everywhere. Rejected for the per-Circle
  visor, which REQ-035 already asks the member to choose.
- **Gallant status as a derived state with no grant.** Saves an event, but every
  permission check would need a second kind of rule. Rejected for one grant type.
- **Multi-use invites.** Needed for bulk invites (REQ-128, TEST-021); a later ADR adds a
  use count. Single use is the r1 default.

## Consequences

- `reduceEvents` takes the root from the scope (`order` keeps its build constant) and the
  Order's recognitions; the Keep's `scopesFor` and pull change; new event types and
  schemas, and new vectors.
- A device that holds an invite can join offline and act as a Squire locally; the Keep
  may later refuse the join (an expired invite, a revoked Steward), and REQ-049 shows it.
- The Keep learns who is a member of which Circle, as it already learns from sync (D0
  limit in SPEC-004).
- A Circle needs a Seneschal online once, to be recognized.

## Validation

TEST-019 and TEST-020. Property tests that reducing a Circle is independent of order
with joins, invites, vouches, grants and revocations mixed. A test that a masked visor
cannot hold Warden, Marshal or Steward, and that a reader outside a Circle gets none of
its events, headers included.
