// One way to compare contact details, shared by the Keep's limits (ADR-021, decision 9)
// and the duplicate check (ADR-022, decision 6).

const NOT_LETTER_OR_DIGIT = /[^\p{L}\p{N}]+/gu;

/** Without case, spaces or punctuation, so "0 700 900-123" and "0700900123" match. */
export function normalizeContact(contact: string): string {
  return contact.toLowerCase().replace(NOT_LETTER_OR_DIGIT, "");
}
