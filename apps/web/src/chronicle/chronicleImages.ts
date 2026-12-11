// Chronicle images on this device (ADR-025, decision 9). The page re-encodes a photo
// first (platform/imageEncode.ts); here it is named by its SHA-256 and kept until the
// next sync uploads it, and images others posted are read through the store.
import { type Hex, sha256HexOfBytes } from "@gallants/protocol";
import type { StoreClient } from "../store/storeClient.ts";
import type { ChronicleWriter } from "./chronicleWriter.ts";

const BASE64_CHUNK = 0x8000;

/** Chunked, because spreading a whole photo into one call overflows the stack. */
export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let at = 0; at < bytes.length; at += BASE64_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(at, at + BASE64_CHUNK));
  }
  return btoa(binary);
}

export type ImageDeps = {
  store: () => Promise<StoreClient>;
  keepUrl: string;
};

export function chronicleImages(deps: ImageDeps, w: ChronicleWriter) {
  return {
    /** Keeps re-encoded bytes and returns the name a post cites them by. */
    async keepImage(bytes: Uint8Array): Promise<Hex> {
      const name = sha256HexOfBytes(bytes);
      await (await deps.store()).keepImage(name, toBase64(bytes));
      return name;
    },
    /** Base64, or null while neither this device nor the Keep has it for `persona`. */
    async image(name: Hex, persona: Hex): Promise<string | null> {
      const { named, masked } = await w.personas();
      const identity = [named, masked].find((k) => k.publicKey === persona);
      if (identity === undefined) {
        throw new Error("Chronicle: not a persona of this device");
      }
      return (await deps.store()).image(name, deps.keepUrl, identity);
    },
  };
}
