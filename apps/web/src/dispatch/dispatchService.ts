// A Marshal's and a Gallant's steps on a Summons (ADR-023, decisions 8 to 14), as
// signed events kept on the device first (REQ-046). The Keep decides on the next sync.
import {
  type CallOutcome,
  EVENT,
  type Hex,
  summaryOf,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import { CALL_VISIBILITY } from "../intake/intakeService.ts";
import { type MySummons, mine, settle } from "./dispatchRounds.ts";
import { REPLY_WINDOW_MS } from "./dispatchRules.ts";
import {
  ACTION,
  asGallant,
  asMarshal,
  type Context,
  confirm,
  recordDeed,
  summonedPersona,
  viewOf,
} from "./dispatchWrites.ts";

export type { MySummons };

export interface DispatchService {
  /**
   * Sends the Call's redacted summary to one member; returns the Summons' entity.
   * `fellowship` is the assisting Fellowship's scope when the member is one of its.
   */
  summon(
    scope: string,
    call: Hex,
    gallant: Hex,
    fellowship: string | null,
  ): Promise<Hex>;
  /** `contact` is what the Gallant chooses to release; empty releases nothing. */
  accept(scope: string, summons: Hex, contact: string): Promise<void>;
  decline(scope: string, summons: Hex): Promise<void>;
  /** By the summoned Gallant or a Marshal, whichever this device is. */
  note(scope: string, summons: Hex, text: string): Promise<void>;
  done(scope: string, summons: Hex, note: string): Promise<void>;
  confirm(scope: string, summons: Hex): Promise<void>;
  withdraw(scope: string, summons: Hex): Promise<void>;
  recordDeed(scope: string, summons: Hex): Promise<void>;
  close(scope: string, call: Hex, outcome: CallOutcome): Promise<void>;
  /** The steps this device takes by itself in every Circle; returns how many. */
  settle(): Promise<number>;
  /** The Summonses that name a persona of this device, in every Circle. */
  mine(): Promise<MySummons[]>;
}

type Steps<Name extends keyof DispatchService> = Pick<DispatchService, Name>;

function gallantSteps(
  context: Context,
): Steps<"accept" | "decline" | "done" | "note"> {
  return {
    accept: (scope, summons, contact) =>
      asGallant(
        context,
        scope,
        summons,
        EVENT.summonsAccepted,
        contact.trim() === "" ? {} : { contact: contact.trim() },
      ),
    decline: (scope, summons) =>
      asGallant(context, scope, summons, EVENT.summonsDeclined),
    done: (scope, summons, note) =>
      asGallant(
        context,
        scope,
        summons,
        EVENT.summonsDone,
        note.trim() === "" ? {} : { note: note.trim() },
      ),
    async note(scope, summons, text) {
      const named = await summonedPersona(context, scope, summons);
      const write = named === null ? asMarshal : asGallant;
      await write(context, scope, summons, EVENT.summonsNote, { text });
    },
  };
}

type Summoned = { call: Hex; gallant: Hex; fellowship: string | null };

async function summon(
  context: Context,
  scope: string,
  { call, gallant, fellowship }: Summoned,
) {
  const view = await viewOf(context, scope);
  const held = view.calls.find((c) => c.entity === call);
  if (held === undefined) throw new Error("Dispatch: no such Call here");
  const summons = randomId();
  await asMarshal(context, scope, summons, EVENT.summonsSent, {
    call,
    gallant,
    summary: summaryOf(held.fields),
    reply_by: context.deps.now() + REPLY_WINDOW_MS,
    ...(fellowship === null ? {} : { fellowship }),
  });
  return summons;
}

function close(
  context: Context,
  scope: string,
  call: Hex,
  outcome: CallOutcome,
) {
  const what = {
    type: EVENT.callClosed,
    auth: null,
    entity: call,
    visibility: CALL_VISIBILITY,
  };
  return context.writer.act(scope, ACTION, what, { outcome });
}

export function createDispatchService(deps: CircleDeps): DispatchService {
  const context = { deps, writer: createCircleWriter(deps) };
  return {
    ...gallantSteps(context),
    summon: (scope, call, gallant, fellowship) =>
      summon(context, scope, { call, gallant, fellowship }),
    confirm: async (scope, summons) =>
      confirm(context, await viewOf(context, scope), summons),
    withdraw: (scope, summons) =>
      asMarshal(context, scope, summons, EVENT.summonsWithdrawn),
    recordDeed: async (scope, summons) =>
      recordDeed(context, await viewOf(context, scope), summons),
    close: (scope, call, outcome) => close(context, scope, call, outcome),
    settle: () => settle(context),
    mine: () => mine(context),
  };
}
