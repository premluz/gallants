// What a Keep server is started with, apart from the server for its size.
import type { IntakeConfig } from "./intake/intake.ts";
import type { Herald } from "./push/herald.ts";
import type { Sender } from "./push/senders.ts";
import type { RequestLimits } from "./requestLimits.ts";

export interface KeepServerOptions {
  log: (line: string) => void;
  now: () => number;
  /** True only behind a proxy that sets X-Forwarded-For (the Compose stack). */
  trustProxy?: boolean;
  /** Admission gates for Reports from non-members; defaults to DEFAULT_INTAKE. */
  intake?: IntakeConfig;
  /** The software version the Keep's status shows (ADR-028, decision 13). */
  version?: string;
  /** The push channels the host configured (ADR-029, decision 8); none by default. */
  senders?: readonly Sender[];
  /** The hosts a web push endpoint may be on; defaults to DEFAULT_PUSH_HOSTS. */
  pushHosts?: readonly string[];
  /** What one client may ask (TASK-078); defaults to DEFAULT_REQUEST_LIMITS. */
  limits?: RequestLimits;
  /** Hands over the herald, for a test or an evidence run to drive its clock. */
  onHerald?: (herald: Herald) => void;
}
