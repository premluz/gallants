// The recovery phrase (REQ-032, ADR-017): the 32-byte root secret written as 24 words
// from the BIP-39 English list. The last word carries a checksum, so most typing mistakes
// are refused instead of restoring a different account.
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { entropyToMnemonic, mnemonicToEntropy } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { type Hex, isHex256 } from "./crypto.ts";

export const RECOVERY_PHRASE_WORDS = 24;

const WORD_GAP = /\s+/;

export function recoveryPhraseOf(rootSecret: Hex): string {
  if (!isHex256(rootSecret)) {
    throw new TypeError(
      "recoveryPhraseOf: the root secret must be 32 bytes of hex",
    );
  }
  return entropyToMnemonic(hexToBytes(rootSecret), wordlist);
}

/** Accepts any spacing and letter case; throws when the phrase is not a valid one. */
export function rootSecretFromPhrase(phrase: string): Hex {
  const words = phrase.trim().toLowerCase().split(WORD_GAP);
  if (words.length !== RECOVERY_PHRASE_WORDS) {
    throw new Error(
      `A recovery phrase has ${RECOVERY_PHRASE_WORDS} words; this one has ${words.length}`,
    );
  }
  try {
    return bytesToHex(mnemonicToEntropy(words.join(" "), wordlist));
  } catch (cause) {
    throw new Error(
      "The recovery phrase has a word that is not in the list or fails its checksum",
      { cause },
    );
  }
}
