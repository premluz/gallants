// Moderation and the audit log on any storage (ADR-028, decisions 3, 5, 7, 8 and 13),
// as a plain function so test:postgres runs the checks moderation.test.ts runs on
// SQLite. Edda stewards, Bran posts, Cato is a member, Alda is the Seneschal of the
// founding. The Keep is opened on `clock`, which the scenario moves.
import {
  EVENT,
  FLAG_AUDIENCE,
  type KeyPair,
  ORDER_SCOPE,
  REMOVAL_AUDIENCE,
  SANCTION_AUDIENCE,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  CATO,
  CIRCLE,
  EDDA,
  entityId,
  foundingGallant,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { NotAllowed } from "../audit.ts";
import type { Keep } from "../keep.ts";
import { parseStored } from "../serving.ts";
import type { KeepStorage } from "../storage/keep-storage.ts";
import { type Clock, found } from "./harness.ts";
import { member, seneschal } from "./scenario.ts";

const UNTIL = 10_000;
const NO_OPERATIONS = { sessions: 0, refusals: 0, version: null, senders: [] };

function ensure(condition: boolean, message: string): void {
  if (!condition) throw new Error(`moderation scenario: ${message}`);
}

async function status(keep: Keep, event: SignedEvent): Promise<string> {
  const [decided] = await keep.push([event]);
  if (decided === undefined) throw new Error("moderation scenario: no outcome");
  return decided.status === "rejected" ? decided.reason : decided.status;
}

const STEWARD = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("keep-moderation-steward"),
  lamport: 1,
  fields: { grantee: EDDA.publicKey, role: "steward" },
});
const BRAN_STATUS = foundingGallant(BRAN);
const SETUP = [
  member(BRAN),
  BRAN_STATUS,
  member(EDDA),
  foundingGallant(EDDA),
  STEWARD,
  member(CATO),
];

function post(by: KeyPair, label: string, lamport: number, createdAt = 0) {
  return makeEvent({
    type: EVENT.postPublished,
    by,
    entity: entityId(label),
    lamport,
    createdAt,
    auth: BRAN_STATUS,
    fields: { kind: "member", body: "Invented words", media: [] },
  });
}

const removal = (target: string, lamport: number) =>
  makeEvent({
    type: EVENT.contentRemoved,
    by: EDDA,
    entity: entityId(`keep-removal-${target}`),
    lamport,
    auth: STEWARD,
    visibility: REMOVAL_AUDIENCE,
    fields: { target, reason: "Invented: off topic", flags: [] },
  });

const sanction = (member: KeyPair, at: { auth: SignedEvent; scope?: string }) =>
  makeEvent({
    type: EVENT.sanctionImposed,
    by: at.scope === ORDER_SCOPE ? ALDA : EDDA,
    entity: entityId(`keep-sanction-${member.publicKey}`),
    lamport: 7,
    visibility: SANCTION_AUDIENCE,
    fields: {
      member: member.publicKey,
      kind: "suspension",
      until: UNTIL,
      reason: "Invented",
      flags: [],
    },
    ...at,
  });

async function erased(storage: KeepStorage, id: string): Promise<boolean> {
  const stored = await storage.stored(id);
  return stored !== null && parseStored(stored.body).payload === null;
}

async function removes(keep: Keep, storage: KeepStorage): Promise<void> {
  const target = post(BRAN, "keep-moderated-post", 4);
  const edit = makeEvent({
    type: EVENT.postEdited,
    by: BRAN,
    entity: target.header.entity,
    lamport: 5,
    auth: BRAN_STATUS,
    fields: { body: "Invented words, edited", media: [] },
  });
  ensure((await keep.push([target, edit])).length === 2, "post not pushed");
  const missing = removal(entityId("no-such-post").repeat(2), 6);
  ensure((await status(keep, missing)) === "no_target", "a removal of nothing");
  ensure((await status(keep, removal(target.id, 6))) === "accepted", "removal");
  ensure(await erased(storage, target.id), "the post kept its words");
  ensure(await erased(storage, edit.id), "the edit kept its words");
}

async function suspends(keep: Keep, clock: Clock): Promise<SignedEvent> {
  const imposed = sanction(BRAN, { auth: STEWARD });
  ensure((await status(keep, imposed)) === "accepted", "the suspension");
  clock.now = UNTIL / 2;
  const forwardDated = post(BRAN, "keep-dated-post", 8, UNTIL);
  ensure((await status(keep, forwardDated)) === "suspended", "dated past it");
  clock.now = UNTIL;
  const after = post(BRAN, "keep-later-post", 9, UNTIL);
  ensure((await status(keep, after)) === "accepted", "held after the end");
  clock.now = 0;
  const orderWide = sanction(CATO, { auth: seneschal, scope: ORDER_SCOPE });
  ensure((await status(keep, orderWide)) === "accepted", "Order-wide");
  const flag = makeEvent({
    type: EVENT.flagRaised,
    by: CATO,
    entity: entityId("keep-cato-flag"),
    lamport: 9,
    visibility: FLAG_AUDIENCE,
    fields: { target: imposed.id, reason: "other" },
  });
  ensure((await status(keep, flag)) === "suspended", "Order-wide not held");
  return imposed;
}

async function audits(keep: Keep, imposed: SignedEvent): Promise<void> {
  await keep.pull(CIRCLE, null, BRAN.publicKey);
  const page = await keep.audit.page(CIRCLE, null, EDDA.publicKey);
  ensure(page.headers.length > SETUP.length, "headers missing");
  ensure(
    page.headers.every((h) => h.payload === null),
    "a payload served",
  );
  const delivered = page.deliveries.some(
    (d) => d.event === imposed.id && d.persona === BRAN.publicKey,
  );
  ensure(delivered, "the sanction's delivery to Bran is not recorded");
  const refused = await keep.audit.page(CIRCLE, null, ALDA.publicKey).then(
    () => false,
    (error: unknown) => error instanceof NotAllowed,
  );
  ensure(refused, "a Seneschal read a Circle's audit log");
}

async function reports(keep: Keep): Promise<void> {
  const keepStatus = await keep.audit.status(ALDA.publicKey, NO_OPERATIONS);
  const hosted = keepStatus.circles.find((c) => c.scope === CIRCLE);
  ensure(hosted?.recognized === "chapter", "the Circle is not listed");
  ensure((hosted?.events ?? 0) > 0 && (hosted?.bytes ?? 0) > 0, "no totals");
  const text = JSON.stringify(keepStatus);
  const leaks = [BRAN, CATO, EDDA, ALDA].some((p) =>
    text.includes(p.publicKey),
  );
  ensure(!leaks, "the status names a persona");
  const refused = await keep.audit.status(EDDA.publicKey, NO_OPERATIONS).then(
    () => false,
    (error: unknown) => error instanceof NotAllowed,
  );
  ensure(refused, "a Steward read the Keep's status");
}

export async function moderationScenario(
  keep: Keep,
  storage: KeepStorage,
  clock: Clock,
): Promise<string> {
  await found(keep);
  const set = await keep.push(SETUP);
  ensure(
    set.every((o) => o.status === "accepted"),
    "setup refused",
  );
  await removes(keep, storage);
  const imposed = await suspends(keep, clock);
  await audits(keep, imposed);
  await reports(keep);
  return "removal erased, suspension by clock, Order-wide, audit, status";
}
