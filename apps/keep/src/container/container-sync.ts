import { ROOT } from "../testing/scenario.ts";
import { SCENARIOS } from "../testing/sync-scenarios.ts";
import { buildKeepImage, KeepContainer } from "./keep-container.ts";

buildKeepImage();
for (const [name, run] of Object.entries(SCENARIOS)) {
  const keep = await KeepContainer.start(
    `gallants-${name.toLowerCase()}`,
    ROOT.publicKey,
  );
  try {
    console.log(`CONTAINER ${name} passed ${JSON.stringify(await run(keep))}`);
  } catch (error) {
    console.error(`CONTAINER ${name} failed\n${keep.logs()}`);
    throw error;
  } finally {
    keep.stop();
  }
}
