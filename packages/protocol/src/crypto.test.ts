import { expect, test } from "vitest";
import { derivePersonaKeys, generateRootSecret, isHex256 } from "./crypto.ts";

test("a new root secret is 32 random bytes that give two distinct personas", () => {
  const first = generateRootSecret();
  const second = generateRootSecret();
  expect(isHex256(first)).toBe(true);
  expect(second).not.toBe(first);

  const personas = derivePersonaKeys(first);
  expect(personas.named.publicKey).not.toBe(personas.masked.publicKey);
  expect(derivePersonaKeys(first)).toEqual(personas);
});
