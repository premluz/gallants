import { expect, test } from "vitest";
import { signHello, verifyHello } from "./hello.ts";
import { ALDA, DARA } from "./testing/fixtures.ts";

const CHALLENGE = "ab".repeat(32);

test("a hello proof verifies only for its challenge and its persona", () => {
  const proof = signHello(CHALLENGE, DARA.secretKey);
  expect(verifyHello(CHALLENGE, DARA.publicKey, proof)).toBe(true);
  expect(verifyHello("cd".repeat(32), DARA.publicKey, proof)).toBe(false);
  expect(verifyHello(CHALLENGE, ALDA.publicKey, proof)).toBe(false);
  expect(verifyHello(CHALLENGE, DARA.publicKey, "00")).toBe(false);
});
