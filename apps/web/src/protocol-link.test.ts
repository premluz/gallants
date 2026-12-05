import { protocolPackageName } from "@gallants/protocol";
import { expect, test } from "vitest";

test("apps/web imports the shared protocol core", () => {
  expect(protocolPackageName()).toBe("@gallants/protocol");
});
