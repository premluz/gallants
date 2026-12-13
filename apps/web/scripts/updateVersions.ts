// The two versions the update flow serves (TASK-075): the built app, and a copy of it
// that differs as a next build would, in its page and in the service worker's list of
// what to fetch again. Each is served from the same address, one after the other.
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { siteHeaders } from "@gallants/keep/site-headers";
import { preview } from "vite";
import { KEEP_PATH } from "../src/order.ts";

const APP_ROOT = decodeURIComponent(new URL("..", import.meta.url).pathname);
const BUILT = `${APP_ROOT}dist`;
const PORT = 4174;
const PAGE = "index.html";
const WORKER = "sw.js";
/** How the next version's page is told from the first. */
export const NEXT_MARK = "gallants-next-version";
const HEAD_ENDS = "</head>";
const PAGE_ENTRY = /\{url:"index\.html",revision:"[0-9a-f]+"\}/;

function replaceOnce(text: string, from: string | RegExp, to: string): string {
  const changed = text.replace(from, to);
  if (changed === text) throw new Error(`the built app has no ${String(from)}`);
  return changed;
}

/** A folder holding the next version; the caller removes it. */
export function nextVersion(): string {
  const dir = mkdtempSync(join(tmpdir(), "gallants-next-"));
  cpSync(BUILT, dir, { recursive: true });
  const page = replaceOnce(
    readFileSync(join(dir, PAGE), "utf8"),
    HEAD_ENDS,
    `<meta name="${NEXT_MARK}" content="1" />${HEAD_ENDS}`,
  );
  writeFileSync(join(dir, PAGE), page);
  const revision = createHash("md5").update(page).digest("hex");
  const worker = replaceOnce(
    readFileSync(join(dir, WORKER), "utf8"),
    PAGE_ENTRY,
    `{url:"${PAGE}",revision:"${revision}"}`,
  );
  writeFileSync(join(dir, WORKER), worker);
  return dir;
}

/** Serves one version under the site's headers; with no Keep, none is in reach. */
export async function serveVersion(dir: string | null, keep: string | null) {
  const toKeep = {
    target: keep ?? "",
    rewrite: (path: string) => path.slice(KEEP_PATH.length),
  };
  const server = await preview({
    root: APP_ROOT,
    build: { outDir: dir ?? BUILT },
    preview: {
      port: PORT,
      strictPort: true,
      headers: siteHeaders(),
      ...(keep === null ? {} : { proxy: { [KEEP_PATH]: toKeep } }),
    },
  });
  const url = server.resolvedUrls?.local[0];
  if (url === undefined) throw new Error("vite preview reported no local URL");
  return { url, close: () => server.close() };
}
