// Chronicle images on the device (ADR-025, decision 9), as base64 under their SHA-256
// name. An image made here is `pending` until the Keep holds it: an event citing an
// image the Keep lacks is refused, so uploads go before the push.
import type { Hex } from "@gallants/protocol";
import { type SqlDriver, text } from "./sql.ts";

export type MediaItem = { name: Hex; data: string };

/** An image made on this device, to upload with the next sync. */
export function keepMedia(db: SqlDriver, name: Hex, data: string): void {
  db.run(
    "insert into media (name, data, status) values (?, ?, 'pending') on conflict (name) do nothing",
    [name, data],
  );
}

/** An image fetched from the Keep: the Keep holds it already. */
export function cacheMedia(db: SqlDriver, name: Hex, data: string): void {
  db.run(
    "insert into media (name, data, status) values (?, ?, 'sent') on conflict (name) do nothing",
    [name, data],
  );
}

export function mediaData(db: SqlDriver, name: Hex): string | null {
  const [row] = db.all("select data from media where name = ?", [name]);
  return row === undefined ? null : text(row, "data");
}

export function pendingMedia(db: SqlDriver): MediaItem[] {
  return db
    .all("select name, data from media where status = 'pending' order by name")
    .map((row) => ({ name: text(row, "name"), data: text(row, "data") }));
}

export function mediaSent(db: SqlDriver, name: Hex): void {
  db.run("update media set status = 'sent' where name = ?", [name]);
}
