// The events of dispatch as a device signs them (ADR-023, decisions 8 to 13): who
// writes each step, citing what, and for whom to read.
import {
  briefOf,
  EVENT,
  type Hex,
  type JsonObject,
  type KeyPair,
} from "@gallants/protocol";
import {
  type CircleDeps,
  type createCircleWriter,
  PERSONA_KINDS,
} from "../circles/circleWriter.ts";
import type { CircleView, SummonsView } from "../store/circleMessages.ts";

/** Marshals and the summoned Gallant read every step of a Summons (decision 8). */
const SUMMONS_VISIBILITY = "role:marshal+participants";
export const ACTION = "dispatch_calls";

type Writer = ReturnType<typeof createCircleWriter>;
export type Context = { deps: CircleDeps; writer: Writer };

export const viewOf = async ({ deps }: Context, scope: string) =>
  (await deps.store()).circle(scope);

export function found(view: CircleView, summons: Hex): SummonsView {
  const held = view.summonses.find((s) => s.entity === summons);
  if (held === undefined) throw new Error("Dispatch: no such Summons here");
  return held;
}

/** A Marshal's step on a Summons, citing the grant that allows it. */
export const asMarshal = (
  { writer }: Context,
  scope: string,
  entity: Hex,
  type: string,
  payload: JsonObject = {},
) =>
  writer.act(
    scope,
    ACTION,
    { type, auth: null, entity, visibility: SUMMONS_VISIBILITY },
    payload,
  );

/**
 * The persona of this device the Summons names, or null. A member of an assisting
 * Fellowship never joined the Chapter, so the Summons says who answers (decision 15).
 */
export async function summonedPersona(
  context: Context,
  scope: string,
  summons: Hex,
): Promise<KeyPair | null> {
  const { subject } = found(await viewOf(context, scope), summons);
  const keys = await context.writer.personas();
  const named = PERSONA_KINDS.map((kind) => keys[kind]).find(
    (key) => key.publicKey === subject,
  );
  return named ?? null;
}

/** The summoned Gallant's own step: no grant is cited, the Summons names them. */
export async function asGallant(
  context: Context,
  scope: string,
  entity: Hex,
  type: string,
  payload: JsonObject = {},
) {
  const by = await summonedPersona(context, scope, entity);
  if (by === null) throw new Error("Dispatch: this Summons names another");
  const what = { type, auth: null, entity, visibility: SUMMONS_VISIBILITY };
  await context.writer.record(by, scope, what, payload);
}

export async function confirm(
  context: Context,
  view: CircleView,
  summons: Hex,
) {
  const call = view.calls.find((c) => c.entity === found(view, summons).call);
  if (call === undefined)
    throw new Error("Dispatch: the Call is not held here");
  const fields = briefOf(call.fields);
  await asMarshal(context, view.scope, summons, EVENT.summonsConfirmed, {
    fields,
  });
}

export async function recordDeed(
  context: Context,
  view: CircleView,
  summons: Hex,
) {
  const payload = { summons, gallant: found(view, summons).subject };
  const what = { type: EVENT.deedRecorded, auth: null };
  await context.writer.act(view.scope, ACTION, what, payload);
}
