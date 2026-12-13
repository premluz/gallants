// A Report from someone with no account (ADR-021, decisions 4, 5 and 7): signed with a
// one-use key, admitted by a stamp, and followed with the code that is that key.
import {
  circleScopeOf,
  drawReportKey,
  EVENT,
  type Hex,
  type KeyPair,
  type ReportForm,
  reportAsServed,
  reportCodeOf,
  reportKeyFromCode,
  type ServedReport,
  type SignedEvent,
  type Stamp,
  verifyEvent,
} from "@gallants/protocol";
import {
  fetchStampChallenge,
  HttpTransport,
  type PushOutcome,
} from "@gallants/store";
import {
  type Fresh,
  infoAddedEvent,
  type ReportPlace,
  submittedEvent,
  withdrawnEvent,
} from "./reportEvents.ts";
import type { StampRequest } from "./stampMessages.ts";

export type VisitorDeps = {
  /** The Keep's base URL. */
  keep: string;
  /** The Order the Keep must serve, or the Report is not sent to it (ADR-032). */
  order: Hex;
  now: () => number;
  /** A fresh random 128-bit id, as hex. */
  id: () => Hex;
  /** Works a stamp; the app runs it in a worker. */
  work: (request: StampRequest) => Promise<Stamp>;
};

export type Sent =
  | { kind: "sent"; code: string }
  | { kind: "refused"; reason: string };

/** A Report as its creator may follow it. */
export type Followed = ServedReport & { place: ReportPlace };

const PERSONA_SCOPE = "persona:";
/** A Report passed on more often than this is followed no further. */
const MAX_HOPS = 4;

function fresh(deps: VisitorDeps): Fresh {
  return { now: deps.now(), id: deps.id };
}

function sentOrRefused(outcome: PushOutcome, code: string): Sent {
  return outcome.status === "rejected"
    ? { kind: "refused", reason: outcome.reason }
    : { kind: "sent", code };
}

/** Signs the form with a new report key, works the Keep's stamp and sends it. */
export async function submitVisitorReport(
  form: ReportForm,
  scope: string,
  deps: VisitorDeps,
): Promise<Sent> {
  const key = drawReportKey();
  const event = submittedEvent(key, scope, form, fresh(deps));
  const { salt, bits } = await fetchStampChallenge(deps.keep);
  const stamp = await deps.work({ salt, eventId: event.id, bits });
  const transport = new HttpTransport(deps.keep, key, undefined, deps.order);
  return sentOrRefused(
    await transport.submitReport(event, stamp),
    reportCodeOf(key),
  );
}

async function served(
  transport: HttpTransport,
  scope: string,
): Promise<SignedEvent[]> {
  const events: SignedEvent[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page = await transport.pull(scope, cursor);
    for (const input of page.events) {
      const verdict = verifyEvent(input);
      // A Keep is not trusted with signatures: what does not verify is not shown.
      if (verdict.status === "valid") events.push(verdict.event);
    }
    if (!page.more) return events;
    cursor = page.cursor;
  }
}

function followedIn(
  events: SignedEvent[],
  scope: string,
  entity: Hex,
): Followed | null {
  const report = reportAsServed(events, entity);
  if (report === null) return null;
  const seen = events.map((event) => event.header.lamport);
  const place = { scope, entity, lamport: Math.max(...seen) + 1 };
  return { ...report, place };
}

/**
 * The Report where it stands now (ADR-022, decision 8): a Report passed on is followed
 * into the Chapter that took it. Until the copy has reached this Keep the reader is
 * shown the original, which says it was passed on.
 */
async function afterMoves(
  transport: HttpTransport,
  scopes: readonly string[],
  from: Followed,
): Promise<Followed> {
  let at = from;
  for (let hops = 0; hops < MAX_HOPS && at.moved !== null; hops += 1) {
    const scope = circleScopeOf(at.moved.to);
    if (!scopes.includes(scope)) return at;
    const events = await served(transport, scope);
    const next = followedIn(events, scope, at.moved.as);
    if (next === null) return at;
    at = next;
  }
  return at;
}

async function find(
  key: KeyPair,
  { keep, order }: Pick<VisitorDeps, "keep" | "order">,
): Promise<{ transport: HttpTransport; followed: Followed } | null> {
  const transport = new HttpTransport(keep, key, undefined, order);
  const scopes = (await transport.scopes()).filter(
    (scope) => !scope.startsWith(PERSONA_SCOPE),
  );
  for (const scope of scopes) {
    const events = await served(transport, scope);
    const first = events.find(
      ({ header }) =>
        header.type === EVENT.reportSubmitted &&
        header.author === key.publicKey,
    );
    if (first === undefined) continue;
    const report = followedIn(events, scope, first.header.entity);
    if (report === null) continue;
    return { transport, followed: await afterMoves(transport, scopes, report) };
  }
  return null;
}

export class NotAStatusCode extends Error {
  constructor() {
    super("Report: this is not a status code");
    this.name = "NotAStatusCode";
  }
}

function keyOf(code: string): KeyPair {
  const key = reportKeyFromCode(code);
  if (key === null) throw new NotAStatusCode();
  return key;
}

/** Null when the Keep holds no Report made with this code. */
export async function followReport(
  code: string,
  deps: Pick<VisitorDeps, "keep" | "order">,
): Promise<Followed | null> {
  return (await find(keyOf(code), deps))?.followed ?? null;
}

export async function followUp(
  code: string,
  deps: VisitorDeps,
  make: (key: KeyPair, place: ReportPlace) => SignedEvent,
): Promise<Sent> {
  const key = keyOf(code);
  const found = await find(key, deps);
  if (found === null) return { kind: "refused", reason: "no_report" };
  const event = make(key, found.followed.place);
  const [outcome] = await found.transport.push([event]);
  if (outcome === undefined) throw new Error("the Keep gave no outcome");
  return sentOrRefused(outcome, code);
}

export function addInformation(
  code: string,
  info: string,
  deps: VisitorDeps,
): Promise<Sent> {
  return followUp(code, deps, (key, place) =>
    infoAddedEvent(key, place, info, fresh(deps)),
  );
}

export function withdrawReport(code: string, deps: VisitorDeps): Promise<Sent> {
  return followUp(code, deps, (key, place) =>
    withdrawnEvent(key, place, fresh(deps)),
  );
}
