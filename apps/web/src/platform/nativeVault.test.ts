// TASK-031: the vault over the shell's secure storage keeps the browser vault's rules:
// one secret, never overwritten, checked when read; and account deletion removes what
// the app put there and nothing else.
import { generateRootSecret } from "@gallants/protocol";
import { expect, test } from "vitest";
import {
  createNativeRecord,
  createNativeVault,
  forgetNative,
  NATIVE_SECRET_KEY,
  type SecureStore,
} from "./nativeVault.ts";

/** The plugin's behaviour, `get` of a missing key throwing included. */
function memoryStore(held = new Map<string, string>()): SecureStore {
  return {
    keys: async () => ({ value: [...held.keys()] }),
    get: async ({ key }) => {
      const value = held.get(key);
      if (value === undefined)
        throw new Error("Item with given key does not exist");
      return { value };
    },
    set: async ({ key, value }) => {
      held.set(key, value);
      return { value: true };
    },
    remove: async ({ key }) => ({ value: held.delete(key) }),
  };
}

test("seals once, opens what it sealed, and refuses a second account", async () => {
  const vault = createNativeVault(memoryStore());
  const secret = generateRootSecret();
  expect(await vault.hasSecret()).toBe(false);
  await expect(vault.open()).rejects.toThrow("holds no root secret");
  await expect(vault.seal("not hex")).rejects.toThrow(TypeError);
  await vault.seal(secret);
  expect(await vault.hasSecret()).toBe(true);
  expect(await vault.open()).toBe(secret);
  await expect(vault.seal(generateRootSecret())).rejects.toThrow("already");
  expect(await vault.open()).toBe(secret);
});

test("a damaged secret is refused, not used", async () => {
  const held = new Map([[NATIVE_SECRET_KEY, "damaged"]]);
  await expect(createNativeVault(memoryStore(held)).open()).rejects.toThrow(
    "malformed",
  );
});

test("a record lives beside the secret, and deletion takes only the app's keys", async () => {
  const held = new Map([["another-app", "theirs"]]);
  const store = memoryStore(held);
  const record = createNativeRecord(store, "bundle");
  expect(await record.read()).toBeNull();
  await record.write("first");
  await record.write("second");
  expect(await record.read()).toBe("second");
  expect(() => createNativeRecord(store, "root-secret")).toThrow("root secret");
  await createNativeVault(store).seal(generateRootSecret());
  await forgetNative(store);
  expect([...held.keys()]).toEqual(["another-app"]);
});
