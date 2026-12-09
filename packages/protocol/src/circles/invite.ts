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
}

export interface Invite extends InviteTerms {
  key: Hex;
  sig: Hex;
}

function digestOf(terms: InviteTerms): Hex {
  const { circle, grant, lamport, expires, nonce } = terms;
  return sha256Hex(
    canonicalize({
      context: INVITE_CONTEXT,
      circle,
      grant,
      lamport,
      expires,
      nonce,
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

/** The invite when well formed and signed by the key it names; else null. */
export function parseInvite(input: unknown): Invite | null {
  if (!isRecord(input)) return null;
  const { circle, grant, lamport, expires, nonce, key, sig } = input;
  if (!isHex256(circle) || !isHex256(grant) || !isHex128(nonce)) return null;
  if (!isCount(lamport) || !isCount(expires)) return null;
  if (!isHex256(key) || !isHex512(sig)) return null;
  const terms = { circle, grant, lamport, expires, nonce };
  return verifyHex(sig, digestOf(terms), key) ? { ...terms, key, sig } : null;
}

/** Whether a join made at `at` (its `created_at`) is still inside the invite's time. */
export function isInviteCurrent(invite: Invite, at: number): boolean {
  return invite.expires > at;
}
