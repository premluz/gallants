// Push registrations on any Keep storage (ADR-029, decision 5): filed per device and
// persona, replaced in place, listed in filing order, removed one persona at a time.
import { ALDA, DARA } from "@gallants/protocol/testing";
import type { Keep } from "../keep.ts";
import { webDevice } from "./pushDevices.ts";

function ensure(condition: boolean, message: string): void {
  if (!condition) throw new Error(`push registrations: ${message}`);
}

export async function pushScenario(keep: Keep): Promise<string> {
  const { wakes } = keep;
  await wakes.register(ALDA.publicKey, webDevice("phone", ["summons"]));
  await wakes.register(DARA.publicKey, webDevice("phone", ["summons"]));
  await wakes.register(ALDA.publicKey, webDevice("tablet", ["role"]));
  await wakes.register(ALDA.publicKey, webDevice("phone", ["membership"]));
  const listed = await wakes.devices();
  const rows = listed.map((d) => `${d.device}:${d.persona === ALDA.publicKey}`);
  ensure(
    rows.join(",") === "phone:true,phone:false,tablet:true",
    `listed ${rows.join(",")}`,
  );
  ensure(listed[0]?.types.join() === "membership", "a re-registration kept");
  await wakes.unregister("phone", ALDA.publicKey);
  const left = (await wakes.devices()).map((d) => d.device);
  ensure(left.join(",") === "phone,tablet", `left ${left.join(",")}`);
  return `${listed.length} registrations filed, one replaced, one removed`;
}
