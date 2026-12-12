// The push registrations of PostgreSQL Keep storage (ADR-029, decision 5), apart for
// the file's size.
import { text } from "@gallants/store";
import type postgres from "postgres";
import type { KeepStorage } from "./keep-storage.ts";

export const PUSH_SCHEMA = `create table if not exists keep_push_devices (
   device text not null, persona text not null, body text not null,
   filed bigserial, primary key (device, persona)
 )`;

type Push = Pick<
  KeepStorage,
  "putPushDevice" | "removePushDevice" | "pushDevices"
>;

export function postgresPush(sql: postgres.Sql): Push {
  return {
    putPushDevice: async (device, persona, body) => {
      await sql`insert into keep_push_devices (device, persona, body)
        values (${device}, ${persona}, ${body})
        on conflict (device, persona) do update set body = excluded.body`;
    },
    removePushDevice: async (device, persona) => {
      await sql`delete from keep_push_devices
        where device = ${device} and persona = ${persona}`;
    },
    pushDevices: async () =>
      (
        await sql`select device, persona, body from keep_push_devices
          order by filed`
      ).map((row) => ({
        device: text(row, "device"),
        persona: text(row, "persona"),
        body: text(row, "body"),
      })),
  };
}
