// TASK-075: the table the proxy serves holds the policy ADR-033 decided, and a line
// that is no header stops the reader instead of being skipped.
import { expect, test } from "vitest";
import { siteHeaders, siteHeadersFrom } from "./site-headers.ts";

const POLICY = "Content-Security-Policy";
const LOOSE = ["'unsafe-inline'", "'unsafe-eval'", "http:", "https:", " *"];

test("the table carries the policy, the transport rule and no framing", () => {
  const headers = siteHeaders();
  const policy = headers[POLICY] ?? "";
  expect(policy).toContain("default-src 'none'");
  expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval';");
  expect(policy).toContain("style-src 'self';");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(LOOSE.filter((source) => policy.includes(source))).toEqual([]);
  // The list finds what it looks for.
  const weak = `${policy}; style-src 'self' 'unsafe-inline' https: *`;
  expect(LOOSE.filter((source) => weak.includes(source))).toEqual([
    "'unsafe-inline'",
    "https:",
    " *",
  ]);
  expect(headers["Strict-Transport-Security"]).toMatch(/^max-age=\d{8}/);
  expect(headers["X-Content-Type-Options"]).toBe("nosniff");
  expect(headers["Referrer-Policy"]).toBe("no-referrer");
});

test("a line that is no header is refused", () => {
  const text = 'header {\n\tX-One "1"\n\tX-Two unquoted\n}';
  expect(() => siteHeadersFrom(text)).toThrow("X-Two unquoted");
  expect(() => siteHeadersFrom("header {\n}")).toThrow("names no header");
  expect(siteHeadersFrom('# why\nheader {\n\tX-One "1"\n}')).toEqual({
    "X-One": "1",
  });
});
