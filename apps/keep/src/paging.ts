// Pages of a scope's log by position, shared by pulls and the audit log.
import type { KeepStorage, Positioned } from "./storage/keep-storage.ts";

export const PAGE_SIZE = 500;

export type Page = { rows: Positioned[]; cursor: string; more: boolean };

/** The rows after `cursor`; the returned cursor moves past every row read. */
export async function pageAt(
  storage: KeepStorage,
  scope: string,
  cursor: string | null,
): Promise<Page> {
  const after = cursor === null ? 0 : Number(cursor);
  if (!Number.isSafeInteger(after) || after < 0) {
    throw new Error(`cursor ${cursor} is not a position in this Keep`);
  }
  const rows = await storage.page(scope, after, PAGE_SIZE + 1);
  const page = rows.slice(0, PAGE_SIZE);
  return {
    rows: page,
    cursor: String(page.at(-1)?.seq ?? after),
    more: rows.length > PAGE_SIZE,
  };
}
