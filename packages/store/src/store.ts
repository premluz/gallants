import {
  type Hex,
  inlineVerifier,
  type Readers,
  type ScopeState,
  type SignedEvent,
  type Verifier,
} from "@gallants/protocol";
import { type DeviceAudit, deviceAudit } from "./audit.ts";
import { discard, recordLocal } from "./log.ts";
import {
  cacheMedia,
  keepMedia,
  type MediaItem,
  mediaData,
  mediaSent,
  pendingMedia,
} from "./media.ts";
import { type DeviceNotices, deviceNotices } from "./notices.ts";
import { drainOutbox, makeDue } from "./outbox.ts";
import { type PullDeps, pullScope } from "./pull.ts";
import {
  circlesJoinedBy,
  countEntity,
  countEvents,
  type EntityHead,
  entityHead,
  rejectedScopes,
  scopesHolding,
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
  private readonly deps: PullDeps;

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
    this.deps = { db, models: this.models, verifier, now };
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

  /** Scopes holding an accepted event of this type. */
  scopesHolding(type: string): string[] {
    return scopesHolding(this.db, type);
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
  /** A Chronicle image made here (ADR-025, decision 9), uploaded before the push. */
  keepMedia(name: Hex, data: string): void {
    keepMedia(this.db, name, data);
  }

  cacheMedia(name: Hex, data: string): void {
    cacheMedia(this.db, name, data);
  }

  media(name: Hex): string | null {
    return mediaData(this.db, name);
  }

  pendingMedia(): MediaItem[] {
    return pendingMedia(this.db);
  }

  mediaSent(name: Hex): void {
    mediaSent(this.db, name);
  }

  /** The Circles' audit logs and exports (ADR-028, decisions 7 and 12). */
  audit(): DeviceAudit {
    return deviceAudit(this.db, this.now);
  }

  /** Notifications derived from the log, with the baseline and read marks (ADR-029). */
  notices(): DeviceNotices {
    return deviceNotices(this.db, this.models, this.now);
  }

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
        await pullScope(this.deps, transport, scope, scopes, report);
      } catch (error) {
        report.failed = asError(error);
        return report;
      }
      if (report.restart) return report;
    }
    return report;
  }
}
