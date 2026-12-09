import {
  type Checked,
  EVENT,
  type Hex,
  inlineVerifier,
  parseEvent,
  type Verifier,
} from "@gallants/protocol";
import type { PullPage, PushOutcome } from "@gallants/store";
import { BundleShelf } from "./bundles.ts";
import { CircleRules } from "./circleRules.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

export const PAGE_SIZE = 500;

function idOf(input: unknown): string {
  if (typeof input === "object" && input !== null && "id" in input) {
    return typeof input.id === "string" ? input.id : "";
  }
  return "";
}

/** A scope gained events; `cursor` is its newest position (SPEC-005 `subscribe`). */
export type Arrival = { scope: string; cursor: string };

/**
 * A minimal Keep for EXP-004 and EXP-005: verifies, de-duplicates and authorizes pushed
 * events, and serves them back per scope in arrival order, on any `KeepStorage`.
 */
export class Keep {
  private readonly storage: KeepStorage;
  private readonly rules: CircleRules;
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
    this.rules = new CircleRules(storage, root);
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
   * The scopes a persona may read, for `hello`: a Circle only while the persona is a
   * member of it (ADR-020, decision 9). A member has written to it, so the Circles the
   * persona wrote to or holds a role in are the ones to check.
   */
  async scopesFor(persona: Hex): Promise<string[]> {
    const candidates = await this.storage.circlesOf(persona, EVENT.roleGranted);
    const circles: string[] = [];
    for (const scope of candidates) {
      if (await this.rules.isMember(scope, persona)) circles.push(scope);
    }
    return ["order", `persona:${persona}`, ...circles];
  }

  /**
   * A page as `reader` may see it. Events it may not see are left out, and the cursor
   * still moves past them, so paging never stalls on what is hidden.
   */
  async pull(
    scope: string,
    cursor: string | null,
    reader: Hex,
  ): Promise<PullPage> {
    const after = cursor === null ? 0 : Number(cursor);
    if (!Number.isSafeInteger(after) || after < 0) {
      throw new Error(`cursor ${cursor} is not a position in this Keep`);
    }
    const rows = await this.storage.page(scope, after, PAGE_SIZE + 1);
    const page = rows.slice(0, PAGE_SIZE);
    return {
      events: await this.rules.visible(
        scope,
        reader,
        page.map((row) => row.body),
      ),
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
    const refusal = await this.rules.refusal(event);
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
}
