// A Circle's roster and craft confirmations as the store worker sends them (ADR-023,
// decisions 3 and 4). Parsed like every other answer of the worker.
import { type Hex, isHex256, isVisor, type Visor } from "@gallants/protocol";
import { isRecord } from "./messages.ts";

export type RosterView = {
  persona: Hex;
  visor: Visor;
  isGallant: boolean;
  /** The card's fields; a member who is no Marshal holds no availability of others. */
  fields: { [name: string]: string };
  /** Regulated crafts a Steward confirmed here (REQ-067). */
  confirmed: string[];
  vouches: number;
  deeds: number;
};

/** A standing confirmation; its author withdraws it by its event id. */
export type ConfirmationView = { id: Hex; member: Hex; craft: string; by: Hex };

function fail(what: string): never {
  throw new Error(`store client: the worker sent a malformed ${what}`);
}

function texts(value: unknown, what: string): { [field: string]: string } {
  if (!isRecord(value)) fail(what);
  const out: { [field: string]: string } = {};
  for (const [field, text] of Object.entries(value)) {
    if (typeof text !== "string") fail(`${what} field ${field}`);
    out[field] = text;
  }
  return out;
}

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

export function parseRosterEntry(value: unknown): RosterView {
  if (!isRecord(value)) fail("roster entry");
  const { persona, visor, isGallant, confirmed, vouches, deeds } = value;
  if (!isHex256(persona) || !isVisor(visor)) fail("roster entry");
  if (typeof isGallant !== "boolean") fail("roster entry");
  if (!isCount(vouches) || !isCount(deeds)) fail("roster counts");
  if (!Array.isArray(confirmed)) fail("confirmed crafts");
  return {
    persona,
    visor,
    isGallant,
    fields: texts(value.fields, "card"),
    confirmed: confirmed.map((craft) =>
      typeof craft === "string" ? craft : fail("confirmed craft"),
    ),
    vouches,
    deeds,
  };
}

export function parseConfirmation(value: unknown): ConfirmationView {
  if (!isRecord(value)) fail("confirmation");
  const { id, member, craft, by } = value;
  if (!isHex256(id) || !isHex256(member) || !isHex256(by)) {
    fail("confirmation");
  }
  if (typeof craft !== "string") fail("confirmation");
  return { id, member, craft, by };
}
