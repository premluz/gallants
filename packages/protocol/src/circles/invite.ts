// An invite is a signed statement, not an event (ADR-020, decision 6). Its signature and
// expiry can be checked offline; the grant behind it is checked when the join syncs.
import { canonicalize, isRecord } from "../canonical.ts";
import {
  type Hex,
  isHex128,
  isHex256,
  isHex512,
  publicKeyOf,
  sha256Hex,
  signHex,
  verifyHex,
} from "../crypto.ts";

const INVITE_CONTEXT = "gallants/v1/invite";
/** ADR-020's default validity. */
export const INVITE_VALIDITY_MS = 7 * 24 * 60 * 60 * 1000;
/** The most joins one bulk invite admits (ADR-028, decision 11). */
export const MAX_INVITE_USES = 500;

/**
 * `lamport` is the Steward's clock in the Circle when inviting. A device joining with
 * no copy of the Circle's log writes its join above it, so the grant precedes the join.
 */
export interface InviteTerms {
  circle: Hex;
  grant: Hex;
  lamport: number;
  expires: number;
  nonce: Hex;
  /** Joins the nonce admits, 1 to MAX_INVITE_USES; absent reads as 1. */
  uses?: number;
}

export interface Invite extends InviteTerms {
  key: Hex;
  sig: Hex;
}

// `uses` is signed only when present, so invites made before it still verify.
function digestOf(terms: InviteTerms): Hex {
  const { circle, grant, lamport, expires, nonce, uses } = terms;
  return sha256Hex(
    canonicalize({
      context: INVITE_CONTEXT,
      circle,
      grant,
      lamport,
      expires,
      nonce,
      ...(uses === undefined ? {} : { uses }),
    }),
  );
}

export function signInvite(terms: InviteTerms, secretKey: Hex): Invite {
  return {
    ...terms,
    key: publicKeyOf(secretKey),
    sig: signHex(digestOf(terms), secretKey),
  };
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isUses(value: unknown): value is number {
  return isCount(value) && value >= 1 && value <= MAX_INVITE_USES;
}

/** The invite when well formed and signed by the key it names; else null. */
export function parseInvite(input: unknown): Invite | null {
  if (!isRecord(input)) return null;
  const { circle, grant, lamport, expires, nonce, key, sig, uses } = input;
  if (!isHex256(circle) || !isHex256(grant) || !isHex128(nonce)) return null;
  if (!isCount(lamport) || !isCount(expires)) return null;
  if (!isHex256(key) || !isHex512(sig)) return null;
  if (uses !== undefined && !isUses(uses)) return null;
  const base = { circle, grant, lamport, expires, nonce };
  const terms: InviteTerms = uses === undefined ? base : { ...base, uses };
  return verifyHex(sig, digestOf(terms), key) ? { ...terms, key, sig } : null;
}

/** How many joins the invite admits (ADR-028, decision 11). */
export function usesOf(invite: Invite): number {
  return invite.uses ?? 1;
}

/** Whether a join made at `at` (its `created_at`) is still inside the invite's time. */
export function isInviteCurrent(invite: Invite, at: number): boolean {
  return invite.expires > at;
}
