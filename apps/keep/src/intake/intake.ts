import {
  EVENT,
  normalizeContact,
  parseEvent,
  type Stamp,
} from "@gallants/protocol";
import type { PushOutcome } from "@gallants/store";
import type { Keep } from "../keep.ts";
import { type Challenge, Challenges } from "./challenges.ts";
import type { ChapterListing } from "./chapters.ts";
import {
  type Allowance,
  DEFAULT_ALLOWANCES,
  IntakeLimits,
  type LimitKind,
} from "./limits.ts";

export type IntakeConfig = {
  /** Leading zero bits a stamp must show; about 2^bits hashes on the device. */
  bits: number;
  /** Shown by the form where a Charter names no emergency number (REQ-079). */
  emergency: string;
  allowances: Record<LimitKind, Allowance>;
};

/**
 * 16 bits is about 65,000 hashes: 0.4 s in desktop Chromium, the slowest runtime
 * measured (FACT-049). No phone has been measured yet; an operator sets
 * KEEP_INTAKE_BITS when one has.
 */
export const DEFAULT_INTAKE: IntakeConfig = {
  bits: 16,
  emergency: "",
  allowances: DEFAULT_ALLOWANCES,
};

/** Past this a phone would work for minutes; a typing slip should not close the form. */
export const MAX_STAMP_BITS = 24;

export type Coverage = { chapters: ChapterListing[]; emergency: string };

function contactOf(payload: unknown): string {
  const fields: unknown =
    typeof payload === "object" && payload !== null
      ? Reflect.get(payload, "fields")
      : undefined;
  const contact: unknown =
    typeof fields === "object" && fields !== null
      ? Reflect.get(fields, "contact")
      : undefined;
  return typeof contact === "string" ? normalizeContact(contact) : "";
}

/**
 * The Keep's admission gates for Reports from people who are not members of the
 * Circle (ADR-021, decision 9). They decide what this Keep takes in, never what a
 * Report is: a Report already held is judged by the protocol alone.
 */
export class Intake {
  private readonly keep: Keep;
  private readonly config: IntakeConfig;
  private readonly challenges: Challenges;
  private readonly limits: IntakeLimits;

  constructor(keep: Keep, now: () => number, config: IntakeConfig) {
    this.keep = keep;
    this.config = config;
    this.challenges = new Challenges(now, config.bits);
    this.limits = new IntakeLimits(now, config.allowances);
  }

  challenge(): Challenge | null {
    return this.challenges.issue();
  }

  async coverage(cell: string): Promise<Coverage> {
    return {
      chapters: await this.keep.chapters.covering(cell),
      emergency: this.config.emergency,
    };
  }

  /** Takes one `report.submitted` with its stamp, from the given network address. */
  async submit(
    input: unknown,
    stamp: Stamp,
    address: string,
  ): Promise<PushOutcome> {
    const event = parseEvent(input);
    if (event === null || event.header.type !== EVENT.reportSubmitted) {
      return {
        id: event?.id ?? "",
        status: "rejected",
        reason: "not_a_report",
      };
    }
    const refuse = (reason: string): PushOutcome => ({
      id: event.id,
      status: "rejected",
      reason,
    });
    const { scope, author } = event.header;
    if ((await this.keep.chapters.intakeOf(scope)) === "members") {
      const isMember = await this.keep.rules.isMember(scope, author);
      if (!isMember) return refuse("members_only");
    }
    const counted = { address, contact: contactOf(event.payload) };
    if (!this.limits.allows(counted)) return refuse("rate_limited");
    const stampRefusal = this.challenges.spend(stamp, event.id);
    if (stampRefusal !== null) return refuse(stampRefusal);
    const [outcome] = await this.keep.push([input], new Set([event.id]));
    if (outcome === undefined) throw new Error("the Keep gave no outcome");
    if (outcome.status === "accepted") this.limits.count(counted);
    return outcome;
  }
}
