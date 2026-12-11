// What a refused push input is called in its outcome, before it parses as an event.
export function idOf(input: unknown): string {
  if (typeof input === "object" && input !== null && "id" in input) {
    return typeof input.id === "string" ? input.id : "";
  }
  return "";
}
