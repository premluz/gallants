export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json };

export type JsonObject = { [key: string]: Json };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Floats are excluded on purpose: RFC 8785 number formatting is the part other
// languages get wrong, and no protocol field needs one.
function isCanonicalNumber(value: number): boolean {
  return Number.isSafeInteger(value);
}

export function isJson(value: unknown): value is Json {
  if (value === null || typeof value === "boolean") return true;
  if (typeof value === "number") return isCanonicalNumber(value);
  if (typeof value === "string") return value.isWellFormed();
  if (Array.isArray(value)) return value.every(isJson);
  if (!isRecord(value)) return false;
  return Object.entries(value).every(
    ([key, item]) => key.isWellFormed() && isJson(item),
  );
}

function canonicalString(value: string): string {
  if (!value.isWellFormed()) {
    throw new TypeError("canonicalize: string holds a lone surrogate");
  }
  return JSON.stringify(value);
}

function canonicalNumber(value: number): string {
  if (!isCanonicalNumber(value)) {
    throw new TypeError(`canonicalize: ${value} is not a safe integer`);
  }
  // Covers negative zero, which RFC 8785 serializes as "0".
  return value === 0 ? "0" : String(value);
}

function canonicalObject(value: JsonObject): string {
  // The default sort compares UTF-16 code units, as RFC 8785 section 3.2.3 requires.
  const members = Object.keys(value)
    .sort()
    .map((key) => {
      const item = value[key];
      if (item === undefined) {
        throw new TypeError(`canonicalize: member "${key}" is undefined`);
      }
      return `${canonicalString(key)}:${canonicalize(item)}`;
    });
  return `{${members.join(",")}}`;
}

/** JSON Canonicalization Scheme (RFC 8785), restricted to integer numbers. */
export function canonicalize(value: Json): string {
  if (value === null || typeof value === "boolean") return String(value);
  if (typeof value === "number") return canonicalNumber(value);
  if (typeof value === "string") return canonicalString(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  return canonicalObject(value);
}
