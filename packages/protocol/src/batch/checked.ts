import { verifyEvent } from "../verify.ts";

/**
 * What a Keep or a device needs from verifying one incoming event. Kept this small so
 * it can cross a worker boundary and be checked on arrival without trusting its shape.
 */
export type Checked =
  | { kind: "valid" }
  | { kind: "unknown" }
  | { kind: "rejected"; reason: string };

export function check(input: unknown): Checked {
  const verdict = verifyEvent(input);
  if (verdict.status === "rejected") {
    return { kind: "rejected", reason: verdict.reason };
  }
  return { kind: verdict.status };
}

export function parseChecked(input: unknown): Checked {
  if (typeof input !== "object" || input === null || !("kind" in input)) {
    throw new Error("a verifier answered with something other than a verdict");
  }
  if (input.kind === "valid" || input.kind === "unknown") {
    return { kind: input.kind };
  }
  if (
    input.kind === "rejected" &&
    "reason" in input &&
    typeof input.reason === "string"
  ) {
    return { kind: "rejected", reason: input.reason };
  }
  throw new Error(
    `a verifier answered with an unknown verdict ${String(input.kind)}`,
  );
}

/** Verifies a batch of incoming events; a pool spreads it over threads. */
export interface Verifier {
  check(inputs: readonly unknown[]): Promise<Checked[]>;
  close(): Promise<void>;
}

/** Verifies on the calling thread: tests, and machines with a single core. */
export function inlineVerifier(): Verifier {
  return {
    check: async (inputs) => inputs.map(check),
    close: async () => {},
  };
}
