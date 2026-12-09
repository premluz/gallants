import {
  type Checked,
  EVENT,
  type Hex,
  inlineVerifier,
  parseEvent,
  reduceEvents,
  type SignedEvent,
  type Verifier,
} from "@gallants/protocol";
import type { PullPage, PushOutcome } from "@gallants/store";
import { BundleShelf } from "./bundles.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

export const PAGE_SIZE = 500;

/** Reducer skip reasons that mean the author had no right to the change (TEST-009). */
const REFUSED = new Set(["unauthorized", "not_owner"]);

/**
 * Events that decide who holds which role; every authorization check needs them. In a
 * Circle a role also needs its holder's visor and vouches, and a join the Charter's
 * join mode (ADR-020).
 */
const AUTHORITY_TYPES = [
  EVENT.roleGranted,
  EVENT.roleRevoked,
  EVENT.redacted,
  EVENT.membershipJoined,
  EVENT.vouchGiven,
  EVENT.charterSet,
];

function idOf(input: unknown): string {
  if (typeof input === "object" && input !== null && "id" in input) {
    return typeof input.id === "string" ? input.id : "";
  }
  return "";
}

/**
/** A scope gained events; `cursor` is its newest position (SPEC-005 `subscribe`). */
export type Arrival = { scope: string; cursor: string };

/**
 * A minimal Keep for EXP-004 and EXP-005: verifies, de-duplicates and authorizes pushed
 * events, and serves them back per scope in arrival order, on any `KeepStorage`.
 */
export class Keep {
  private readonly storage: KeepStorage;
  private readonly root: Hex;
  /** Read once: a restore replaces it while the Keep is stopped (restore.sh). */
  private readonly lineage: string;
  private readonly listeners = new Set<(arrival: Arrival) => void>();
  /** Pushes run one after another, so check-then-insert is never interleaved. */
  private queue: Promise<unknown> = Promise.resolve();

  private readonly verifier: Verifier;
  /** Recovery bundles (ADR-018), in the same database so a restore brings them back. */
  readonly bundles: BundleShelf;

  private constructor(
    storage: KeepStorage,
    root: Hex,
    lineage: string,
    verifier: Verifier,
  ) {
    this.storage = storage;
    this.root = root;
    this.lineage = lineage;
    this.verifier = verifier;
    this.bundles = new BundleShelf(storage);
  }

  /** `verifier` defaults to the calling thread; main.ts passes a VerifierPool. */
  static async open(
    storage: KeepStorage,
    root: Hex,
    verifier: Verifier = inlineVerifier(),
  ): Promise<Keep> {
    await storage.migrate();
    return new Keep(storage, root, await storage.lineage(), verifier);
  }

  async close(): Promise<void> {
    await this.verifier.close();
    await this.storage.close();
  }

  /** Listeners run after the events are committed and must not throw. */
  onArrival(listener: (arrival: Arrival) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  push(inputs: readonly unknown[]): Promise<PushOutcome[]> {
    // Verification needs no stored state, so it starts at once, alongside other pushes.
    const verdicts = this.verifier.check(inputs);
    // Marked handled here; a failure still reaches the caller when `run` awaits it.
    verdicts.catch(() => undefined);
    const run = this.queue.then(async () =>
      this.pushAll(inputs, await verdicts),
    );
    // The caller gets the failure through `run`; the queue only needs to move on.
    this.queue = run.catch(() => undefined);
    return run;
  }

  /**
   * The scopes a persona may read, for `hello`. Circle membership is not modelled yet,
   * so a Circle counts when the persona was granted a role in it or wrote to it.
   */
  async scopesFor(persona: Hex): Promise<string[]> {
    const circles = await this.storage.circlesOf(persona, EVENT.roleGranted);
    return ["order", `persona:${persona}`, ...circles];
  }

  async pull(scope: string, cursor: string | null): Promise<PullPage> {
    const after = cursor === null ? 0 : Number(cursor);
    if (!Number.isSafeInteger(after) || after < 0) {
      throw new Error(`cursor ${cursor} is not a position in this Keep`);
    }
    const rows = await this.storage.page(scope, after, PAGE_SIZE + 1);
    const page = rows.slice(0, PAGE_SIZE);
    return {
      events: page.map((row) => JSON.parse(row.body)),
      cursor: String(page.at(-1)?.seq ?? after),
      more: rows.length > PAGE_SIZE,
      lineage: this.lineage,
    };
  }

  private async pushAll(
    inputs: readonly unknown[],
    verdicts: readonly Checked[],
  ): Promise<PushOutcome[]> {
    if (verdicts.length !== inputs.length) {
      throw new Error(
        `${verdicts.length} verdicts for ${inputs.length} events`,
      );
    }
    const arrivals = new Map<string, string>();
    const outcomes: PushOutcome[] = [];
    for (const [n, input] of inputs.entries()) {
      const checked = verdicts[n];
      if (checked === undefined) throw new Error(`no verdict for event ${n}`);
      outcomes.push(await this.pushOne(input, checked, arrivals));
    }
    for (const [scope, cursor] of arrivals) {
      for (const listener of this.listeners) listener({ scope, cursor });
    }
    return outcomes;
  }

  private async pushOne(
    input: unknown,
    checked: Checked,
    arrivals: Map<string, string>,
  ): Promise<PushOutcome> {
    if (checked.kind === "rejected") {
      return { id: idOf(input), status: "rejected", reason: checked.reason };
    }
    // Verified (or of an unknown version) already; this only reads its shape.
    const event = parseEvent(input);
    if (event === null) {
      return {
        id: idOf(input),
        status: "rejected",
        reason: "envelope_version",
      };
    }
    if (await this.storage.has(event.id)) {
      return { id: event.id, status: "duplicate" };
    }
    const refusal = await this.refusal(event);
    if (refusal !== null)
      return { id: event.id, status: "rejected", reason: refusal };
    const seq = await this.storage.insert({
      id: event.id,
      scope: event.header.scope,
      type: event.header.type,
      entity: event.header.entity,
      author: event.header.author,
      body: JSON.stringify(event),
    });
    arrivals.set(event.header.scope, String(seq));
    return { id: event.id, status: "accepted" };
  }

  /**
   * Reduces only what can decide this event: its own entity and the scope's role
   * and redaction events. Reducing the whole scope per event was quadratic.
   */
  private async refusal(event: SignedEvent): Promise<string | null> {
    const { scope, entity } = event.header;
    const relevant = (
      await this.storage.relevant(scope, entity, AUTHORITY_TYPES)
    ).map((body) => {
      const stored = parseEvent(JSON.parse(body));
      if (stored === null) throw new Error("a stored event is corrupt");
      return stored;
    });
    const reason = reduceEvents([...relevant, event], this.root).skipped[
      event.id
    ];
    return reason !== undefined && REFUSED.has(reason) ? reason : null;
  }
}
