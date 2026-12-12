// Whom the Keep wakes (ADR-029, decision 5): registered personas who may read an
// accepted event, did not author it, are its audience and listed its type; and the
// audiences of the clocked types at a given time. Sending is the herald's.
import {
  CLOCKED_TYPES,
  clockedFor,
  foundingKeyOf,
  type Hex,
  isAddressedTo,
  type NotificationType,
  notificationTypeOf,
  type SignedEvent,
} from "@gallants/protocol";
import type { CircleRules } from "../circleRules.ts";
import type { KeepStorage } from "../storage/keep-storage.ts";
import {
  type PushDevice,
  parseRegistration,
  type Registration,
} from "./devices.ts";
import { type ScopeView, viewCache } from "./scopeView.ts";

/** One wake owed to one registration; `key` is the notification's (decision 1). */
export type Due = { device: PushDevice; type: NotificationType; key: string };

type Clocked = ReadonlySet<NotificationType>;
const CLOCKED: Clocked = new Set(CLOCKED_TYPES);

export class WakeDesk {
  private readonly storage: KeepStorage;
  private readonly rules: CircleRules;
  private readonly root: Hex;

  constructor(storage: KeepStorage, rules: CircleRules, root: Hex) {
    this.storage = storage;
    this.rules = rules;
    this.root = root;
  }

  register(persona: Hex, registration: Registration): Promise<void> {
    const body = JSON.stringify(registration);
    return this.storage.putPushDevice(registration.device, persona, body);
  }

  unregister(device: string, persona: Hex): Promise<void> {
    return this.storage.removePushDevice(device, persona);
  }

  /** A filed registration that no longer parses is a broken database: fail loud. */
  async devices(): Promise<PushDevice[]> {
    return (await this.storage.pushDevices()).map((row) => ({
      ...parseRegistration(JSON.parse(row.body)),
      persona: row.persona,
    }));
  }

  /** The wakes owed for events the Keep just accepted. */
  async forEvents(events: readonly SignedEvent[]): Promise<Due[]> {
    const devices = await this.devices();
    const view = viewCache(this.storage, this.root);
    const dues: Due[] = [];
    for (const event of events) {
      const type = notificationTypeOf(event);
      if (type === null) continue;
      const listed = devices.filter(
        (d) => d.types.includes(type) && d.persona !== event.header.author,
      );
      if (listed.length === 0) continue;
      const scope = await view(event.header.scope);
      for (const device of listed) {
        if (await this.owes(scope, type, event, device.persona)) {
          dues.push({ device, type, key: `${type}:${event.id}` });
        }
      }
    }
    return dues;
  }

  /** The clocked wakes due at `now` in every Circle each persona may pull. */
  async forClock(
    now: number,
    scopesFor: (persona: Hex) => Promise<string[]>,
  ): Promise<Due[]> {
    const devices = (await this.devices()).filter((d) =>
      d.types.some((type) => CLOCKED.has(type)),
    );
    const view = viewCache(this.storage, this.root);
    const dues: Due[] = [];
    for (const device of devices) {
      const circles = (await scopesFor(device.persona)).filter(
        (scope) => foundingKeyOf(scope) !== null,
      );
      for (const scope of circles) {
        const { state, addressee } = await view(scope);
        const to = addressee(device.persona);
        for (const due of clockedFor({ scope, state, to, now })) {
          if (!device.types.includes(due.type)) continue;
          dues.push({ device, type: due.type, key: `${scope}:${due.key}` });
        }
      }
    }
    return dues;
  }

  private async owes(
    view: ScopeView,
    type: NotificationType,
    event: SignedEvent,
    persona: Hex,
  ): Promise<boolean> {
    const to = view.addressee(persona);
    if (!isAddressedTo(type, event, view.state, to, view.byId)) return false;
    const body = JSON.stringify(event);
    const shown = await this.rules.visible(
      event.header.scope,
      persona,
      [body],
      false,
    );
    return shown.length === 1;
  }
}
