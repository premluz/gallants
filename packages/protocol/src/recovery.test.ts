import fc from "fast-check";
import { expect, test } from "vitest";
import { derivePersonaKeys, generateRootSecret } from "./crypto.ts";
import {
  RECOVERY_PHRASE_WORDS,
  recoveryPhraseOf,
  rootSecretFromPhrase,
} from "./recovery.ts";

const HEX_DIGITS = "0123456789abcdef";
const rootSecrets = fc
  .array(fc.constantFrom(...HEX_DIGITS), { minLength: 64, maxLength: 64 })
  .map((digits) => digits.join(""));

test("matches the published BIP-39 vector for 32 zero bytes", () => {
  const phrase = recoveryPhraseOf("00".repeat(32));
  expect(phrase).toBe(`${"abandon ".repeat(23)}art`);
});

test("every root secret survives the trip through its phrase", () => {
  fc.assert(
    fc.property(rootSecrets, (rootSecret) => {
      const phrase = recoveryPhraseOf(rootSecret);
      expect(phrase.split(" ")).toHaveLength(RECOVERY_PHRASE_WORDS);
      expect(rootSecretFromPhrase(phrase)).toBe(rootSecret);
    }),
  );
});

test("the phrase restores both personas", () => {
  const rootSecret = generateRootSecret();
  const restored = rootSecretFromPhrase(recoveryPhraseOf(rootSecret));
  expect(derivePersonaKeys(restored)).toEqual(derivePersonaKeys(rootSecret));
});

test("spacing and letter case do not matter", () => {
  const rootSecret = generateRootSecret();
  const typed = `  ${recoveryPhraseOf(rootSecret).toUpperCase().replaceAll(" ", "\n  ")} `;
  expect(rootSecretFromPhrase(typed)).toBe(rootSecret);
});

test("a wrong word, a failed checksum and a short phrase are refused", () => {
  const words = recoveryPhraseOf("00".repeat(32)).split(" ");
  const unknownWord = ["gallant", ...words.slice(1)].join(" ");
  const badChecksum = [...words.slice(0, -1), "abandon"].join(" ");
  const short = words.slice(0, 12).join(" ");
  expect(() => rootSecretFromPhrase(unknownWord)).toThrow(/not in the list/);
  expect(() => rootSecretFromPhrase(badChecksum)).toThrow(/checksum/);
  expect(() => rootSecretFromPhrase(short)).toThrow(/has 12/);
});

test("a malformed root secret has no phrase", () => {
  expect(() => recoveryPhraseOf("abc")).toThrow(TypeError);
});
