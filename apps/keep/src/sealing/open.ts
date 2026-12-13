// Opens a Keep's storage as the host set it (ADR-031, decision 4): sealed when a key
// file is named, plain otherwise, and never started over rows it cannot open.
import type { KeepStorage } from "../storage/keep-storage.ts";
import { PAYLOAD_KEY_FILE_SETTING, type PayloadKeys } from "./payloadKeys.ts";
import { missingKey, sealedStorage } from "./sealedStorage.ts";

export const UNSEALED_NOTICE = `${PAYLOAD_KEY_FILE_SETTING} is not set: restricted payloads are filed in plain text`;

export async function storageWith(
  raw: KeepStorage,
  keys: PayloadKeys | null,
  log: (line: string) => void,
): Promise<KeepStorage> {
  await raw.migrate();
  const missing = await missingKey(raw, keys);
  if (missing !== null) {
    throw new Error(
      `the database holds payloads sealed under key ${missing}, which ${PAYLOAD_KEY_FILE_SETTING} does not hold`,
    );
  }
  if (keys === null) {
    log(UNSEALED_NOTICE);
    return raw;
  }
  return sealedStorage(raw, keys);
}
