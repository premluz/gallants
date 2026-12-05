import { expect, test } from "vitest";
import { canonicalize, isJson } from "./canonical.ts";

test("members are sorted by UTF-16 code units, as in RFC 8785 section 3.2.3", () => {
  const input = {
    "€": "Euro Sign",
    "\r": "Carriage Return",
    דּ: "Hebrew Letter Dalet With Dagesh",
    "1": "One",
    "😀": "Emoji: Grinning Face",
    "\u0080": "Control",
    ö: "Latin Small Letter O With Diaeresis",
  };
  const order = [...canonicalize(input).matchAll(/":"([^"]+)"/g)].map(
    (m) => m[1],
  );
  expect(order).toEqual([
    "Carriage Return",
    "One",
    "Control",
    "Latin Small Letter O With Diaeresis",
    "Euro Sign",
    "Emoji: Grinning Face",
    "Hebrew Letter Dalet With Dagesh",
  ]);
});

test("strings are escaped as in RFC 8785 section 3.2.2.2", () => {
  expect(canonicalize('€$\u000f\nA\'B"\\\\"/')).toBe(
    '"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"',
  );
});

test("nesting, literals and whitespace", () => {
  expect(canonicalize({ b: [3, { z: null, a: true }], a: -0 })).toBe(
    '{"a":0,"b":[3,{"a":true,"z":null}]}',
  );
});

test("values outside the canonical subset are refused", () => {
  expect(() => canonicalize(1.5)).toThrow(TypeError);
  expect(() => canonicalize(2 ** 53)).toThrow(TypeError);
  expect(() => canonicalize("\ud800")).toThrow(TypeError);
  expect(isJson({ a: 1.5 })).toBe(false);
  expect(isJson({ a: undefined })).toBe(false);
  expect(isJson({ a: ["x", 1, null, false] })).toBe(true);
});
