// What the page may ask of the store worker; storeClient.ts carries it over the worker
// boundary, and the test fakes answer it in memory.
import type { Hex, KeyPair, Listing, SignedEvent } from "@gallants/protocol";
import type { EntityHead, OwnPayload } from "@gallants/store";
import type { AuditView } from "./auditMessages.ts";
import type { ChronicleView } from "./chronicleMessages.ts";
import type { CircleSummary, CircleView } from "./circleMessages.ts";
import type {
  KeepConsoleView,
  KeepStatus,
  OrderQueueView,
} from "./keepMessages.ts";
import type { ProfileView, StoreCall, SyncSummary } from "./messages.ts";
import type { ModerationView } from "./moderationMessages.ts";
import type { NoticesView, PushMethod } from "./noticeMessages.ts";
import type { QuestsView } from "./questMessages.ts";
import type { SkillsView } from "./skillMessages.ts";

export type SyncRequest = Omit<Extract<StoreCall, { kind: "sync" }>, "kind">;

export interface StoreClient {
  /** REQ-046: kept on the device at once; syncing to a Keep comes later. */
  record(event: SignedEvent): Promise<void>;
  profile(scope: string, persona: Hex): Promise<ProfileView | null>;
  /** The Order's skill list as this device holds it; empty before the first sync. */
  skills(): Promise<SkillsView>;
  /** What the next event `author` writes for its entity of `type` needs. */
  head(scope: string, type: string, author: Hex): Promise<EntityHead>;
  /** The Circles `persona` asked to join, as this device holds them. */
  circles(persona: Hex): Promise<CircleSummary[]>;
  /** Circles the persona never joined where a Summons names them. */
  summoned(persona: Hex): Promise<string[]>;
  /** The founding keys of the Chapters the Order recognizes, as this device holds them. */
  chapters(): Promise<Hex[]>;
  /** The Order's and these personas' Circles' Chronicle (ADR-025). */
  chronicle(personas: readonly Hex[]): Promise<ChronicleView>;
  /** Quests and Musters in these personas' Circles (ADR-026). */
  quests(personas: readonly Hex[]): Promise<QuestsView>;
  /** The queue, sanctions and removals in these personas' Circles (ADR-028). */
  moderation(personas: readonly Hex[]): Promise<ModerationView>;
  /** Audit logs and overviews where these personas hold `view_audit_log` (ADR-028). */
  audit(personas: readonly Hex[]): Promise<AuditView>;
  /** Pages one Circle's log from the Keep as `identity`; returns headers kept. */
  syncAudit(keep: string, identity: KeyPair, scope: string): Promise<number>;
  /** The Circle as newline-delimited JSON (ADR-028, decision 12). */
  exportCircle(scope: string): Promise<string>;
  /** The Order as a holder of `manage_order` among these personas sees it (ADR-028). */
  keepConsole(personas: readonly Hex[]): Promise<KeepConsoleView>;
  /** The Order's Reports as a Warden of the Order among these personas holds them. */
  orderQueue(personas: readonly Hex[]): Promise<OrderQueueView>;
  /** The Keep's `GET /keep/status` as `identity`, which must hold `manage_order`. */
  keepStatus(keep: string, identity: KeyPair): Promise<KeepStatus>;
  /** The Keep's `GET /quests` as `identity`, with the address's filters. */
  searchKeep(
    keep: string,
    identity: KeyPair,
    query: URLSearchParams,
  ): Promise<Listing[]>;
  /** A Chronicle image made here, base64 under its SHA-256, uploaded on the next sync. */
  keepImage(name: Hex, data: string): Promise<void>;
  /** From the device, else fetched from the Keep as `identity` and kept; null if neither. */
  image(name: Hex, keep: string, identity: KeyPair): Promise<string | null>;
  /** These personas' notifications, derived from what the device holds (ADR-029). */
  notices(personas: readonly Hex[]): Promise<NoticesView>;
  readNotices(keys: readonly string[]): Promise<void>;
  /** The Keep's push routes as `identity`; the caller checks what comes back. */
  pushDevice(
    keep: string,
    identity: KeyPair,
    how: {
      method: PushMethod;
      path: string;
      body: Record<string, unknown> | null;
    },
  ): Promise<unknown>;
  circle(scope: string): Promise<CircleView>;
  /**
   * One push-then-pull with the Keep, saying hello as `identity`. A Keep that cannot
   * be reached is reported in the summary, not thrown: the outbox keeps the events.
   */
  sync(request: SyncRequest): Promise<SyncSummary>;
  /** What account deletion redacts for this persona (ADR-034, decision 1). */
  ownPayloads(author: Hex): Promise<OwnPayload[]>;
  /** Closes the store and deletes its file from the device; nothing can follow it. */
  wipe(): Promise<void>;
  close(): Promise<void>;
}
