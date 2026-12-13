// Refuses to build without an Order (ADR-032, decisions 2 and 3): the founding key
// must be set, and a production build must not be made for the development Order,
// whose secret key is a published test fixture.
import { isHex256 } from "@gallants/protocol";
import { PEOPLE } from "@gallants/protocol/testing";
import { loadEnv, type Plugin } from "vite";

export const ORDER_KEY_SETTING = "VITE_ORDER_ROOT_KEY";
const RELEASE_MODE = "production";
/** Every public key whose secret the repository publishes. */
export const TEST_KEYS: readonly string[] = PEOPLE.map((key) => key.publicKey);

/** Why this key may not be built into `mode`, or null. */
export function orderKeyProblem(
  key: string | undefined,
  mode: string,
): string | null {
  if (key === undefined || !isHex256(key)) {
    return `set ${ORDER_KEY_SETTING} to the Order's founding key, 64 hex characters`;
  }
  if (mode === RELEASE_MODE && TEST_KEYS.includes(key)) {
    return `${ORDER_KEY_SETTING} is a published test key: a release needs the real Order's key`;
  }
  return null;
}

export function orderKey(): Plugin {
  return {
    name: "gallants-order-key",
    // A preview serves what a build already made; it compiles no key in.
    apply: (_config, env) => env.isPreview !== true,
    configResolved(config) {
      const env = loadEnv(config.mode, config.envDir || config.root, "VITE_");
      const problem = orderKeyProblem(env[ORDER_KEY_SETTING], config.mode);
      if (problem !== null) throw new Error(problem);
    },
  };
}
