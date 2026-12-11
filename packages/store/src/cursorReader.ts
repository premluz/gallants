// A Keep serves each persona only what that persona may read (SPEC-003), so a cursor is
// worth only as much as the reader it was pulled for: a page the Keep filtered for one
// persona says nothing about what another may read. When another persona pulls the
// scope, the cursor is dropped and the pull starts over (ADR-025, decision 1).
import type { Hex } from "@gallants/protocol";
import { type SqlDriver, text } from "./sql.ts";

const keyOf = (keep: string, scope: string) => `cursor_reader|${keep}|${scope}`;

export function claimCursor(
  db: SqlDriver,
  keep: string,
  scope: string,
  persona: Hex,
): void {
  const key = keyOf(keep, scope);
  const [row] = db.all("select value from meta where key = ?", [key]);
  // A cursor of unknown reader (kept before this rule) is not trusted either.
  if (row !== undefined && text(row, "value") === persona) return;
  db.transaction(() => {
    db.run("delete from cursors where keep = ? and scope = ?", [keep, scope]);
    db.run(
      "insert into meta (key, value) values (?, ?) on conflict (key) do update set value = excluded.value",
      [key, persona],
    );
  });
}
