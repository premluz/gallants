// Builds the service worker's push handler (ADR-029, decision 7) into one classic
// script, push-sw.js, which the generated service worker imports. A nested build, so
// the handler shares the page's modules without importing a chunk at run time.
import { build, type Plugin, type Rollup } from "vite";

export const PUSH_WORKER_FILE = "push-sw.js";
const ENTRY = new URL("../src/notices/serviceWorker.ts", import.meta.url)
  .pathname;

function chunkOf(
  output: Awaited<ReturnType<typeof build>>,
): Rollup.OutputChunk {
  const outputs = Array.isArray(output) ? output : [output];
  for (const each of outputs) {
    if (!("output" in each)) continue;
    const chunk = each.output.find((part) => part.type === "chunk");
    if (chunk !== undefined) return chunk;
  }
  throw new Error(`the build of ${PUSH_WORKER_FILE} produced no script`);
}

export function pushWorker(): Plugin {
  return {
    name: "gallants-push-worker",
    apply: "build",
    async generateBundle() {
      const output = await build({
        configFile: false,
        logLevel: "warn",
        build: {
          write: false,
          lib: {
            entry: ENTRY,
            formats: ["iife"],
            name: "gallantsPush",
            fileName: () => PUSH_WORKER_FILE,
          },
        },
      });
      const source = chunkOf(output).code;
      this.emitFile({ type: "asset", fileName: PUSH_WORKER_FILE, source });
    },
  };
}
