// The push registrations of SQLite Keep storage (ADR-029, decision 5), apart for the
// file's size.
import { type SqlDriver, text } from "@gallants/store";
import type { KeepStorage } from "./keep-storage.ts";

export const PUSH_SCHEMA = `create table if not exists keep_push_devices (
   device text not null, persona text not null, body text not null,
   primary key (device, persona)
 )`;

type Push = Pick<
  KeepStorage,
  "putPushDevice" | "removePushDevice" | "pushDevices"
>;

export function sqlitePush(db: SqlDriver): Push {
  return {
    putPushDevice: async (device, persona, body) => {
      db.run(
        "insert into keep_push_devices (device, persona, body) values (?, ?, ?) on conflict (device, persona) do update set body = excluded.body",
        [device, persona, body],
      );
    },
    removePushDevice: async (device, persona) => {
      db.run("delete from keep_push_devices where device = ? and persona = ?", [
        device,
        persona,
      ]);
    },
    pushDevices: async () =>
      db
        .all(
          "select device, persona, body from keep_push_devices order by rowid",
        )
        .map((row) => ({
          device: text(row, "device"),
          persona: text(row, "persona"),
          body: text(row, "body"),
        })),
  };
}
