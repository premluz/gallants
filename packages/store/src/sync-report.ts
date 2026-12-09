import type { IngestResult } from "./log.ts";
import type { DrainResult } from "./outbox.ts";

export type SyncReport = {
  pushed: DrainResult;
  pulled: IngestResult[];
  /** The first network or Keep error; sync stops there and resumes next time. */
  failed: Error | null;
  /** Events pushed again because the Keep's lineage changed (REQ-058). */
  replayed: number;
};

/** One push-then-pull pass; `restart` asks for another after a lineage change. */
export type Pass = SyncReport & { restart: boolean };

export function withoutRestart({ restart: _, ...report }: Pass): SyncReport {
  return report;
}

export function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
