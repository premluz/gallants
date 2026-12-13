// TASK-074: a production build holds no development key, and the build fails if it does.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "@gallants/protocol/testing";
import { afterEach, expect, test } from "vitest";
import { ORDER_KEY_SETTING, orderKeyProblem } from "../build/orderKey.ts";
import { testKeysIn } from "../build/releaseScan.ts";

const REAL = "ab".repeat(32);
let dir: string | null = null;

afterEach(() => {
  if (dir !== null) rmSync(dir, { recursive: true });
  dir = null;
});

test("a build needs the setting; a release refuses a published test key", () => {
  expect(orderKeyProblem(undefined, "production")).toContain(ORDER_KEY_SETTING);
  expect(orderKeyProblem("not-a-key", "devorder")).toContain(ORDER_KEY_SETTING);
  expect(orderKeyProblem(ROOT.publicKey, "production")).toContain("test key");
  expect(orderKeyProblem(ROOT.publicKey, "devorder")).toBeNull();
  expect(orderKeyProblem(REAL, "production")).toBeNull();
});

test("a test key anywhere in the built files is found", () => {
  dir = mkdtempSync(join(tmpdir(), "gallants-release-"));
  mkdirSync(join(dir, "assets"));
  writeFileSync(join(dir, "index.html"), `<p>${REAL}</p>`);
  expect(testKeysIn(dir)).toEqual([]);
  const script = join(dir, "assets", "index.js");
  writeFileSync(script, `const root = "${ROOT.publicKey}";`);
  expect(testKeysIn(dir)).toEqual([`${script}: ${ROOT.publicKey}`]);
});
