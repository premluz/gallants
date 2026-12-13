import { siteHeaders } from "./site-headers.ts";
import type { StackHost } from "./stack-host.ts";

/**
 * TASK-075 on the stack: the proxy serves the built web app at the site's root and the
 * Keep under /keep, each with every header of the table (ADR-033, decisions 1 to 4).
 */
const APP_ROOT_ELEMENT = '<div id="root">';
const KEEP_HELLO = "/hello";

async function withoutHeaders(
  fetcher: typeof fetch,
  address: string,
): Promise<{ response: Response; missing: string[] }> {
  const response = await fetcher(address);
  const missing = Object.entries(siteHeaders())
    .filter(([name, value]) => response.headers.get(name) !== value)
    .map(([name]) => name);
  return { response, missing };
}

/** Throws unless the host serves the app and the Keep from one origin, headers on. */
export async function checkSite(host: StackHost, fetcher: typeof fetch) {
  const app = await withoutHeaders(fetcher, host.site);
  const page = await app.response.text();
  if (!app.response.ok || !page.includes(APP_ROOT_ELEMENT)) {
    throw new Error(`${host.site} does not serve the web app`);
  }
  const keep = await withoutHeaders(fetcher, `${host.url}${KEEP_HELLO}`);
  if (!keep.response.ok) {
    throw new Error(
      `the Keep under ${host.url} answered ${keep.response.status}`,
    );
  }
  const missing = [...app.missing, ...keep.missing];
  if (missing.length > 0) {
    throw new Error(`${host.site} is served without ${missing.join(", ")}`);
  }
  return { app: app.response.status, keep: keep.response.status };
}
