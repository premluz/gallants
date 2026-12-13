// Circle administration on the device (ADR-028, decisions 9 to 11): a Steward edits
// the Charter, invites a list of people with one code, declines and removes members,
// and grants roles; each member's record keeps roles and sanctions. Everything reaches
// other devices through a sync. Everyone here is invented.
import { retentionDaysOf } from "@gallants/protocol";
import { CIRCLE } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import {
  type Device,
  member,
  registered,
  relay,
} from "../dispatch/testing/relay.ts";
import { SettingsError } from "./charterSettings.ts";

const statusOf = async (steward: Device, persona: string) =>
  (await steward.view()).members.find((m) => m.persona === persona)?.status;

test("a Steward's settings reach members; nothing changed is refused", async () => {
  const steward = await member("Alda", ["steward"]);
  const gallant = await member("Bran", ["gallant"]);
  await steward.admin.settings(CIRCLE, {
    name: "Invented Chapter of Millbrook",
    squires_post: "yes",
    intake: "",
    retention_days: "60",
  });
  relay([steward, gallant]);
  const { charter } = await gallant.view();
  expect(charter).toMatchObject({
    name: "Invented Chapter of Millbrook",
    squires_post: "yes",
  });
  expect(retentionDaysOf(charter)).toBe(60);
  await expect(
    steward.admin.settings(CIRCLE, { retention_days: "7" }),
  ).rejects.toThrow("retention_days cannot be 7");
  await expect(
    steward.admin.settings(CIRCLE, { squires_post: "yes" }),
  ).rejects.toThrow(SettingsError);
  await expect(
    steward.admin.settings(CIRCLE, { join: "whoever" }),
  ).rejects.toThrow("join cannot be whoever");
  await expect(gallant.admin.settings(CIRCLE, { rules: "x" })).rejects.toThrow(
    "manage_members",
  );
});

test("one invite admits as many as it says; the next join waits", async () => {
  const steward = await member("Alda", ["steward"]);
  await steward.admin.settings(CIRCLE, { join: "invite" });
  const code = await steward.circles.invite(CIRCLE, 2);
  const joiners = await Promise.all(
    ["Cato", "Dara", "Edda"].map((alias) => registered(alias)),
  );
  for (const joiner of joiners) {
    relay([steward, ...joiners]);
    await joiner.circles.join(code, "named");
  }
  relay([steward, ...joiners]);
  const statuses = await Promise.all(
    joiners.map((joiner) => statusOf(steward, joiner.me)),
  );
  expect(statuses.sort()).toEqual(["member", "member", "requested"]);
  await expect(steward.circles.invite(CIRCLE, 501)).rejects.toThrow("1 to 500");
});

test("a Steward declines a request and removes a member", async () => {
  const steward = await member("Alda", ["steward"]);
  const gallant = await member("Bran", ["gallant"]);
  // A used invite leaves the next join waiting; a join by Circle code could sort
  // before the Charter it cannot read (Q-027).
  await steward.admin.settings(CIRCLE, { join: "invite" });
  const code = await steward.circles.invite(CIRCLE, 1);
  const first = await registered("Dara");
  const asking = await registered("Cato");
  await first.circles.join(code, "named");
  relay([steward, gallant, first, asking]);
  await asking.circles.join(code, "named");
  relay([steward, gallant, first, asking]);
  // The two joins are concurrent: whichever sorts second waits.
  const [firstStatus, askingStatus] = await Promise.all(
    [first, asking].map((joiner) => statusOf(steward, joiner.me)),
  );
  expect([firstStatus, askingStatus].sort()).toEqual(["member", "requested"]);
  const declined = firstStatus === "requested" ? first : asking;
  await steward.admin.remove(CIRCLE, declined.me);
  await steward.admin.remove(CIRCLE, gallant.me);
  relay([steward, gallant, first, asking]);
  expect(await statusOf(steward, declined.me)).toBe("gone");
  expect(await statusOf(steward, gallant.me)).toBe("gone");
});

test("roles granted and revoked stay on the member's record", async () => {
  const steward = await member("Alda", ["steward"]);
  const gallant = await member("Bran", ["gallant"]);
  relay([steward, gallant]);
  await steward.circles.grant(CIRCLE, gallant.me, "warden");
  const warden = (await steward.view()).grants.find(
    (g) => g.grantee === gallant.me && g.role === "warden",
  );
  if (warden === undefined) throw new Error("no Warden grant");
  await steward.circles.revoke(CIRCLE, warden.id);
  const records = (await steward.view()).records.filter(
    (r) => r.persona === gallant.me,
  );
  expect(records).toContainEqual({
    persona: gallant.me,
    kind: "role",
    role: "warden",
    ended: true,
  });
});
