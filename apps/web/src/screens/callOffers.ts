// TASK-027 placeholder: an offer to answer a Call, kept only on this device. It is replaced
// by Summons over the synced event log in TASK-018 (REQ-088, REQ-089), so it carries no
// contact details and is never sent anywhere.
export type OfferStorage = Pick<Storage, "getItem" | "setItem">;

export const OFFERS_KEY = "gallants.placeholder.callOffers";

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

export function loadOffers(storage: OfferStorage): ReadonlySet<string> {
  const raw = storage.getItem(OFFERS_KEY);
  if (raw === null) {
    return new Set();
  }
  const parsed: unknown = JSON.parse(raw);
  if (!isStringArray(parsed)) {
    throw new Error(
      `Stored Call offers under ${OFFERS_KEY} are not a list of Call ids: ${raw}`,
    );
  }
  return new Set(parsed);
}

export function toggleOffer(
  storage: OfferStorage,
  offers: ReadonlySet<string>,
  callId: string,
): ReadonlySet<string> {
  const next = new Set(offers);
  if (next.has(callId)) {
    next.delete(callId);
  } else {
    next.add(callId);
  }
  storage.setItem(OFFERS_KEY, JSON.stringify([...next]));
  return next;
}
