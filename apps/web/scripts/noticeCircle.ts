// What Bran, the Chapter's Steward and Warden, signs on the Keep for the TEST-024 run
// (ADR-029): a Muster two hours off and its edit, news pinned as urgent, and a warning.
// A warning is the one sanction that takes nothing from the member. All invented.
import {
  EVENT,
  type Hex,
  type JsonObject,
  SANCTION_AUDIENCE,
} from "@gallants/protocol";
import { BRAN, entityId } from "@gallants/protocol/testing";
import { isGrantTo, topOf } from "./chronicleHarness.ts";
import { push, signed } from "./circleHarness.ts";
import { chapterCell, SCOPE, wardenReads } from "./reportHarness.ts";

export const MUSTER_TITLE = "Invented Muster for TEST-024 on Lantern Row";
const NEWS = "Invented urgent news for TEST-024: the hall is shut today";
const CIRCLE = "circle";
const ZONE = "Europe/London";
const HOUR_MS = 60 * 60 * 1000;
/** Inside the day's reminder and outside the hour's, so one reminder is due. */
const MUSTER_IN_MS = 2 * HOUR_MS;

type Step = { type: string; payload: JsonObject };

async function branSigns(
  keep: string,
  role: "steward" | "warden",
  on: { label: string; visibility: string },
  steps: readonly Step[],
): Promise<void> {
  const events = await wardenReads(keep);
  const grant = events.find(isGrantTo(BRAN.publicKey, role));
  if (grant === undefined) throw new Error(`Bran holds no ${role} grant`);
  const top = topOf(events);
  const where = {
    scope: SCOPE,
    entity: entityId(`notice-${on.label}`),
    visibility: on.visibility,
  };
  const sent = steps.map((step, at) =>
    signed(
      BRAN,
      where,
      { type: step.type, lamport: top + at + 1, auth: grant.id },
      step.payload,
    ),
  );
  await push(keep, BRAN, sent);
}

const MUSTER = { label: "muster", visibility: CIRCLE };

/** A published Muster that starts two hours from now. */
export const musterOnKeep = (keep: string) =>
  branSigns(keep, "steward", MUSTER, [
    {
      type: EVENT.musterProposed,
      payload: {
        title: MUSTER_TITLE,
        description: "Invented gathering for the evidence run",
        crafts: [],
        cell: chapterCell(),
        capacity: 0,
        order: false,
        starts: Date.now() + MUSTER_IN_MS,
        zone: ZONE,
      },
    },
    { type: EVENT.musterPublished, payload: { order: false } },
  ]);

export const editMusterOnKeep = (keep: string) =>
  branSigns(keep, "steward", MUSTER, [
    {
      type: EVENT.musterEdited,
      payload: { description: "Invented gathering, now by the side door" },
    },
  ]);

/** Whether the Keep holds this member's answer to the Muster. */
export async function hasAnswered(keep: string, member: Hex): Promise<boolean> {
  return (await wardenReads(keep)).some(
    (event) =>
      event.header.type === EVENT.musterAnswered &&
      event.header.author === member,
  );
}

/** News for the Chapter, pinned as urgent in the same push. */
export const urgentNewsOnKeep = (keep: string) =>
  branSigns(keep, "steward", { label: "news", visibility: CIRCLE }, [
    {
      type: EVENT.postPublished,
      payload: { kind: "news", body: NEWS, media: [] },
    },
    { type: EVENT.postPinned, payload: { pinned: true, urgent: true } },
  ]);

export const warnOnKeep = (keep: string, member: Hex) =>
  branSigns(
    keep,
    "warden",
    { label: "sanction", visibility: SANCTION_AUDIENCE },
    [
      {
        type: EVENT.sanctionImposed,
        payload: {
          member,
          kind: "warning",
          reason: "Invented reason for the evidence run",
          flags: [],
        },
      },
    ],
  );
