// A Summons from sent to done (ADR-023, decisions 8 to 13). Each step is one function
// that changes the state or names why it did not.
import { foundingKeyOf } from "../circles/scope.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT, readText } from "../schemas.ts";
import type { CallState } from "./calls.ts";
import {
  type DispatchContext,
  type DispatchSkip,
  type DispatchStep,
  fieldsOf,
  optionalText,
  type SummonsState,
  type SummonsStatus,
} from "./summonsState.ts";

const HOLDS_A_PLACE: readonly SummonsStatus[] = ["confirmed", "done"];
const DEFAULT_PLACES = 1;

function free(context: DispatchContext, state: SummonsState): void {
  if (!HOLDS_A_PLACE.includes(state.status)) return;
  context.taken.set(state.call, (context.taken.get(state.call) ?? 1) - 1);
}

function placesOf(call: CallState): number {
  const count = Number(call.fields.gallants);
  return Number.isInteger(count) && count > 0 ? count : DEFAULT_PLACES;
}

/**
 * A reader who was not served the Call (the Gallant) cannot check it: the Keep, which
 * holds it, refused what did not stand on arrival. The sensitive mark is then read
 * from the summary.
 */
function mayBeSummoned(context: DispatchContext, event: SignedEvent): boolean {
  if (event.payload === null) return true;
  const { scope, lamport } = event.header;
  const gallant = readText(event.payload, "gallant");
  if (context.memberships[gallant]?.status !== "member") return false;
  const call = context.calls[readText(event.payload, "call")];
  const mark = call?.fields.sensitive ?? fieldsOf(event, "summary").sensitive;
  return (
    mark !== "yes" ||
    context.authority.isNamedGallantAt(scope, gallant, lamport)
  );
}

function refusalToSend(
  context: DispatchContext,
  event: SignedEvent,
): DispatchSkip | null {
  if (foundingKeyOf(event.header.scope) === null) return "not_a_circle";
  if (!context.authority.allows(event, "dispatch_calls")) return "unauthorized";
  if (context.summonses.has(event.header.entity)) return "superseded";
  const call = optionalText(event, "call");
  if (call !== null && context.heldCalls.has(call)) {
    if (context.calls[call] === undefined) return "no_call";
    if (context.closed.has(call)) return "closed";
  }
  return mayBeSummoned(context, event) ? null : "not_summonable";
}

const send: DispatchStep = (context, event) => {
  const reason = refusalToSend(context, event);
  if (reason !== null) return reason;
  const replyBy = event.payload?.reply_by;
  context.summonses.set(event.header.entity, {
    status: "sent",
    creator: event.header.author,
    subject: optionalText(event, "gallant"),
    removed: event.payload === null,
    call: optionalText(event, "call") ?? "",
    summary: fieldsOf(event, "summary"),
    replyBy: typeof replyBy === "number" ? replyBy : 0,
    sent: event.header.created_at,
    contact: null,
    brief: null,
    notes: [],
    doneNote: null,
    deed: null,
  });
  return null;
};

type Move = {
  by: "gallant" | "marshal" | "either";
  from: readonly SummonsStatus[];
  apply: (
    context: DispatchContext,
    state: SummonsState,
    event: SignedEvent,
  ) => DispatchSkip | null;
};

function isBy(move: Move, context: DispatchContext, event: SignedEvent) {
  const state = context.summonses.get(event.header.entity);
  const isGallant = state?.subject === event.header.author;
  if (move.by === "gallant") return isGallant;
  const isMarshal = context.authority.allows(event, "dispatch_calls");
  return move.by === "marshal" ? isMarshal : isGallant || isMarshal;
}

const step =
  (move: Move): DispatchStep =>
  (context, event) => {
    if (!isBy(move, context, event)) return "unauthorized";
    const state = context.summonses.get(event.header.entity);
    if (state === undefined || !move.from.includes(state.status)) {
      return "superseded";
    }
    return move.apply(context, state, event);
  };

const leave =
  (to: "declined" | "withdrawn"): Move["apply"] =>
  (context, state) => {
    // A Deed stands for good (decision 11).
    if (state.deed !== null) return "superseded";
    free(context, state);
    state.status = to;
    return null;
  };

const confirm: Move["apply"] = (context, state, event) => {
  if (context.closed.has(state.call)) return "closed";
  const call = context.calls[state.call];
  const taken = context.taken.get(state.call) ?? 0;
  // The place went to a confirmation that sorted first (REQ-025, REQ-090).
  if (call !== undefined && taken >= placesOf(call)) return "superseded";
  context.taken.set(state.call, taken + 1);
  state.status = "confirmed";
  state.brief = fieldsOf(event, "fields");
  return null;
};

const ANY: readonly SummonsStatus[] = [
  "sent",
  "accepted",
  "confirmed",
  "done",
  "declined",
  "withdrawn",
];

export const SUMMONS_STEPS: Readonly<Record<string, DispatchStep>> = {
  [EVENT.summonsSent]: send,
  [EVENT.summonsAccepted]: step({
    by: "gallant",
    from: ["sent"],
    apply: (_context, state, event) => {
      state.status = "accepted";
      state.contact = optionalText(event, "contact");
      return null;
    },
  }),
  [EVENT.summonsDeclined]: step({
    by: "gallant",
    from: ["sent", "accepted", "confirmed"],
    apply: leave("declined"),
  }),
  [EVENT.summonsWithdrawn]: step({
    by: "marshal",
    from: ["sent", "accepted", "confirmed", "done"],
    apply: leave("withdrawn"),
  }),
  [EVENT.summonsConfirmed]: step({
    by: "marshal",
    from: ["accepted"],
    apply: confirm,
  }),
  [EVENT.summonsNote]: step({
    by: "either",
    from: ANY,
    apply: (_context, state, event) => {
      const text = optionalText(event, "text");
      const { author, created_at: at } = event.header;
      if (text !== null) state.notes.push({ id: event.id, author, at, text });
      return null;
    },
  }),
  [EVENT.summonsDone]: step({
    by: "gallant",
    from: ["confirmed"],
    apply: (_context, state, event) => {
      state.status = "done";
      state.doneNote = optionalText(event, "note");
      return null;
    },
  }),
};
