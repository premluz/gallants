import { execFile } from "node:child_process";
import { promisify } from "node:util";

/** Latency per request kind and failures, for the EXP-005 load run. */
const SAMPLE_EVERY_MS = 5_000;
const run = promisify(execFile);
const latencies = new Map<string, number[]>();
export const counts = { failures: 0 };

export async function measured<T>(
  kind: string,
  work: () => Promise<T>,
): Promise<T | null> {
  const started = performance.now();
  try {
    return await work();
  } catch (error) {
    counts.failures += 1;
    console.error(`${kind}: ${String(error)}`);
    return null;
  } finally {
    const list = latencies.get(kind) ?? [];
    list.push(performance.now() - started);
    latencies.set(kind, list);
  }
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0,
  );
}

export function summary() {
  return Object.fromEntries(
    [...latencies].map(([kind, values]) => [
      kind,
      {
        n: values.length,
        p50: percentile(values, 0.5),
        p95: percentile(values, 0.95),
        p99: percentile(values, 0.99),
      },
    ]),
  );
}

/** `docker stats` every few seconds until `until` holds. */
export async function sampleStats(
  context: string,
  samples: string[][],
  until: () => boolean,
) {
  while (!until()) {
    const { stdout } = await run(
      "docker",
      [
        "stats",
        "--no-stream",
        "--format",
        "{{.Name}} {{.CPUPerc}} {{.MemUsage}}",
      ],
      {
        env: { ...process.env, DOCKER_CONTEXT: context },
      },
    );
    samples.push(stdout.trim().split("\n"));
    await new Promise((resolve) => setTimeout(resolve, SAMPLE_EVERY_MS));
  }
}
