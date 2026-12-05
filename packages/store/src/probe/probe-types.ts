/** What the storage probe measures for EXP-004, per browser. */
export type ProbeResult = {
  events: number;
  signMs: number;
  /** Pull, verify and store, through the same sync path a device uses. */
  ingestMs: number;
  countMs: number;
  countByTypeMs: number;
  entityLookupMs: number;
  readModelMs: number;
  reopenedCount: number;
  persisted: boolean;
  usageBeforeBytes: number;
  usageAfterBytes: number;
  quotaBytes: number;
};

export type ProbeMessage =
  | { kind: "result"; result: ProbeResult }
  | { kind: "error"; message: string };

export type ProbeRequest = { events: number; filename: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseProbeMessage(input: unknown): ProbeMessage {
  if (!isRecord(input)) throw new Error("probe sent a non-object message");
  if (input.kind === "error" && typeof input.message === "string") {
    return { kind: "error", message: input.message };
  }
  const result = input.result;
  if (input.kind !== "result" || !isRecord(result)) {
    throw new Error("probe sent an unknown message");
  }
  const num = (field: keyof ProbeResult): number => {
    const value = result[field];
    if (typeof value !== "number")
      throw new Error(`probe result lacks ${field}`);
    return value;
  };
  if (typeof result.persisted !== "boolean") {
    throw new Error("probe result lacks persisted");
  }
  return {
    kind: "result",
    result: {
      events: num("events"),
      signMs: num("signMs"),
      ingestMs: num("ingestMs"),
      countMs: num("countMs"),
      countByTypeMs: num("countByTypeMs"),
      entityLookupMs: num("entityLookupMs"),
      readModelMs: num("readModelMs"),
      reopenedCount: num("reopenedCount"),
      persisted: result.persisted,
      usageBeforeBytes: num("usageBeforeBytes"),
      usageAfterBytes: num("usageAfterBytes"),
      quotaBytes: num("quotaBytes"),
    },
  };
}
