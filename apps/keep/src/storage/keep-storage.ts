import type { Erasure } from "@gallants/protocol";

/** One accepted event as the Keep files it; `body` is the signed event as JSON. */
export type StoredEvent = {
  id: string;
  scope: string;
  type: string;
  entity: string;
  author: string;
  body: string;
};

/** A position in a scope (the cursor) and the event stored there. */
export type Positioned = { seq: number; body: string };

/**
 * Where a Keep keeps its events: SQLite for tests and small hosts, PostgreSQL for the
 * Compose stack (ADR-007). The Keep serializes its own pushes, so a check followed by
 * an insert is never interleaved with another push from the same process.
 */
export interface KeepStorage {
  migrate(): Promise<void>;
  /**
   * This database's lineage: random at creation, replaced by every restore, so devices
   * can tell that positions they hold may no longer exist here (Q-015 default).
   */
  lineage(): Promise<string>;
  has(id: string): Promise<boolean>;
  /** Bodies of the scope's events on `entity` or of one of `types`, oldest first. */
  relevant(
    scope: string,
    entity: string,
    types: readonly string[],
  ): Promise<string[]>;
  /** Files the event and returns its position in the scope. */
  insert(event: StoredEvent): Promise<number>;
  page(scope: string, after: number, limit: number): Promise<Positioned[]>;
  /** A recovery bundle's signed write as JSON (ADR-018); null when none is filed. */
  bundle(locator: string): Promise<string | null>;
  /** Files the bundle under its locator, replacing what was there. */
  putBundle(locator: string, body: string): Promise<void>;
  removeBundle(locator: string): Promise<void>;
  /** Circles the persona wrote to or was granted a role in (`grantType` events). */
  circlesOf(persona: string, grantType: string): Promise<string[]>;
  /** Whether the persona signed an event of this type in the scope. */
  wrote(scope: string, author: string, type: string): Promise<boolean>;
  /** Circles holding an event of one of these types. */
  circlesWith(types: readonly string[]): Promise<string[]>;
  /** Circles where an event of this type names the key in the payload field. */
  circlesNaming(key: string, type: string, field: string): Promise<string[]>;
  /** Whether an event of this type in the scope names the key in the payload field. */
  names(
    scope: string,
    key: string,
    type: string,
    field: string,
  ): Promise<boolean>;
  /** An image filed under its SHA-256, as base64 (ADR-025, decision 9); null if none. */
  media(name: string): Promise<string | null>;
  /** Files an image at `storedAt`; filing one already held changes nothing. */
  putMedia(name: string, data: string, storedAt: number): Promise<void>;
  /** Records that an accepted event cites these images. */
  cite(event: Signer, names: readonly string[]): Promise<void>;
  /**
   * Forgets what an event cited when `by` wrote it in that scope, as only the
   * author's redaction counts (ADR-009), and returns those images' names.
   */
  uncite(event: string, by: Signer): Promise<string[]>;
  /** The stored events that cite the image. */
  citing(name: string): Promise<Citation[]>;
  /** Drops the named images, or with `null` those filed before `before`, if uncited. */
  dropUncited(names: readonly string[] | null, before: number): Promise<void>;
  /** A redaction's erasure (ADR-009), kept so a target arriving later is filed erased. */
  noteErasure(erasure: Erasure): Promise<void>;
  /** The noted erasures naming this event, whoever signed them. */
  erasuresOf(id: string): Promise<Erasure[]>;
  stored(id: string): Promise<StoredEvent | null>;
  /** Replaces an event's body with its erased form; the position stays. */
  rewrite(id: string, body: string): Promise<void>;
  /** The Chapter an assist agreement named, kept past the agreement's erasure. */
  noteAgreement(
    fellowship: string,
    event: string,
    chapter: string,
  ): Promise<void>;
  /** Every Chapter an agreement in the Fellowship ever named, ended ones included. */
  agreedChapters(fellowship: string): Promise<string[]>;
  /** Every Fellowship whose agreement ever named the Chapter, ended ones included. */
  assistingFellowships(chapter: string): Promise<string[]>;
  /** Records the first time each event was served to the persona (ADR-028, 8). */
  noteDeliveries(
    persona: string,
    events: readonly string[],
    at: number,
  ): Promise<void>;
  /** First deliveries of these events, by event then time. */
  deliveriesOf(events: readonly string[]): Promise<Delivery[]>;
  /** Per scope, how many events are filed and how many bytes they take. */
  scopeTotals(): Promise<ScopeTotal[]>;
  /** When the host's backup job last recorded a backup; null if it never did. */
  lastBackup(): Promise<number | null>;
  /** Files a device's push registration for the persona, replacing one held. */
  putPushDevice(device: string, persona: string, body: string): Promise<void>;
  removePushDevice(device: string, persona: string): Promise<void>;
  /** Every push registration, oldest device first (ADR-029, decision 5). */
  pushDevices(): Promise<StoredPushDevice[]>;
  /** Lists entities of the scope as retired at `at` (ADR-036); known ones stay. */
  retire(scope: string, entities: readonly string[], at: number): Promise<void>;
  /** The scope's retired entities. */
  retired(scope: string): Promise<string[]>;
  close(): Promise<void>;
}

/** When the Keep first served an event to a persona: operational data, not an event. */
export type Delivery = { event: string; persona: string; at: number };

export type ScopeTotal = { scope: string; events: number; bytes: number };

/** A push registration as filed; `body` is its JSON, checked when it is read. */
export type StoredPushDevice = {
  device: string;
  persona: string;
  body: string;
};

/** The `keep_meta` key the backup job writes, in UTC milliseconds. */
export const LAST_BACKUP_KEY = "last_backup";

/** Who signed an event, and where: what decides whether a redaction counts. */
export type Signer = { id: string; author: string; scope: string };

/** An event that cites an image: where it is and its body, to decide who reads it. */
export type Citation = { scope: string; body: string };
