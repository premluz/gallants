import { bytesToHex } from "@noble/hashes/utils.js";
import { bundleDelete, sealBundleWithNonce } from "../bundle.ts";
import { bundleKeysFrom, stretchPassphrase } from "../bundleKeys.ts";
import { canonicalize, type Json } from "../canonical.ts";
import { derivePersonaKeys, sha256Hex } from "../crypto.ts";
import { withoutPayload } from "../redaction.ts";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import {
  DARA,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
} from "../testing/fixtures.ts";
import { verifyEvent } from "../verify.ts";
import { scenarioEvents } from "./scenario.ts";

const ROOT_SECRET = "33".repeat(32);

const CANONICAL_INPUTS: readonly Json[] = [
  { b: [3, { z: null, a: true }], a: 0 },
  { "€": 1, "\r": 2, "1": 3, ö: 4, "😀": 5 },
  ['\u000f\n"\\/', -1, 9007199254740991],
  {},
];

function canonicalVectors(): Json {
  return CANONICAL_INPUTS.map((input) => {
    const canonical = canonicalize(input);
    return { input, canonical, sha256: sha256Hex(canonical) };
  });
}

function personaVectors(): Json {
  const { named, masked } = derivePersonaKeys(ROOT_SECRET);
  return {
    root_secret: ROOT_SECRET,
    named_public_key: named.publicKey,
    masked_public_key: masked.publicKey,
  };
}

const BUNDLE_INPUT = {
  passphrase: "Lantern orchard pebble \ufb01ve",
  recovery_name: "  Wren of Hollow ",
  at: 1800000000000,
  nonce: "a1".repeat(12),
} as const;
const NO_PROGRESS = () => undefined;

/** ADR-018. The passphrase holds a ligature, so NFKC normalization is exercised. */
async function bundleVectors(): Promise<Json> {
  const { passphrase, recovery_name, at, nonce } = BUNDLE_INPUT;
  const stretched = await stretchPassphrase(
    passphrase,
    recovery_name,
    NO_PROGRESS,
  );
  const keys = bundleKeysFrom(stretched);
  return {
    ...BUNDLE_INPUT,
    root_secret: ROOT_SECRET,
    stretched: bytesToHex(stretched),
    locator: keys.locator,
    sealing_key: keys.sealingKey,
    signing_public_key: keys.signing.publicKey,
    write: { ...(await sealBundleWithNonce(ROOT_SECRET, keys, at, nonce)) },
    delete: { ...bundleDelete(keys, at + 1) },
  };
}

function eventVectors(): Json {
  const event = makeEvent({
    type: EVENT.reportSubmitted,
    by: DARA,
    entity: entityId("vector-report"),
    lamport: 1,
    fields: reportFields("A neighbour needs a lift to the clinic"),
  });
  const tampered = [
    { ...event, header: { ...event.header, lamport: 2 } },
    {
      ...event,
      sig: `${event.sig.startsWith("0") ? "1" : "0"}${event.sig.slice(1)}`,
    },
    { ...event, payload: { ...event.payload, note: "Something else" } },
    { ...event, payload: { salt: event.payload?.salt ?? null } },
  ];
  return {
    secret_key: DARA.secretKey,
    canonical_header: canonicalize(event.header),
    signed: event,
    redacted: withoutPayload(event),
    rejected: tampered.map((input) => ({ input, verdict: verifyEvent(input) })),
  };
}

function scenarioVector(): Json {
  const events = scenarioEvents();
  return {
    root: ROOT.publicKey,
    events,
    state: reduceEvents(events, ROOT.publicKey),
  };
}

/** Everything a second implementation needs to check itself against this one. */
export async function buildVectors(): Promise<Json> {
  return {
    format: 1,
    note: "Hex is lowercase. Hashes are SHA-256 of the UTF-8 canonical text. All people are invented.",
    canonical: canonicalVectors(),
    personas: personaVectors(),
    bundle: await bundleVectors(),
    event: eventVectors(),
    scenario: scenarioVector(),
  };
}
