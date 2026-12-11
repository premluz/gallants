import { expect, test } from "vitest";
import { contactHint } from "./contactCheck.ts";

test("a phone number or street address in a post is flagged", () => {
  expect(contactHint("Call me on +44 20 7946 0000 tonight")).toBe("phone");
  expect(contactHint("ring 555-0142-77")).toBe("phone");
  expect(contactHint("She lives at 4 Invented Lane")).toBe("address");
  expect(contactHint("Drop it at 12b Mill Street please")).toBe("address");
});

test("ordinary news is not flagged", () => {
  expect(contactHint("The hall opens at 9 on Saturday")).toBeNull();
  expect(contactHint("3 Gallants helped with a move in 2026")).toBeNull();
  expect(contactHint("We need 12 chairs and 2 tables")).toBeNull();
});
