// The one way this app talks to a Keep: a transport that first asks the Keep which
// Order it serves and refuses any but this build's (ADR-032, decision 4).
import type { KeyPair } from "@gallants/protocol";
import { HttpTransport } from "@gallants/store";
import { ORDER_ROOT_KEY } from "./orderKey.ts";

export const keepTransport = (keep: string, identity: KeyPair) =>
  new HttpTransport(keep, identity, undefined, ORDER_ROOT_KEY);
