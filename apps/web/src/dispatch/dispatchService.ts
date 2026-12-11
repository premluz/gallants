// A Marshal's and a Gallant's steps on a Summons (ADR-023, decisions 8 to 14), as
// signed events kept on the device first (REQ-046). The Keep decides on the next sync.
import {
  type CallOutcome,
  EVENT,
  type Hex,
  summaryOf,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import { can } from "../circles/circlePermissions.ts";
import {
  type CircleDeps,
  createCircleWriter,
  PERSONA_KINDS,
} from "../circles/circleWriter.ts";
import { CALL_VISIBILITY } from "../intake/intakeService.ts";
import type { CircleView, SummonsView } from "../store/circleMessages.ts";
import {
  REPLY_WINDOW_MS,
  type Settlement,
  settlementsOf,
} from "./dispatchRules.ts";
import {
  ACTION,
  asGallant,
  asMarshal,
  type Context,
  confirm,
  found,
  recordDeed,
  viewOf,
} from "./dispatchWrites.ts";

export type MySummons = { scope: string; circle: string; summons: SummonsView };

export interface DispatchService {
  /** Sends the Call's redacted summary to one member; returns the Summons' entity. */
  summon(scope: string, call: Hex, gallant: Hex): Promise<Hex>;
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

async function apply(context: Context, view: CircleView, step: Settlement) {
  const { entity } = step.summons;
  if (step.kind === "confirm") return confirm(context, view, entity);
  if (step.kind === "deed") return recordDeed(context, view, entity);
  return asMarshal(context, view.scope, entity, EVENT.summonsWithdrawn);
}

/** Each Circle a persona of this device stands in, with who that persona is. */
async function standing(context: Context) {
  const keys = await context.writer.personas();
  const store = await context.deps.store();
  const places: { me: Hex; view: CircleView }[] = [];
  for (const kind of PERSONA_KINDS) {
    const me = keys[kind].publicKey;
    for (const circle of await store.circles(me)) {
      if (circle.status !== "member") continue;
      places.push({ me, view: await store.circle(circle.scope) });
    }
  }
  return places;
}

async function settle(context: Context): Promise<number> {
  let written = 0;
  for (const { me, view } of await standing(context)) {
    // A Marshal whose grant no longer works writes nothing; another confirms by hand.
    if (!can(view, me, ACTION)) continue;
    for (const step of settlementsOf(view, me)) {
      await apply(context, view, step);
      written += 1;
    }
  }
  return written;
}

async function mine(context: Context): Promise<MySummons[]> {
  const places = await standing(context);
  return places.flatMap(({ me, view }) =>
    view.summonses
      .filter((summons) => summons.subject === me)
      .map((summons) => ({
        scope: view.scope,
        circle: view.charter.name ?? "",
        summons,
      })),
  );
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
      const view = await viewOf(context, scope);
      const me = (await context.writer.actor(scope)).publicKey;
      const write = found(view, summons).subject === me ? asGallant : asMarshal;
      await write(context, scope, summons, EVENT.summonsNote, { text });
    },
  };
}

async function summon(
  context: Context,
  scope: string,
  call: Hex,
  gallant: Hex,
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
    summon: (scope, call, gallant) => summon(context, scope, call, gallant),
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
