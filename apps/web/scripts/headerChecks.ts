// TASK-075: the served app carries the site's headers (ADR-033), and the policy among
// them refuses nothing the app does. Read from the preview server, which serves the
// table the stack's proxy imports.

import { siteHeaders } from "@gallants/keep/site-headers";
import type { Browser } from "playwright";
import { VIEWPORT } from "./screenScans.ts";

const POLICY = "Content-Security-Policy";
const TRANSPORT = "Strict-Transport-Security";
/** What the app's own files are asked by: the page, its worker and its manifest. */
const PATHS = ["/", "/sw.js", "/manifest.webmanifest"];
/** All a script source may be: the build's own files, and compiling WebAssembly. */
const SCRIPT_SOURCES = ["'self'", "'wasm-unsafe-eval'"];
const MUST_HOLD: Readonly<Record<string, string>> = {
  "default-src": "'none'",
  "frame-ancestors": "'none'",
  "base-uri": "'none'",
};
const NOTE = "gallantsPolicyRefusal";

function directives(policy: string): Map<string, string> {
  const parts = policy.split(";").map((part) => part.trim().split(/\s+/));
  return new Map(
    parts.map(([name = "", ...values]) => [name, values.join(" ")]),
  );
}

/** What is weaker in a policy than ADR-033 allows. */
export function policyProblems(policy: string): string[] {
  const held = directives(policy);
  const problems = Object.entries(MUST_HOLD)
    .filter(([name, value]) => held.get(name) !== value)
    .map(([name, value]) => `${name} is not ${value}`);
  const scripts = (held.get("script-src") ?? "").split(" ");
  const loose = scripts.filter((source) => !SCRIPT_SOURCES.includes(source));
  if (loose.length > 0 || !scripts.includes("'self'")) {
    problems.push(`script-src allows ${scripts.join(" ")}`);
  }
  if (held.has("script-src-elem") || held.has("script-src-attr")) {
    problems.push("a narrower script directive overrides script-src");
  }
  return problems;
}

async function servedProblems(url: string): Promise<string[]> {
  const expected = siteHeaders();
  const problems: string[] = [];
  for (const path of PATHS) {
    const response = await fetch(new URL(path, url));
    if (!response.ok) problems.push(`${path} answered ${response.status}`);
    for (const [name, value] of Object.entries(expected)) {
      if (response.headers.get(name) !== value) {
        problems.push(`${path} is served without the table's ${name}`);
      }
    }
  }
  if (expected[TRANSPORT] === undefined) problems.push(`no ${TRANSPORT}`);
  return [...problems, ...policyProblems(expected[POLICY] ?? "")];
}

/** What the policy refused while every tab of the app was opened once. */
async function refusals(browser: Browser, url: string): Promise<string[]> {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const refused: string[] = [];
  await context.exposeBinding(NOTE, (_source, what: string) => {
    refused.push(what);
  });
  await context.addInitScript((note) => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const tell: unknown = Reflect.get(window, note);
      if (typeof tell === "function") {
        tell(`${event.violatedDirective} refused ${event.blockedURI}`);
      }
    });
  }, NOTE);
  const page = await context.newPage();
  await page.goto(url);
  const tabs = page.getByRole("tab");
  await tabs.first().waitFor();
  for (const tab of await tabs.all()) {
    await tab.click();
    await page.getByRole("tabpanel").waitFor();
  }
  await context.close();
  return refused;
}

export async function headerProblems(
  browser: Browser,
  url: string,
): Promise<string[]> {
  return [...(await servedProblems(url)), ...(await refusals(browser, url))];
}
