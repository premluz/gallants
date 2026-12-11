// What a device does across every Circle at once (ADR-023): the steps a Marshal's
// device takes by itself on a sync, and the Summonses that name its own personas.
import { EVENT, type Hex } from "@gallants/protocol";
import { can } from "../circles/circlePermissions.ts";
import { PERSONA_KINDS } from "../circles/circleWriter.ts";
import type { CircleView, SummonsView } from "../store/circleMessages.ts";
import { type Settlement, settlementsOf } from "./dispatchRules.ts";
import {
  ACTION,
  asMarshal,
  type Context,
  confirm,
  recordDeed,
} from "./dispatchWrites.ts";

/** `circle` is empty for a Chapter the persona never joined: its Charter is not theirs. */
export type MySummons = { scope: string; circle: string; summons: SummonsView };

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

export async function settle(context: Context): Promise<number> {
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

/** Chapters a persona never joined where a Summons names them (decision 15). */
async function assisted(context: Context) {
  const keys = await context.writer.personas();
  const store = await context.deps.store();
  const places: { me: Hex; view: CircleView }[] = [];
  for (const kind of PERSONA_KINDS) {
    const me = keys[kind].publicKey;
    for (const scope of await store.summoned(me)) {
      places.push({ me, view: await store.circle(scope) });
    }
  }
  return places;
}

export async function mine(context: Context): Promise<MySummons[]> {
  const places = [...(await standing(context)), ...(await assisted(context))];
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
