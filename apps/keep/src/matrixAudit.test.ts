// TEST-020 for view_audit_log on the Keep (ADR-028, decision 7): `GET /audit` serves a
// Circle's headers exactly when the cell says "yes". The Seneschal is refused a Circle
// it does not steward.
import { CIRCLE } from "@gallants/protocol/testing";
import { beforeAll, describe, expect, test } from "vitest";
import { NotAllowed } from "./audit.ts";
import type { Keep } from "./keep.ts";
import { HOLDERS } from "./testing/matrix.ts";
import { openMatrixKeep } from "./testing/matrixKeep.ts";
import { AUDITED } from "./testing/matrixModeration.ts";
import { specAllowance, specMatrix } from "./testing/specMatrix.ts";

const SPEC = specMatrix();
let keep: Keep;

beforeAll(async () => {
  keep = await openMatrixKeep();
});

describe("the Keep refuses the audit log (TEST-020)", () => {
  test.each(HOLDERS.map((holder) => ({ holder })))(
    `${AUDITED} by $holder.role`,
    async ({ holder }) => {
      const isAllowed = specAllowance(SPEC, AUDITED, holder.role) === "yes";
      const read = keep.audit.page(CIRCLE, null, holder.keys.publicKey);
      if (isAllowed) {
        const page = await read;
        expect(page.headers.length).toBeGreaterThan(0);
        expect(page.headers.every((header) => header.payload === null)).toBe(
          true,
        );
      } else {
        await expect(read).rejects.toBeInstanceOf(NotAllowed);
      }
    },
  );
});
