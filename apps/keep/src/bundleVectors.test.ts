// The published bundle vectors (ADR-018) checked with Node.js's own crypto, a second
// implementation of scrypt, HKDF, AES-GCM and Ed25519. Nothing from the protocol
// package is used here, so a shared mistake cannot pass unseen.
import {
  createDecipheriv,
  createHash,
  createPublicKey,
  hkdfSync,
  scryptSync,
  verify,
} from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";

const VECTORS = new URL(
  "../../../packages/protocol/vectors/v1.json",
  import.meta.url,
);
const SCRYPT = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const STRETCHED_BYTES = 64;
const PART_BYTES = 32;
const TAG_BYTES = 16;

const { bundle } = JSON.parse(await readFile(VECTORS, "utf8"));
const hex = (value: string) => Buffer.from(value, "hex");
const part = (stretched: Buffer, name: string) =>
  Buffer.from(
    hkdfSync(
      "sha256",
      stretched,
      Buffer.alloc(0),
      `gallants/v1/bundle/${name}`,
      PART_BYTES,
    ),
  ).toString("hex");

test("the bundle vectors' derivation matches Node.js scrypt and HKDF", () => {
  const salt = Buffer.concat([
    Buffer.from("gallants/v1/bundle\u0000"),
    Buffer.from("wren of hollow"),
  ]);
  const stretched = scryptSync(
    "Lantern orchard pebble five",
    salt,
    STRETCHED_BYTES,
    SCRYPT,
  );
  expect(stretched.toString("hex")).toBe(bundle.stretched);
  expect(part(stretched, "locator")).toBe(bundle.locator);
  expect(part(stretched, "sealing")).toBe(bundle.sealing_key);
});

test("the bundle vectors' sealed secret opens with Node.js AES-256-GCM", () => {
  const { write } = bundle;
  const sealed = hex(write.sealed);
  const decipher = createDecipheriv(
    "aes-256-gcm",
    hex(bundle.sealing_key),
    hex(write.nonce),
  );
  decipher.setAAD(
    Buffer.from(
      `{"context":"gallants/v1/bundle/seal","locator":"${bundle.locator}","version":1}`,
    ),
  );
  decipher.setAuthTag(sealed.subarray(-TAG_BYTES));
  const plain = Buffer.concat([
    decipher.update(sealed.subarray(0, -TAG_BYTES)),
    decipher.final(),
  ]);
  expect(plain.toString("hex")).toBe(bundle.root_secret);
});

test("the bundle vectors' write is signed by the derived key over its digest", () => {
  const { write } = bundle;
  const canonical = `{"at":${write.at},"context":"gallants/v1/bundle/write","key":"${write.key}","locator":"${write.locator}","nonce":"${write.nonce}","sealed":"${write.sealed}","version":1}`;
  const digest = createHash("sha256").update(canonical).digest();
  const key = createPublicKey({
    key: {
      kty: "OKP",
      crv: "Ed25519",
      x: hex(bundle.signing_public_key).toString("base64url"),
    },
    format: "jwk",
  });
  expect(write.key).toBe(bundle.signing_public_key);
  expect(verify(null, digest, key, hex(write.sig))).toBe(true);
});
