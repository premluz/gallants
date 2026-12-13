// A Keep's storage with restricted payloads sealed at rest (ADR-031): bodies are
// sealed on their way in and opened on their way out, so the Keep's rules, pulls and
// audit read events as before and both databases hold the same sealed form.
import type { KeepStorage } from "../storage/keep-storage.ts";
import type { PayloadKeys } from "./payloadKeys.ts";
import { idOf, openBody, sealBody, sealingKeyOf } from "./seal.ts";

const SCAN_PAGE = 500;

export function sealedStorage(
  inner: KeepStorage,
  keys: PayloadKeys,
): KeepStorage {
  const open = (body: string) => openBody(body, keys);
  return {
    ...inner,
    insert: (event) =>
      inner.insert({ ...event, body: sealBody(event.body, keys) }),
    rewrite: (id, body) => inner.rewrite(id, sealBody(body, keys)),
    relevant: async (scope, entity, types) =>
      (await inner.relevant(scope, entity, types)).map(open),
    page: async (scope, after, limit) =>
      (await inner.page(scope, after, limit)).map((row) => ({
        ...row,
        body: open(row.body),
      })),
    stored: async (id) => {
      const held = await inner.stored(id);
      return held === null ? null : { ...held, body: open(held.body) };
    },
    citing: async (name) =>
      (await inner.citing(name)).map((cited) => ({
        ...cited,
        body: open(cited.body),
      })),
  };
}

/** Calls `each` with every filed body, scope by scope. */
export async function everyBody(
  storage: KeepStorage,
  each: (body: string) => Promise<void> | void,
): Promise<void> {
  for (const { scope } of await storage.scopeTotals()) {
    for (let after = 0; ; ) {
      const rows = await storage.page(scope, after, SCAN_PAGE);
      for (const row of rows) await each(row.body);
      const last = rows.at(-1);
      if (last === undefined || rows.length < SCAN_PAGE) break;
      after = last.seq;
    }
  }
}

/**
 * The first sealing key the raw storage names that `keys` does not hold, or null. A
 * Keep that cannot open what it filed must stop at start, not fail request by request.
 */
export async function missingKey(
  raw: KeepStorage,
  keys: PayloadKeys | null,
): Promise<string | null> {
  const missing = new Set<string>();
  await everyBody(raw, (body) => {
    const key = sealingKeyOf(body);
    if (key !== null && keys?.byId.has(key) !== true) missing.add(key);
  });
  return [...missing][0] ?? null;
}

/** Seals every restricted body under the current key; returns how many it rewrote. */
export async function reseal(
  raw: KeepStorage,
  keys: PayloadKeys,
): Promise<number> {
  const due: { id: string; body: string }[] = [];
  await everyBody(raw, (body) => {
    const plain = openBody(body, keys);
    const isCurrent = sealingKeyOf(body) === keys.current.id;
    const sealed = isCurrent ? body : sealBody(plain, keys);
    if (sealed !== body) due.push({ id: idOf(body), body: sealed });
  });
  for (const { id, body } of due) await raw.rewrite(id, body);
  return due.length;
}
