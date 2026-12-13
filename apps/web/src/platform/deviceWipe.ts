// What account deletion removes from the browser besides the store's file (ADR-034,
// decision 6): every database of this origin, the vault with the root secret among
// them, and the page's stored settings.
import { idbSettled } from "./idb.ts";

export async function wipeDevice(
  idb: IDBFactory,
  storage: Storage,
): Promise<void> {
  for (const { name } of await idb.databases()) {
    if (name === undefined) continue;
    await idbSettled(idb.deleteDatabase(name), `Wipe: deleting ${name}`);
  }
  storage.clear();
}

const DELETION_KEY = "gallants.account-deletion";
const UNDER_WAY = "under way";

/** Kept in the page's storage so a restart finds the deletion still under way. */
export function deletionMark(storage: Storage) {
  return {
    isSet: () => storage.getItem(DELETION_KEY) === UNDER_WAY,
    set: () => storage.setItem(DELETION_KEY, UNDER_WAY),
  };
}
