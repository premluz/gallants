import { protocolPackageName } from "@gallants/protocol";
import { expect, test } from "vitest";

test("apps/keep imports the shared protocol core", () => {
  expect(protocolPackageName()).toBe("@gallants/protocol");
});
