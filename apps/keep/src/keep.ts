import {
  type Checked,
  type Hex,
  inlineVerifier,
  parseEvent,
  type Verifier,
} from "@gallants/protocol";
import type { PullPage, PushOutcome } from "@gallants/store";
import { type Arrival, Arrivals } from "./arrivals.ts";
import { AuditDesk } from "./audit.ts";
import { BundleShelf } from "./bundles.ts";
import { CircleRules } from "./circleRules.ts";
import { asFiled, honorErasure } from "./erasure.ts";
import { Chapters } from "./intake/chapters.ts";
import { candidateScopes } from "./listing.ts";
import { MediaShelf } from "./media.ts";
import { pageAt } from "./paging.ts";
import { WakeDesk } from "./push/wakeDesk.ts";
import { idOf } from "./pushInputs.ts";
import { Retention } from "./retention.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

const NO_STAMPS: ReadonlySet<string> = new Set();

/**
 * A minimal Keep for EXP-004 and EXP-005: verifies, de-duplicates and authorizes pushed
 * events, and serves them back per scope in arrival order, on any `KeepStorage`.
 */
export class Keep {
  private readonly storage: KeepStorage;
  readonly rules: CircleRules;
  readonly chapters: Chapters;
  /** Read once: a restore replaces it while the Keep is stopped (restore.sh). */
  private readonly lineage: string;
  private readonly listeners = new Set<(arrival: Arrival) => void>();
  /** Pushes run one after another, so check-then-insert is never interleaved. */
  private queue: Promise<unknown> = Promise.resolve();

  private readonly verifier: Verifier;
  /** Recovery bundles (ADR-018), in the same database so a restore brings them back. */
  readonly bundles: BundleShelf;
  /** The Chronicle's images (ADR-025, decision 9), filed beside the events citing them. */
  readonly media: MediaShelf;
  /** The audit log and the Keep's status (ADR-028, decisions 7, 8 and 13). */
  readonly audit: AuditDesk;
  /** Push registrations and whom to wake (ADR-029, decision 5). */
  readonly wakes: WakeDesk;
  /** The founding key of the Order this Keep serves (ADR-032, decision 4). */
  readonly root: Hex;
  /** Erasure by the clock rule (ADR-034, decision 9). */
  readonly retention: Retention;

  private constructor(
    storage: KeepStorage,
    root: Hex,
    lineage: string,
    verifier: Verifier,
    now: () => number,
  ) {
    this.root = root;
    this.storage = storage;
    this.rules = new CircleRules(storage, root, now);
    this.chapters = new Chapters(storage, root);
    this.lineage = lineage;
    this.verifier = verifier;
    this.bundles = new BundleShelf(storage);
    this.media = new MediaShelf(storage);
    this.audit = new AuditDesk(storage, this.rules.moderation, root);
    this.wakes = new WakeDesk(storage, this.rules, root);
    const isRecognized = (scope: string) => this.rules.isRecognized(scope);
    this.retention = new Retention(storage, root, now, isRecognized);
  }

  /** `verifier` defaults to the calling thread; main.ts passes a VerifierPool. */
  static async open(
    storage: KeepStorage,
    root: Hex,
    verifier: Verifier = inlineVerifier(),
    now: () => number = Date.now,
  ): Promise<Keep> {
    await storage.migrate();
    const lineage = await storage.lineage();
    return new Keep(storage, root, lineage, verifier, now);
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

  /** `stamped` holds ids of Reports the intake gates admitted (ADR-021, decision 9). */
  push(
    inputs: readonly unknown[],
    stamped: ReadonlySet<string> = NO_STAMPS,
  ): Promise<PushOutcome[]> {
    // Verification needs no stored state, so it starts at once, alongside other pushes.
    const verdicts = this.verifier.check(inputs);
    // Marked handled here; a failure still reaches the caller when `run` awaits it.
    verdicts.catch(() => undefined);
    const run = this.queue.then(async () =>
      this.pushAll(inputs, await verdicts, stamped),
    );
    // The caller gets the failure through `run`; the queue only needs to move on.
    this.queue = run.catch(() => undefined);
    return run;
  }

  /**
   * The scopes a persona may pull, for `hello`: a Circle while the persona is a member
   * of it (ADR-020, decision 9), created a Report there (ADR-021, decision 7) or is
   * named as the reporter of one passed on to it (ADR-022, decision 7), and what a
   * Summons or an agreement to assist opens (ADR-023, decision 15).
   */
  async scopesFor(persona: Hex): Promise<string[]> {
    const circles: string[] = [];
    for (const scope of await candidateScopes(this.storage, persona)) {
      if (await this.rules.pulls(scope, persona)) circles.push(scope);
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
    await this.retention.current(scope);
    const page = await pageAt(this.storage, scope, cursor);
    const bodies = page.rows.map((row) => row.body);
    const events = await this.rules.visible(scope, reader, bodies);
    return {
      events,
      cursor: page.cursor,
      more: page.more,
      lineage: this.lineage,
    };
  }

  private async pushAll(
    inputs: readonly unknown[],
    verdicts: readonly Checked[],
    stamped: ReadonlySet<string>,
  ): Promise<PushOutcome[]> {
    if (verdicts.length !== inputs.length) {
      throw new Error(
        `${verdicts.length} verdicts for ${inputs.length} events`,
      );
    }
    const arrivals = new Arrivals();
    const outcomes: PushOutcome[] = [];
    for (const [n, input] of inputs.entries()) {
      const checked = verdicts[n];
      if (checked === undefined) throw new Error(`no verdict for event ${n}`);
      outcomes.push(await this.pushOne(input, checked, arrivals, stamped));
    }
    arrivals.announce(this.listeners);
    return outcomes;
  }

  private async pushOne(
    input: unknown,
    checked: Checked,
    arrivals: Arrivals,
    stamped: ReadonlySet<string>,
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
    const refusal =
      (await this.rules.refusal(event, stamped)) ??
      (await this.media.refusal(event));
    if (refusal !== null)
      return { id: event.id, status: "rejected", reason: refusal };
    const seq = await this.storage.insert({
      id: event.id,
      scope: event.header.scope,
      type: event.header.type,
      entity: event.header.entity,
      author: event.header.author,
      body: JSON.stringify(
        await this.retention.asFiled(await asFiled(this.storage, event)),
      ),
    });
    await honorErasure(this.storage, event);
    await this.media.filed(event);
    arrivals.note(event, seq);
    return { id: event.id, status: "accepted" };
  }
}
