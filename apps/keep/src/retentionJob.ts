// The Keep's daily retention check (ADR-034, decision 9): once at start, so a Keep
// restored from an old backup erases at once what has since fallen due, then every
// day. The log line holds a count and nothing else.
import type { Keep } from "./keep.ts";

const DAY_MS = 86_400_000;

export function dailyRetention(
  keep: Pick<Keep, "retention">,
  log: (line: string) => void,
): () => void {
  const sweep = () => {
    keep.retention.sweepAll().then(
      (erased) => log(`retention: ${erased} payloads erased`),
      (error: unknown) => log(`retention failed: ${String(error)}`),
    );
  };
  sweep();
  const timer = setInterval(sweep, DAY_MS);
  // The check alone must not keep a stopping Keep alive.
  timer.unref();
  return () => clearInterval(timer);
}
