// The private link a Visitor follows a Report with (ADR-021, decision 5). The code
// sits in the URL fragment, which a browser never sends to a server.

/** The public form's place in the app; the status page adds the code after it. */
export const REPORT_ROUTE = "#/report";
const CODE_PREFIX = `${REPORT_ROUTE}/`;

export function isReportRoute(hash: string): boolean {
  return hash === REPORT_ROUTE || hash.startsWith(CODE_PREFIX);
}

/** The status code in the fragment, or null on the form's own route. */
export function codeFromHash(hash: string): string | null {
  if (!hash.startsWith(CODE_PREFIX)) return null;
  const code = hash.slice(CODE_PREFIX.length);
  return code === "" ? null : code;
}

/** `page` is the app's address without a fragment. */
export function statusLinkOf(page: string, code: string): string {
  return `${page.split("#")[0] ?? page}${CODE_PREFIX}${code}`;
}
