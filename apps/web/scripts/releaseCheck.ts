// The last step of a release build (ADR-032, decision 3): fails if the built app holds
// a published test key.
import { testKeysIn } from "../build/releaseScan.ts";

const DIST = decodeURIComponent(new URL("../dist", import.meta.url).pathname);

const found = testKeysIn(DIST);
if (found.length > 0) {
  throw new Error(`the release holds a test key:\n${found.join("\n")}`);
}
console.log("release check: no test key in the built app");
