import {
  type Hex,
  inlineVerifier,
  type Readers,
  type ScopeState,
  type SignedEvent,
  type Verifier,
} from "@gallants/protocol";
import { followLineage } from "./lineage.ts";
import { cursorFor, discard, ingest, recordLocal } from "./log.ts";
import { drainOutbox, makeDue } from "./outbox.ts";
import {
  circlesJoinedBy,
  countEntity,
  countEvents,
  type EntityHead,
  entityHead,
  rejectedScopes,
} from "./queries.ts";
import { ReadModels } from "./read-models.ts";
import { migrate } from "./schema.ts";
import type { SqlDriver } from "./sql.ts";
import { isPending, type SyncStatus, syncStatus } from "./status.ts";
import {
  asError,
  type Pass,
  type SyncReport,
  withoutRestart,
} from "./sync-report.ts";
import type { KeepTransport } from "./wire.ts";

export type { SyncReport };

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

  /** Who may read the scope and who holds which role in it now (ADR-020). */
  readers(scope: string): Readers {
    return this.models.readers(scope);
  }

  /** The Circles `author` has asked to join, which its sessions follow. */
  circlesJoinedBy(author: Hex): string[] {
    return circlesJoinedBy(this.db, author);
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
    return countEvents(this.db, scope, type);
  }

  countEntity(entity: string): number {
    return countEntity(this.db, entity);
  }

  /** What the next event this author writes for its single entity of `type` needs. */
  head(scope: string, type: string, author: Hex): EntityHead {
    return entityHead(this.db, { scope, type, author });
  }

  /** Ends the wait of postponed events, for a sync the member or the network asked for. */
  retryNow(): void {
    makeDue(this.db);
  }

  /**
   * Push first so the Keep sees this device's changes, then pull. When the Keep turns
   * out to have been restored, a second pass pushes what was queued again and pulls
   * from the start. `pull` defaults to `scopes`; a Circle the persona asked to join
   * is pushed to before the Keep lets it read there.
   */
  async sync(
    transport: KeepTransport,
    scopes: readonly string[],
    pull: readonly string[] = scopes,
  ): Promise<SyncReport> {
    const first = await this.syncPass(transport, scopes, pull);
    if (!first.restart) return withoutRestart(first);
    const second = await this.syncPass(transport, scopes, pull);
    return { ...withoutRestart(second), replayed: first.replayed };
  }

  private async syncPass(
    transport: KeepTransport,
    scopes: readonly string[],
    pull: readonly string[],
  ): Promise<Pass> {
    const pushed = await drainOutbox(this.db, transport, scopes, this.now);
    this.models.invalidate(rejectedScopes(this.db));
    const report: Pass = {
      pushed,
      pulled: [],
      failed: pushed.failed,
      replayed: 0,
      restart: false,
    };
    if (pushed.failed !== null) return report;
    for (const scope of pull) {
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
}
