// Payload generators for Quest and Muster events (ADR-026), merged into the TEST-003
// sets.
import fc from "fast-check";
import type { JsonObject } from "../canonical.ts";
import type { KeyPair } from "../crypto.ts";
import { EVENT } from "../events.ts";
import { MUSTER_ANSWERS } from "../quests/forms.ts";

const text = fc.string({ maxLength: 12 });
const proposal = {
  title: text,
  description: text,
  crafts: fc.subarray(["carpentry", "nursing"]),
  cell: fc.constantFrom("u3", "u33dc"),
  capacity: fc.integer({ min: 0, max: 3 }),
  order: fc.boolean(),
};
const time = fc.integer({ min: 0, max: 9_000 });
const none = fc.constant({});

export function questPayloads(
  person: fc.Arbitrary<KeyPair>,
): Readonly<Record<string, fc.Arbitrary<JsonObject>>> {
  const order = fc.record({ order: fc.boolean() });
  return {
    [EVENT.questProposed]: fc.record(proposal),
    [EVENT.questPublished]: order,
    [EVENT.questOrganizer]: fc.record({
      persona: person.map((key) => key.publicKey),
      added: fc.boolean(),
    }),
    [EVENT.questEdited]: fc.record({
      title: text,
      capacity: proposal.capacity,
    }),
    [EVENT.questJoined]: fc.record({ joined: fc.boolean() }),
    [EVENT.questUpdate]: fc.record({ body: text }),
    [EVENT.questClosed]: fc.record({ outcome: text }),
    [EVENT.musterProposed]: fc.record({
      ...proposal,
      starts: time,
      zone: fc.constantFrom("UTC", "Europe/Berlin"),
    }),
    [EVENT.musterPublished]: order,
    [EVENT.musterEdited]: fc.record({ starts: time }),
    [EVENT.musterAnswered]: fc.record({
      answer: fc.constantFrom(...MUSTER_ANSWERS),
    }),
    [EVENT.musterPlaced]: fc.record({
      address: text,
      point: fc.constantFrom("u33dc0b1x", "u33dc0b1y"),
    }),
    [EVENT.musterCancelled]: none,
  };
}
