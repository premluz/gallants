// Which Circles to ask `pulls` about for a persona's `hello`, found by index so the
// Keep never walks every Circle it holds.
import { EVENT, foundingKeyOf, type Hex } from "@gallants/protocol";
import { CHAPTER, GALLANT, PUBLICATIONS, REPORTER } from "./ruleTables.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

/**
 * Circles where a grant names the persona, a Report passed on names them as its
 * reporter (ADR-022, decision 7), a Summons names them, or an agreement to assist
 * names a Chapter they hold a grant in (ADR-023, decision 15), and Circles where a
 * Quest or Muster was published.
 */
export async function candidateScopes(
  storage: KeepStorage,
  persona: Hex,
): Promise<string[]> {
  const granted = await storage.circlesOf(persona, EVENT.roleGranted);
  const found = [
    ...granted,
    ...(await storage.circlesNaming(persona, EVENT.reportSubmitted, REPORTER)),
    ...(await storage.circlesNaming(persona, EVENT.summonsSent, GALLANT)),
    // Whether anything there is listed Order-wide is for `pulls` to say (ADR-026).
    ...(await storage.circlesWith(PUBLICATIONS)),
  ];
  for (const scope of granted) {
    const key = foundingKeyOf(scope);
    if (key === null) continue;
    const assisting = await storage.circlesNaming(
      key,
      EVENT.assistAgreed,
      CHAPTER,
    );
    found.push(...assisting);
  }
  return [...new Set(found)].sort();
}
