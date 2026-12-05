import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const TESTS = "**/src/**/*.test.ts";
// Property tests sign thousands of events in pure JavaScript, about 0.6 ms each.
const TEST_TIMEOUT_MS = 60_000;

// The protocol core must behave identically in every runtime (REQ-011), so its tests
// run in Node.js and in two browser engines. WebKit stands in for the iOS web view
// until the mobile shell exists.
export default defineConfig({
  test: {
    projects: [
      {
        test: { name: "node", include: [TESTS], testTimeout: TEST_TIMEOUT_MS },
      },
      {
        test: {
          name: "browser",
          include: [`packages/protocol/${TESTS}`],
          testTimeout: TEST_TIMEOUT_MS,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }, { browser: "webkit" }],
          },
        },
      },
    ],
  },
});
