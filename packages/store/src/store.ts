import {
  type Hex,
  inlineVerifier,
  type ScopeState,
  type SignedEvent,
  type Verifier,
} from "@gallants/protocol";
import { followLineage } from "./lineage.ts";
import {
  cursorFor,
  discard,
  type IngestResult,
  ingest,
  recordLocal,
} from "./log.ts";
import { type DrainResult, drainOutbox, makeDue } from "./outbox.ts";
import { ReadModels } from "./read-models.ts";
import { migrate } from "./schema.ts";
import { integer, type SqlDriver, text } from "./sql.ts";
import { isPending, type SyncStatus, syncStatus } from "./status.ts";
import type { KeepTransport } from "./wire.ts";

export type SyncReport = {
  pushed: DrainResult;
  pulled: IngestResult[];
  /** The first network or Keep error; sync stops there and resumes next time. */
  failed: Error | null;
  /** Events pushed again because the Keep's lineage changed (REQ-058). */
  replayed: number;
};

/** One push-then-pull pass; `restart` asks for another after a lineage change. */
type Pass = SyncReport & { restart: boolean };

function withoutRestart({ restart: _, ...report }: Pass): SyncReport {
  return report;
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/** The device's local store (REQ-045): the log, the outbox, cursors and read models. */
export class LocalStore {
  private readonly db: SqlDriver;
  private readonly models: ReadModels;
  private readonly now: () => number;
  private readonly verifier: Verifier;

  /**
   * `verifier` checks pulled events before they are stored; a pool of workers keeps
   * a large sync off one core (TASK-026). The caller owns it and closes it.
   */
  constructor(
    db: SqlDriver,
    root: Hex,
    now: () => number = Date.now,
    verifier: Verifier = inlineVerifier(),
  ) {
    migrate(db);
    this.db = db;
    this.models = new ReadModels(db, root);
    this.now = now;
    this.verifier = verifier;
  }

  /** REQ-046: applied locally at once; the Keep hears about it on the next sync. */
  record(event: SignedEvent): void {
    recordLocal(this.db, event);
    this.models.invalidate([event.header.scope]);
  }

  readModel(scope: string): ScopeState {
    return this.models.get(scope);
  }

  isPending(id: string): boolean {
    return isPending(this.db, id);
  }

  status(): SyncStatus {
    return syncStatus(this.db);
  }

  discard(id: string): void {
    discard(this.db, id);
  }

  countEvents(scope: string, type?: string): number {
    const [row] =
      type === undefined
        ? this.db.all("select count(*) as n from events where scope = ?", [
            scope,
          ])
        : this.db.all(
            "select count(*) as n from events where scope = ? and type = ?",
            [scope, type],
          );
    return row === undefined ? 0 : integer(row, "n");
  }

  countEntity(entity: string): number {
    const [row] = this.db.all(
      "select count(*) as n from events where entity = ?",
      [entity],
    );
    return row === undefined ? 0 : integer(row, "n");
  }

  /** Ends the wait of postponed events, for a sync the member or the network asked for. */
  retryNow(): void {
    makeDue(this.db);
  }

  /**
   * Push first so the Keep sees this device's changes, then pull every scope. When
   * the Keep turns out to have been restored, a second pass pushes what was queued
   * again and pulls from the start.
   */
  async sync(
    transport: KeepTransport,
    scopes: readonly string[],
  ): Promise<SyncReport> {
    const first = await this.syncPass(transport, scopes);
    if (!first.restart) return withoutRestart(first);
    const second = await this.syncPass(transport, scopes);
    return { ...withoutRestart(second), replayed: first.replayed };
  }

  private async syncPass(
    transport: KeepTransport,
    scopes: readonly string[],
  ): Promise<Pass> {
    const pushed = await drainOutbox(this.db, transport, this.now);
    this.models.invalidate(this.rejectedScopes());
    const report: Pass = {
      pushed,
      pulled: [],
      failed: pushed.failed,
      replayed: 0,
      restart: false,
    };
    if (pushed.failed !== null) return report;
    for (const scope of scopes) {
      try {
        await this.pullScope(transport, scope, scopes, report);
      } catch (error) {
        report.failed = asError(error);
        return report;
      }
      if (report.restart) return report;
    }
    return report;
  }

  private async pullScope(
    transport: KeepTransport,
    scope: string,
    scopes: readonly string[],
    report: Pass,
  ): Promise<void> {
    for (let first = true; ; first = false) {
      const page = await transport.pull(
        scope,
        cursorFor(this.db, transport.keep, scope),
      );
      if (first) {
        const followed = followLineage(
          this.db,
          transport.keep,
          page.lineage,
          scopes,
        );
        if (followed.changed) {
          // The page answered a cursor from the old lineage; start over instead.
          report.replayed = followed.requeued;
          report.restart = true;
          return;
        }
      }
      const verdicts = await this.verifier.check(page.events);
      const { result, touched } = ingest(
        this.db,
        {
          keep: transport.keep,
          scope,
          events: page.events,
          cursor: page.cursor,
          at: this.now(),
        },
        verdicts,
      );
      this.models.invalidate(touched);
      report.pulled.push(result);
      if (!page.more) return;
    }
  }

  private rejectedScopes(): string[] {
    return this.db
      .all("select distinct scope from events where status = 'rejected'")
      .map((row) => text(row, "scope"));
  }
}
