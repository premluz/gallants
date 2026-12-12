// The sanction index's shape, as the authority checks and the reducer use it.
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import type { SanctionKind } from "./forms.ts";

export type SanctionRules = {
  /** Whether the author could impose a sanction in its scope when they made it. */
  imposes(event: SignedEvent): boolean;
  /** Whether the author could review a sanction in its scope when they made it. */
  reviews(event: SignedEvent): boolean;
};

export type Sanction = {
  event: SignedEvent;
  member: Hex;
  kind: SanctionKind;
  /** End of a suspension, in UTC milliseconds; null for the other kinds. */
  until: number | null;
};

export type Sanctions = {
  /** Well formed, in the right audience and imposed by someone who could. */
  stands(sanction: SignedEvent): boolean;
  /** The appeal that counts: the member's first, on the sanction's entity. */
  appealOf(sanctionId: string): SignedEvent | null;
  /** The review that counts: the first valid one after the appeal. */
  reviewOf(sanctionId: string): SignedEvent | null;
  /** Whether a suspension holds for the persona's event at `lamport` made at `at`. */
  suspendedAt(
    scope: string,
    persona: Hex,
    lamport: number,
    at: number,
  ): boolean;
  /** Whether an expulsion holds for the persona at `lamport`. */
  expelledAt(scope: string, persona: Hex, lamport: number): boolean;
  /** Either of the two, which stops the persona's grants (decision 5). */
  barredAt(scope: string, persona: Hex, lamport: number, at: number): boolean;
  /** Free of both now; with no `now`, only an expulsion counts. */
  clearNow(scope: string, persona: Hex, now?: number): boolean;
};
