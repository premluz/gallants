import {
  EVENT,
  type Hex,
  ORDER_SCOPE,
  parseEvent,
  reduceEvents,
  type SignedEvent,
} from "@gallants/protocol";
import type { KeepStorage } from "../storage/keep-storage.ts";

const RECOGNITION_TYPES = [
  EVENT.roleGranted,
  EVENT.roleRevoked,
  EVENT.redacted,
  EVENT.circleRecognized,
];

/** What decides a Charter: its events and the grants of those who may set it. */
const CHARTER_TYPES = [
  EVENT.roleGranted,
  EVENT.roleRevoked,
  EVENT.redacted,
  EVENT.membershipJoined,
  EVENT.vouchGiven,
  EVENT.charterSet,
];

const NO_ENTITY = "";
const CELL_SEPARATOR = /\s+/;
export type IntakeMode = "public" | "members";

/** What the public form may know about a Chapter: nothing about its members. */
export type ChapterListing = {
  scope: string;
  name: string;
  intake: IntakeMode;
  /** Empty when the Charter names no emergency number. */
  emergency: string;
};

function parseStored(body: string): SignedEvent {
  const event = parseEvent(JSON.parse(body));
  if (event === null) throw new Error("a stored event is corrupt");
  return event;
}

/** A coarser or finer cell of the same place covers it: one is the other's prefix. */
function covers(area: string, cell: string): boolean {
  return area
    .split(CELL_SEPARATOR)
    .some(
      (part) => part !== "" && (cell.startsWith(part) || part.startsWith(cell)),
    );
}

/** The Chapters this Keep holds, read from their Charters (ADR-021, decision 2). */
export class Chapters {
  private readonly storage: KeepStorage;
  private readonly root: Hex;

  constructor(storage: KeepStorage, root: Hex) {
    this.storage = storage;
    this.root = root;
  }

  private async load(
    scope: string,
    types: readonly string[],
  ): Promise<SignedEvent[]> {
    return (await this.storage.relevant(scope, NO_ENTITY, types)).map(
      parseStored,
    );
  }

  /** Recognized Chapters' founding keys, in the order the Keep learned of them. */
  private async recognized(): Promise<Hex[]> {
    const order = await this.load(ORDER_SCOPE, RECOGNITION_TYPES);
    const { circles } = reduceEvents(order, this.root);
    const keys = order.flatMap((event) => {
      const key = event.payload?.circle;
      return event.header.type === EVENT.circleRecognized &&
        typeof key === "string" &&
        circles[key]?.kind === "chapter"
        ? [key]
        : [];
    });
    return [...new Set(keys)];
  }

  /** Public when the Charter says nothing or something this Keep does not know. */
  async intakeOf(scope: string): Promise<IntakeMode> {
    return (await this.listing(scope)).intake;
  }

  private async listing(
    scope: string,
  ): Promise<ChapterListing & { area: string }> {
    const { charter } = reduceEvents(
      await this.load(scope, CHARTER_TYPES),
      this.root,
    );
    return {
      scope,
      name: charter.name ?? "",
      intake: charter.intake === "members" ? "members" : "public",
      emergency: charter.emergency ?? "",
      area: charter.area ?? "",
    };
  }

  /** Chapters whose Charter area covers the cell, first recognized first. */
  async covering(cell: string): Promise<ChapterListing[]> {
    const found: ChapterListing[] = [];
    for (const key of await this.recognized()) {
      const { area, ...listing } = await this.listing(`circle:${key}`);
      if (covers(area, cell)) found.push(listing);
    }
    return found;
  }
}
