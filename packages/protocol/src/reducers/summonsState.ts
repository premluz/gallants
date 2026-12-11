// What dispatch keeps of a Summons, and what its steps read (ADR-023).
import type { Fellows } from "../circles/assists.ts";
import type { MembershipState } from "../circles/membership.ts";
import type { SignedEvent } from "../envelope.ts";
import type { Authority } from "./authority.ts";
import { type CallState, textsOf } from "./calls.ts";

export type SummonsStatus =
  | "sent"
  | "accepted"
  | "confirmed"
  | "done"
  | "declined"
  | "withdrawn";

export type SummonsNote = {
  id: string;
  author: string;
  at: number;
  text: string;
};

export type SummonsState = {
  status: SummonsStatus;
  /** The Marshal who sent it. */
  creator: string;
  /** The Gallant it summons; null once the sending event is redacted. */
  subject: string | null;
  removed: boolean;
  call: string;
  /** The assisting Fellowship's scope the Gallant was summoned from, or null. */
  fellowship: string | null;
  /** All the Gallant reads before accepting (REQ-080). */
  summary: { [field: string]: string };
  /** The Marshal's clock; shown as expiry, never reduced (decision 11). */
  replyBy: number;
  sent: number;
  /**
   * Its place among the scope's acceptances in protocol order, from 0; null until
   * accepted. A Marshal's device confirms in this order (decision 10).
   */
  turn: number | null;
  /** What the Gallant released on accepting (REQ-037). */
  contact: string | null;
  /** The address and contact a confirmation handed over. */
  brief: { [field: string]: string } | null;
  notes: SummonsNote[];
  doneNote: string | null;
  /** The Deed recorded for it. */
  deed: string | null;
};

export type DispatchSkip =
  | "unauthorized"
  | "not_a_circle"
  | "no_call"
  | "closed"
  | "not_summonable"
  | "no_summons"
  | "superseded";

export type Closure = { outcome: string; by: string; at: number };

export type DispatchContext = {
  /** Calls that stand for this reader. */
  calls: { readonly [entity: string]: CallState };
  /** Calls this reader holds an opening event for, standing or not. */
  heldCalls: ReadonlySet<string>;
  memberships: { readonly [persona: string]: MembershipState };
  authority: Pick<Authority, "allows" | "isNamedGallantAt">;
  /** Null for a reader who holds no Fellowship's log and takes the Keep's word. */
  fellows: Fellows | null;
  /** The grants this reader holds, standing or not, by event id. */
  heldGrants: ReadonlySet<string>;
  summonses: Map<string, SummonsState>;
  closed: Map<string, Closure>;
  /** Places taken per Call: Summonses confirmed or done. */
  taken: Map<string, number>;
  /** Acceptances applied so far. */
  turns: number;
};

export type DispatchStep = (
  context: DispatchContext,
  event: SignedEvent,
) => DispatchSkip | null;

/**
 * Whether a Marshal wrote this step on a Summons. A member of an assisting Fellowship
 * is served the Summons and none of the Chapter's grants (decision 15), so for a grant
 * they do not hold they take the word of the Keep, which holds it and refused the rest.
 */
export function isMarshalStep(
  context: DispatchContext,
  event: SignedEvent,
  fellowship: string | null,
): boolean {
  if (context.authority.allows(event, "dispatch_calls")) return true;
  const { auth } = event.header;
  return fellowship !== null && auth !== null && !context.heldGrants.has(auth);
}

export const fieldsOf = (event: SignedEvent, field: string) =>
  textsOf(event.payload?.[field]);

export const optionalText = (event: SignedEvent, field: string) => {
  const value = event.payload?.[field];
  return typeof value === "string" ? value : null;
};
