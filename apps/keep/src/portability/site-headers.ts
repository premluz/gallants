// The site's response headers, read from the file the stack's proxy imports (ADR-033,
// decision 4), so the web app's evidence run serves and checks what a deployment
// serves, and the stack's own check reads the same table.
import { readFileSync } from "node:fs";

const TABLE = new URL("../../../../infra/keep/headers.caddy", import.meta.url);
const OPENS = "header {";
const CLOSES = "}";
const HEADER = /^([A-Za-z-]+) "([^"]+)"$/;

/** Lines that say nothing: blank ones, comments and the block's own braces. */
function isSilent(line: string): boolean {
  return (
    line === "" || line.startsWith("#") || line === OPENS || line === CLOSES
  );
}

export function siteHeadersFrom(text: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (isSilent(line)) continue;
    const [, name, value] = HEADER.exec(line) ?? [];
    if (name === undefined || value === undefined) {
      throw new Error(`the header table has a line that is no header: ${line}`);
    }
    headers[name] = value;
  }
  if (Object.keys(headers).length === 0) {
    throw new Error("the header table names no header");
  }
  return headers;
}

export function siteHeaders(): Record<string, string> {
  return siteHeadersFrom(readFileSync(TABLE, "utf8"));
}
