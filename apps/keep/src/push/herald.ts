// Sends the wakes the desk finds (ADR-029, decisions 5 and 6): at once for accepted
// events, every minute for the clocked types, at most one per device per 30 seconds.
// A lost wake loses nothing, as the device derives every notification on open.
import { type Hex, URGENCY } from "@gallants/protocol";
import type { Arrival } from "../arrivals.ts";
import type { Keep } from "../keep.ts";
import type { PushDevice } from "./devices.ts";
import { type Sender, wakeOf } from "./senders.ts";
import type { Due, WakeDesk } from "./wakeDesk.ts";

export const HERALD = { coalesceMs: 30_000, clockMs: 60_000 };

/** What a device was last sent, and what waits for its window to end. */
type Slot = { last: number; held: Due[]; timer: NodeJS.Timeout | null };

/** What the herald asks of the desk; narrow, so tests can stand in for it. */
export type Desk = Pick<
  WakeDesk,
  "forEvents" | "forClock" | "devices" | "unregister"
>;

export type HeraldSetup = {
  desk: Desk;
  senders: readonly Sender[];
  now: () => number;
  log: (line: string) => void;
  scopesFor: (persona: Hex) => Promise<string[]>;
};

/** The held wake to send: a high-urgency type first, then the newest. */
function pick(held: readonly Due[]): Due | undefined {
  const high = held.filter((due) => URGENCY[due.type] === "high");
  return (high.length > 0 ? high : held).at(-1);
}

export class Herald {
  private readonly setup: HeraldSetup;
  private readonly slots = new Map<string, Slot>();
  /** Clocked notifications already woken for, by device and key, while still due. */
  private clocked = new Set<string>();

  constructor(setup: HeraldSetup) {
    this.setup = setup;
  }

  /** Listens to the Keep and starts the clock; the returned function stops both. */
  start(onArrival: (listener: (arrival: Arrival) => void) => () => void) {
    const unlisten = onArrival(({ events }) => {
      this.run("event wakes", () => this.setup.desk.forEvents(events));
    });
    const clock = setInterval(() => this.tick(), HERALD.clockMs);
    clock.unref();
    return () => {
      unlisten();
      clearInterval(clock);
      for (const slot of this.slots.values()) {
        if (slot.timer !== null) clearTimeout(slot.timer);
      }
    };
  }

  /** One pass of the clock; public so tests need not wait a minute. */
  tick(): Promise<void> {
    const { desk, now, scopesFor } = this.setup;
    return this.run("clocked wakes", async () => {
      const dues = await desk.forClock(now(), scopesFor);
      const keyOf = (due: Due) =>
        `${due.device.device}:${due.device.persona}:${due.key}`;
      const fresh = dues.filter((due) => !this.clocked.has(keyOf(due)));
      this.clocked = new Set(dues.map(keyOf));
      return fresh;
    });
  }

  /** Listeners and timers must not throw: a failure is logged with its context. */
  private run(what: string, find: () => Promise<Due[]>): Promise<void> {
    return find()
      .then((dues) => {
        for (const due of dues) this.wake(due);
      })
      .catch((error: unknown) => this.failed(what, error));
  }

  private wake(due: Due): void {
    const id = due.device.device;
    const slot = this.slots.get(id);
    const now = this.setup.now();
    if (slot === undefined || now - slot.last >= HERALD.coalesceMs) {
      this.slots.set(id, { last: now, held: [], timer: null });
      this.send(due);
      return;
    }
    slot.held.push(due);
    if (slot.timer !== null) return;
    const wait = slot.last + HERALD.coalesceMs - now;
    slot.timer = setTimeout(() => this.release(id), wait);
    slot.timer.unref();
  }

  private release(id: string): void {
    const slot = this.slots.get(id);
    if (slot === undefined) return;
    const due = pick(slot.held);
    this.slots.set(id, { last: this.setup.now(), held: [], timer: null });
    if (due !== undefined) this.send(due);
  }

  private send(due: Due): void {
    const { device, type } = due;
    const sender = this.setup.senders.find(
      (s) => s.platform === device.platform,
    );
    // A platform the host configured no sender for is off (decision 8).
    if (sender === undefined) return;
    sender
      .send(device, wakeOf(type), URGENCY[type])
      .then((delivery) =>
        delivery === "gone" ? this.forget(device) : undefined,
      )
      .catch((error: unknown) => this.failed(`waking ${device.device}`, error));
  }

  /** The platform no longer knows the device, for any persona registered on it. */
  private async forget(device: PushDevice): Promise<void> {
    const { desk, log } = this.setup;
    const held = await desk.devices();
    for (const each of held.filter((d) => d.device === device.device)) {
      await desk.unregister(each.device, each.persona);
    }
    log(`push device ${device.device} is gone; its registrations were removed`);
  }

  private failed(what: string, error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    this.setup.log(`${what} failed: ${message}`);
  }
}

/** A herald on the Keep with the configured senders; the result stops it. */
export function heraldOn(
  keep: Keep,
  setup: Pick<HeraldSetup, "senders" | "now" | "log"> & {
    onHerald?: (herald: Herald) => void;
  },
): () => void {
  const { senders, now, log } = setup;
  const scopesFor = (persona: Hex) => keep.scopesFor(persona);
  const herald = new Herald({ desk: keep.wakes, senders, now, log, scopesFor });
  setup.onHerald?.(herald);
  return herald.start((listener) => keep.onArrival(listener));
}
