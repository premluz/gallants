// What the invented development Order's Keep holds before any member arrives: its
// founding key makes a Seneschal, who adds one regulated craft that the list bundled
// with the build does not have. Signed with the published test keys (see order.ts).
import {
  createEvent,
  EVENT,
  type KeyPair,
  ORDER_SCOPE,
  type SignedEvent,
} from "@gallants/protocol";
import { ALDA, entityId, ROOT, saltFor } from "@gallants/protocol/testing";

export const SEEDED_CRAFT = { key: "wound-care", label: "Wound care" } as const;
const VISIBILITY = "order";

function orderEvent(
  by: KeyPair,
  what: { type: string; lamport: number; auth: SignedEvent | null },
  payload: { [field: string]: string | { [name: string]: string } },
): SignedEvent {
  const label = `${what.type}-${what.lamport}`;
  return createEvent(
    {
      type: what.type,
      scope: ORDER_SCOPE,
      entity: entityId(`seed-${label}`),
      auth: what.auth?.id ?? null,
      lamport: what.lamport,
      parents: [],
      created_at: 0,
      visibility: VISIBILITY,
      payload: { ...payload, salt: saltFor(`seed-${label}`) },
    },
    by.secretKey,
  );
}

export function orderSeed(): SignedEvent[] {
  const seneschal = orderEvent(
    ROOT,
    { type: EVENT.roleGranted, lamport: 1, auth: null },
    { grantee: ALDA.publicKey, role: "seneschal" },
  );
  const craft = orderEvent(
    ALDA,
    { type: EVENT.skillSet, lamport: 2, auth: seneschal },
    {
      skill: SEEDED_CRAFT.key,
      fields: { label: SEEDED_CRAFT.label, group: "health", regulated: "yes" },
    },
  );
  return [seneschal, craft];
}
