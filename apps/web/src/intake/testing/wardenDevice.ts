// A member's device in the seeded Chapter, for the intake tests. Everyone is invented.
import { EVENT, generateRootSecret, type ReportForm } from "@gallants/protocol";
import { CIRCLE, entityId, makeEvent, ROOT } from "@gallants/protocol/testing";
import { service } from "../../account/testing/fakes.ts";
import { circleCode } from "../../circles/circleEvents.ts";
import { CELL, SEED } from "../../reports/testing/chapterSeed.ts";

export const FORM: ReportForm = {
  subject: "other",
  craft: "shopping",
  description: "A weekly shop for an invented neighbour",
  place: "4 Invented Lane, Larkmere",
  cell: CELL,
  when: "now",
  contact: "Knock at the green door",
};

/** A device whose named persona joined the seeded Chapter; a Warden when asked. */
export async function member(isWarden: boolean) {
  const device = service();
  await device.accounts.create(generateRootSecret());
  device.events.push(...SEED);
  await device.circles.join(circleCode("chapter", ROOT.publicKey), "named");
  const account = await device.accounts.load();
  if (account === null) throw new Error("the device holds no account");
  const grantee = account.named.key;
  const grant = (role: string) =>
    makeEvent({
      type: EVENT.roleGranted,
      by: ROOT,
      entity: entityId(`intake-${role}`),
      lamport: 5,
      fields: { grantee, role },
    });
  if (isWarden) device.events.push(grant("gallant"), grant("warden"));
  const held = async () => (await device.circles.view(CIRCLE)).reports;
  const one = async (entity: string) => {
    const found = (await held()).find((r) => r.entity === entity);
    if (found === undefined) throw new Error("the Report is not on the device");
    return found;
  };
  return { ...device, me: grantee, held, one };
}
