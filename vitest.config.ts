import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { ROOT } from "./packages/protocol/src/testing/fixtures.ts";

const TESTS = "**/src/**/*.test.ts";
const BROWSER_TESTS = "**/src/**/*.browser.test.ts";
const BROWSER_TESTS_GLOB = "**/*.browser.test.ts";
// Property tests sign thousands of events in pure JavaScript, about 0.6 ms each.
const TEST_TIMEOUT_MS = 60_000;
const SQLITE_WASM = "@sqlite.org/sqlite-wasm";
// Tests run in the development Order (ADR-032, decision 2), named here as a build
// names its Order: the web app reads it from its environment.
process.env.VITE_ORDER_ROOT_KEY ??= ROOT.publicKey;

type Engine = "chromium" | "firefox" | "webkit";

/** A fresh object per project: Vitest names instances after the project. */
const browsers = (engines: readonly Engine[]) => ({
  enabled: true,
  headless: true,
  provider: playwright(),
  instances: engines.map((browser) => ({ browser })),
});

// Playwright's WebKit runs in an ephemeral context with no origin private file system:
// navigator.storage.getDirectory() itself fails (PROG-014). OPFS tests therefore run in
// Chromium and Firefox here; Safari is measured in the real browser.
const OPFS_ENGINES: readonly Engine[] = ["chromium", "firefox"];

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          include: [TESTS],
          // .exp005 holds checkouts that EXP-005 runs as separate hosts.
          exclude: [BROWSER_TESTS, "**/node_modules/**", ".exp005/**"],
          testTimeout: TEST_TIMEOUT_MS,
        },
      },
      {
        // The protocol core must behave identically in every runtime (REQ-011), so its
        // tests run in Node.js and in two browser engines. WebKit stands in for the iOS
        // web view until the mobile shell exists.
        // SQLite's WebAssembly build must not be pre-bundled (its README). Location
        // matching (EXP-006) runs on an in-memory database, so WebKit can run it.
        optimizeDeps: { exclude: [SQLITE_WASM] },
        test: {
          name: "browser",
          include: [
            `packages/protocol/${TESTS}`,
            "packages/store/src/geo/**/*.test.ts",
            // The device vault needs IndexedDB and WebCrypto (TASK-028).
            `apps/web/src/platform/${BROWSER_TESTS_GLOB}`,
          ],
          testTimeout: TEST_TIMEOUT_MS,
          browser: browsers(["chromium", "webkit"]),
        },
      },
      {
        // SQLite's WebAssembly build must not be pre-bundled (its README).
        optimizeDeps: { exclude: [SQLITE_WASM] },
        test: {
          name: "browser-opfs",
          // Starts a local Keep for the web app's sync test and provides its address.
          globalSetup: ["apps/web/src/store/testing/keepSetup.ts"],
          include: [
            `packages/store/${BROWSER_TESTS}`,
            // The web app's store worker opens the same OPFS database (TASK-033).
            `apps/web/src/store/${BROWSER_TESTS_GLOB}`,
          ],
          testTimeout: TEST_TIMEOUT_MS,
          browser: browsers(OPFS_ENGINES),
        },
      },
      {
        // EXP-004's 50,000-event storage probe; run on purpose with `pnpm run probe:store`.
        optimizeDeps: { exclude: [SQLITE_WASM] },
        test: {
          name: "store-probe",
          include: ["packages/store/src/**/*.probe.ts"],
          browser: browsers(OPFS_ENGINES),
        },
      },
    ],
  },
});
