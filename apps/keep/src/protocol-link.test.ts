import { canonicalize } from "@gallants/protocol";
import { expect, test } from "vitest";

test("apps/keep imports the shared protocol core", () => {
  expect(canonicalize({ b: 1, a: [true, null] })).toBe(
    '{"a":[true,null],"b":1}',
  );
});
