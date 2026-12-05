import type { Hex, ScopeState, SignedEvent } from "@gallants/protocol";
import {
  cursorFor,
  discard,
  type IngestResult,
  ingest,
  recordLocal,
} from "./log.ts";
import { type DrainResult, drainOutbox } from "./outbox.ts";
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
};

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/** The device's local store (REQ-045): the log, the outbox, cursors and read models. */
export class LocalStore {
  private readonly db: SqlDriver;
  private readonly models: ReadModels;
  private readonly now: () => number;

  constructor(db: SqlDriver, root: Hex, now: () => number = Date.now) {
    migrate(db);
    this.db = db;
    this.models = new ReadModels(db, root);
    this.now = now;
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

  /** Push first so the Keep sees this device's changes, then pull every scope. */
  async sync(
    transport: KeepTransport,
    scopes: readonly string[],
  ): Promise<SyncReport> {
    const pushed = await drainOutbox(this.db, transport, this.now);
    this.models.invalidate(this.rejectedScopes());
    const report: SyncReport = { pushed, pulled: [], failed: pushed.failed };
    if (pushed.failed !== null) return report;
    for (const scope of scopes) {
      try {
        await this.pullScope(transport, scope, report);
      } catch (error) {
        report.failed = asError(error);
        return report;
      }
    }
    return report;
  }

  private async pullScope(
    transport: KeepTransport,
    scope: string,
    report: SyncReport,
  ): Promise<void> {
    for (;;) {
      const page = await transport.pull(
        scope,
        cursorFor(this.db, transport.keep, scope),
      );
      const { result, touched } = ingest(this.db, {
        keep: transport.keep,
        scope,
        events: page.events,
        cursor: page.cursor,
        at: this.now(),
      });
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
