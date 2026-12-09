import { DARA, EDDA } from "@gallants/protocol/testing";
import { FailoverTransport, HttpTransport } from "@gallants/store";
import { afterEach, describe, expect, test } from "vitest";
import { closeAll, httpFixture } from "./testing/http-fixture.ts";
import {
  CIRCLE,
  FOUNDING_IN_CIRCLE,
  report,
  roles,
} from "./testing/scenario.ts";

afterEach(closeAll);

/** Nothing listens here: an address that is down. */
const DOWN = "http://127.0.0.1:9";

describe("TEST-011 in miniature: a device fails over between addresses (REQ-059)", () => {
  test("an unreachable address is skipped and the next one remembered", async () => {
    const { keep, device, transport } = await httpFixture(DARA, null);
    await keep.push([...roles]);
    const keepList = new FailoverTransport("keep:order", [
      new HttpTransport(DOWN, DARA),
      transport,
    ]);
    device.record(report("failover-1", 1));
    const result = await device.sync(keepList, [CIRCLE]);
    expect(result.failed).toBeNull();
    expect(keepList.answering()).toBe(transport.keep);
    expect(device.countEvents(CIRCLE)).toBe(
      FOUNDING_IN_CIRCLE + roles.length + 1,
    );
  });

  test("a refusal is an answer, not a reason to try another address", async () => {
    const first = await httpFixture(EDDA, null);
    const second = await httpFixture(EDDA, null);
    const keepList = new FailoverTransport("keep:order", [
      first.transport,
      second.transport,
    ]);
    await expect(keepList.pull(CIRCLE, null)).rejects.toThrow(/403/);
    expect(keepList.answering()).toBe(first.transport.keep);
  });
});
