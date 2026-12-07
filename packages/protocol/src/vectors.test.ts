import { expect, test } from "vitest";
import published from "../vectors/v1.json" with { type: "json" };
import { buildVectors } from "./vectors/build.ts";
import { scenarioEvents } from "./vectors/scenario.ts";
import { verifyEvent } from "./verify.ts";

test("the published test vectors match what this implementation produces", async () => {
  expect(published).toEqual(await buildVectors());
});

test("every scenario event in the vectors is valid or a preserved unknown type", () => {
  const statuses = scenarioEvents().map((event) => verifyEvent(event).status);
  expect(new Set(statuses)).toEqual(new Set(["valid", "unknown"]));
  expect(statuses.filter((status) => status === "unknown")).toHaveLength(1);
});
