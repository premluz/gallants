// Looks through a built app for a published test key (ADR-032, decision 3). The build
// plugin refuses the setting; this reads what was actually written, so a key that
// came in another way is found too.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { TEST_KEYS } from "./orderKey.ts";

/** The built files that hold a test key, with the key each holds. */
export function testKeysIn(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...testKeysIn(path));
      continue;
    }
    const text = readFileSync(path, "latin1");
    for (const key of TEST_KEYS) {
      if (text.includes(key)) found.push(`${path}: ${key}`);
    }
  }
  return found;
}
