// Stands in for a Keep between test devices: each is handed the Circle's events its
// persona may read (SPEC-003) and no others, as a sync would hand them.
import {
  attendeesOf,
  canRead,
  EVENT,
  generateRootSecret,
  type Hex,
  namesParticipants,
  participantsOf,
  reduceEvents,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { CIRCLE, entityId, makeEvent, ROOT } from "@gallants/protocol/testing";
import { service } from "../../account/testing/fakes.ts";
import { circleCode } from "../../circles/circleEvents.ts";
import { CELL, SEED } from "../../reports/testing/chapterSeed.ts";

export type Device = Awaited<ReturnType<typeof member>>;

const GRANT_LAMPORT = 5;
const LEVEL = "capable" as const;

/** A device with both personas and the Order's events, in no Circle yet. */
export async function registered(alias: string) {
  const device = service();
  await device.accounts.create(generateRootSecret());
  const profile = { alias, craft: "shopping", level: LEVEL, cell: CELL };
  await device.accounts.saveFirstProfile("masked", profile);
  const account = await device.accounts.saveFirstProfile("named", profile);
  device.events.push(...SEED);
  return { ...device, me: account.named.key };
}

/** A device whose named persona joined the seeded Chapter, with a card and roles. */
export async function member(alias: string, roles: readonly string[] = []) {
  const { me, ...device } = await registered(alias);
  await device.circles.join(circleCode("chapter", ROOT.publicKey), "named");
  for (const role of roles) {
    device.events.push(
      makeEvent({
        type: EVENT.roleGranted,
        by: ROOT,
        entity: entityId(`${role}-${alias}`),
        lamport: GRANT_LAMPORT,
        fields: { grantee: me, role },
      }),
    );
  }
  await device.roster.syncCards();
  return { ...device, me, view: () => device.circles.view(CIRCLE) };
}

type Holder = { me: Hex; events: SignedEvent[] };

/** `extra` are events that reached the Keep from no device here, such as a Visitor's. */
export function relay(
  devices: readonly Holder[],
  extra: readonly SignedEvent[] = [],
  scope: string = CIRCLE,
): void {
  const all = new Map<string, SignedEvent>();
  for (const event of [...devices.flatMap((d) => d.events), ...extra]) {
    if (event.header.scope === scope) all.set(event.id, event);
  }
  const log = [...all.values()];
  const readers = scopeReaders(log, scope, ROOT.publicKey);
  const named = (event: SignedEvent) =>
    namesParticipants(event.header.visibility)
      ? participantsOf(
          log.filter((e) => e.header.entity === event.header.entity),
        )
      : new Set<string>();
  const quests = reduceEvents(log, ROOT.publicKey).quests;
  const attendees = (event: SignedEvent) =>
    attendeesOf(quests, event.header.entity);
  for (const device of devices) {
    const held = new Set(device.events.map((event) => event.id));
    for (const event of log) {
      if (held.has(event.id)) continue;
      if (canRead(event, device.me, readers, named(event), attendees(event))) {
        device.events.push(event);
      }
    }
  }
}
