import { once } from "node:events";
import { PostgisContainer } from "../geo/postgis.ts";
import { Keep } from "../keep.ts";
import { createKeepServer } from "../server.ts";
import { erasureScenario } from "../testing/erasure-scenario.ts";
import { mediaScenario } from "../testing/media-scenario.ts";
import { moderationScenario } from "../testing/moderation-scenario.ts";
import { pushScenario } from "../testing/push-scenario.ts";
import { questScenario } from "../testing/quest-scenario.ts";
import { retentionScenario } from "../testing/retention-scenario.ts";
import { ROOT } from "../testing/scenario.ts";
import { SCENARIOS } from "../testing/sync-scenarios.ts";
import { postgresStorage } from "./postgres-storage.ts";

/**
 * EXP-005: TEST-007 to TEST-009 against a Keep whose storage is PostgreSQL, one fresh
 * database per scenario, then the image store of ADR-025, erasure, Quests (ADR-026)
 * moderation (ADR-028) and push registrations (ADR-029).
 * Usage: test:postgres.
 */
const LOOPBACK = "127.0.0.1";

const postgis = PostgisContainer.start("gallants-keep-pg", { publish: true });
try {
  const base = postgis.url;
  if (base === null) throw new Error("PostgreSQL was not published");
  for (const [name, run] of Object.entries(SCENARIOS)) {
    const database = name.toLowerCase().replace("-", "_");
    postgis.sql(`create database ${database}`);
    const keep = await Keep.open(
      postgresStorage(`${base}/${database}`),
      ROOT.publicKey,
    );
    const log: string[] = [];
    const server = createKeepServer(keep, {
      log: (line) => log.push(line),
      now: Date.now,
    });
    server.listen(0, LOOPBACK);
    await once(server, "listening");
    const address = server.address();
    if (address === null || typeof address === "string")
      throw new Error("Keep not on TCP");
    try {
      const result = await run({
        url: `http://${LOOPBACK}:${address.port}`,
        port: () => address.port,
      });
      console.log(`POSTGRES ${name} passed ${JSON.stringify(result)}`);
    } catch (error) {
      console.error(`POSTGRES ${name} failed\n${log.join("\n")}`);
      throw error;
    } finally {
      server.closeAllConnections();
      server.close();
      await keep.close();
    }
  }
  postgis.sql("create database media");
  const keep = await Keep.open(
    postgresStorage(`${base}/media`),
    ROOT.publicKey,
  );
  try {
    console.log(`POSTGRES media passed: ${await mediaScenario(keep)}`);
  } finally {
    await keep.close();
  }
  postgis.sql("create database erasure");
  const erasing = postgresStorage(`${base}/erasure`);
  const erasingKeep = await Keep.open(erasing, ROOT.publicKey);
  try {
    const result = await erasureScenario(erasingKeep, erasing);
    console.log(`POSTGRES erasure passed: ${result}`);
  } finally {
    await erasingKeep.close();
  }
  postgis.sql("create database quests");
  const questKeep = await Keep.open(
    postgresStorage(`${base}/quests`),
    ROOT.publicKey,
  );
  try {
    console.log(`POSTGRES quests passed: ${await questScenario(questKeep)}`);
  } finally {
    await questKeep.close();
  }
  postgis.sql("create database moderation");
  const moderating = postgresStorage(`${base}/moderation`);
  const clock = { now: 0 };
  const moderationKeep = await Keep.open(
    moderating,
    ROOT.publicKey,
    undefined,
    () => clock.now,
  );
  try {
    const result = await moderationScenario(moderationKeep, moderating, clock);
    console.log(`POSTGRES moderation passed: ${result}`);
  } finally {
    await moderationKeep.close();
  }
  postgis.sql("create database retention");
  const retaining = postgresStorage(`${base}/retention`);
  const retentionClock = { now: 0 };
  const retentionKeep = await Keep.open(
    retaining,
    ROOT.publicKey,
    undefined,
    () => retentionClock.now,
  );
  try {
    const result = await retentionScenario(
      retentionKeep,
      retaining,
      retentionClock,
    );
    console.log(`POSTGRES retention passed: ${result}`);
  } finally {
    await retentionKeep.close();
  }
  postgis.sql("create database push");
  const pushKeep = await Keep.open(
    postgresStorage(`${base}/push`),
    ROOT.publicKey,
  );
  try {
    console.log(`POSTGRES push passed: ${await pushScenario(pushKeep)}`);
  } finally {
    await pushKeep.close();
  }
} finally {
  postgis.stop();
}
