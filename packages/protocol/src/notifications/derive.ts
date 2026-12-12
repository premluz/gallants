// A persona's notifications in one scope, derived from what the device holds (ADR-029,
// decisions 1 and 3): one per raising event, keyed so a notification is raised once
// whatever channel woke the device, and the clocked ones from the state and a clock.
import type { SignedEvent } from "../envelope.ts";
import type { ScopeState } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import { type Addressee, isAddressedTo } from "./audience.ts";
import { clockedFor } from "./clocked.ts";
import {
  type NotificationType,
  notificationTypeOf,
  URGENCY,
  type Urgency,
} from "./table.ts";

export type Notification = {
  /** Stable across derivations: the type with the raising event, or the due item. */
  key: string;
  type: NotificationType;
  urgency: Urgency;
  scope: string;
  entity: string;
  /** The raising event's id; null for a clocked notification. */
  event: string | null;
  /** The author's clock for an event, or when a clocked one fell due. */
  at: number;
};

export type DeriveInput = {
  scope: string;
  /** The scope's events this device holds, in protocol order. */
  events: readonly SignedEvent[];
  state: ScopeState;
  to: Addressee;
  now: number;
  /** Events the device already held at its first pull of the scope. */
  isBaseline: (eventId: string) => boolean;
};

/** A baseline event still raises if it still calls for action (decision 3). */
function stillActionable(event: SignedEvent, input: DeriveInput): boolean {
  const { state, now } = input;
  const entity = event.header.entity;
  if (event.header.type === EVENT.summonsSent) {
    const summons = state.summonses[entity];
    return summons?.status === "sent" && now < summons.replyBy;
  }
  if (event.header.type === EVENT.reportInfoRequested) {
    return state.reports[entity]?.status === "needs_info";
  }
  return false;
}

function fromEvent(
  event: SignedEvent,
  input: DeriveInput,
  byId: ReadonlyMap<string, SignedEvent>,
): Notification | null {
  const type = notificationTypeOf(event);
  if (type === null) return null;
  if (input.isBaseline(event.id) && !stillActionable(event, input)) return null;
  if (!isAddressedTo(type, event, input.state, input.to, byId)) return null;
  return {
    key: `${type}:${event.id}`,
    type,
    urgency: URGENCY[type],
    scope: input.scope,
    entity: event.header.entity,
    event: event.id,
    at: event.header.created_at,
  };
}

/** Newest first; the clocked ones by when they fell due. */
export function notificationsFor(input: DeriveInput): Notification[] {
  const byId = new Map(input.events.map((event) => [event.id, event]));
  const raised = input.events.flatMap((event) => {
    const notification = fromEvent(event, input, byId);
    return notification === null ? [] : [notification];
  });
  return [...raised, ...clockedFor(input)].sort((a, b) => b.at - a.at);
}
