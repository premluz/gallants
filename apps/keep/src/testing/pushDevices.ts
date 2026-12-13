// Push registrations for tests (ADR-029, decision 5). Endpoints and keys are invented.
import type { NotificationType } from "@gallants/protocol";
import type { Registration } from "../push/devices.ts";

/** The one host the tests' invented endpoints are on. */
export const TEST_PUSH_HOSTS: readonly string[] = ["push.example.invalid"];

export function webDevice(
  device: string,
  types: NotificationType[],
): Registration {
  return {
    device,
    platform: "web",
    endpoint: `https://push.example.invalid/${device}`,
    keys: { p256dh: "BInventedTestKey", auth: "inventedAuth" },
    types,
  };
}
