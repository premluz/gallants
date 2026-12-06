// Which Order this build belongs to. Every chain of role grants ends at the founding key.
//
// This is the invented development Order: the matching secret key is the published test
// fixture, so anyone could grant themselves any role in it. A real Order needs its own
// key and a way for devices to learn it (Q-018) before any real member joins.
import type { Hex } from "@gallants/protocol";

export const ORDER_ROOT_KEY: Hex =
  "8a88e3dd7409f195fd52db2d3cba5d72ca6709bf1d94121bf3748801b40f6f5c";

/** The device's event log on the origin private file system. */
export const STORE_FILENAME = "/gallants.sqlite3";
