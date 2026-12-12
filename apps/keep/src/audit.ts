// The audit log and the Keep's status (ADR-028, decisions 7, 8 and 13). A Steward is
// served every header of the Circle's scope with its payload withheld, and who was
// first served each restricted event. A Seneschal is served operational figures only:
// no persona key and no payload, and `manage_order` opens no Circle (REQ-131).
import {
  type Action,
  circleScopeOf,
  foundingKeyOf,
  type Hex,
  ORDER_SCOPE,
  ROLES,
  reduceEvents,
  roleAllows,
  type SignedEvent,
  withoutPayload,
} from "@gallants/protocol";
import type { ModerationRules } from "./moderationRules.ts";
import { pageAt } from "./paging.ts";
import { NO_ENTITY, RECOGNITION_TYPES } from "./ruleTables.ts";
import { parseStored } from "./serving.ts";
import type {
  Delivery,
  KeepStorage,
  ScopeTotal,
} from "./storage/keep-storage.ts";

export type AuditPage = {
  headers: SignedEvent[];
  deliveries: Delivery[];
  cursor: string;
  more: boolean;
};

/** What only the server knows: its sessions, refusals and build. */
export type Operations = {
  sessions: number;
  refusals: number;
  /** Null when the process was started without one, as tests are. */
  version: string | null;
  /** The push channels the host configured; empty when push is off. */
  senders: readonly string[];
};

export type HostedCircle = {
  scope: string;
  /** The kind a Seneschal recognized it as; null while it waits. */
  recognized: string | null;
  events: number;
  bytes: number;
};

export type KeepStatus = {
  circles: HostedCircle[];
  sync: { sessions: number; refusals: number };
  /** When the host's backup job last recorded a backup; null reads as unknown. */
  lastBackup: number | null;
  version: string | null;
  /** The push channels configured, by platform (ADR-029, decision 8). */
  push: readonly string[];
};

/** Refused by the table, which the route answers with 403. */
export class NotAllowed extends Error {}

const holdersOf = (action: Action) =>
  ROLES.filter((role) => roleAllows(role, action));

export class AuditDesk {
  private readonly storage: KeepStorage;
  private readonly moderation: ModerationRules;
  private readonly root: Hex;

  constructor(storage: KeepStorage, moderation: ModerationRules, root: Hex) {
    this.storage = storage;
    this.moderation = moderation;
    this.root = root;
  }

  private async demand(scope: string, persona: Hex, action: Action) {
    const readers = await this.moderation.readers(scope);
    const holds = holdersOf(action).some((role) =>
      readers.holds(persona, role),
    );
    if (!holds) {
      throw new NotAllowed(`${action} is not held in ${scope} by this persona`);
    }
  }

  /** A page of the Circle's headers and their first deliveries (decisions 7, 8). */
  async page(
    scope: string,
    cursor: string | null,
    persona: Hex,
  ): Promise<AuditPage> {
    if (foundingKeyOf(scope) === null) {
      throw new NotAllowed(
        `${scope} is not a Circle; only Circles are audited`,
      );
    }
    await this.demand(scope, persona, "view_audit_log");
    const page = await pageAt(this.storage, scope, cursor);
    const headers = page.rows.map((row) =>
      withoutPayload(parseStored(row.body)),
    );
    const ids = headers.map((event) => event.id);
    const deliveries = await this.storage.deliveriesOf(ids);
    return { headers, deliveries, cursor: page.cursor, more: page.more };
  }

  /** The Keep's operational state for a holder of `manage_order` (decision 13). */
  async status(persona: Hex, operations: Operations): Promise<KeepStatus> {
    await this.demand(ORDER_SCOPE, persona, "manage_order");
    const totals = await this.storage.scopeTotals();
    return {
      circles: await this.hosted(totals),
      sync: { sessions: operations.sessions, refusals: operations.refusals },
      lastBackup: await this.storage.lastBackup(),
      version: operations.version,
      push: operations.senders,
    };
  }

  /** Every Circle with events here or a recognition, with what it takes. */
  private async hosted(totals: readonly ScopeTotal[]): Promise<HostedCircle[]> {
    const bodies = await this.storage.relevant(
      ORDER_SCOPE,
      NO_ENTITY,
      RECOGNITION_TYPES,
    );
    const { circles } = reduceEvents(bodies.map(parseStored), this.root);
    const byScope = new Map(totals.map((total) => [total.scope, total]));
    const scopes = new Set([
      ...totals.map((total) => total.scope),
      ...Object.keys(circles).map(circleScopeOf),
    ]);
    return [...scopes].sort().flatMap((scope) => {
      const key = foundingKeyOf(scope);
      if (key === null) return [];
      const total = byScope.get(scope);
      return [
        {
          scope,
          recognized: circles[key]?.kind ?? null,
          events: total?.events ?? 0,
          bytes: total?.bytes ?? 0,
        },
      ];
    });
  }
}
