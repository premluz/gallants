// In-memory stand-ins for the vault and the store worker (memoryStore.ts), so the
// services are tested in Node.js.

import type { Hex } from "@gallants/protocol";
import { createAuditService } from "../../audit/auditService.ts";
import { createChronicleService } from "../../chronicle/chronicleService.ts";
import { createAdminService } from "../../circles/adminService.ts";
import { createCircleService } from "../../circles/circleService.ts";
import { createRosterService } from "../../circles/rosterService.ts";
import { createAssistService } from "../../dispatch/assistService.ts";
import { createDispatchService } from "../../dispatch/dispatchService.ts";
import { createIntakeService } from "../../intake/intakeService.ts";
import { createKeepService } from "../../keep/keepService.ts";
import { createModerationService } from "../../moderation/moderationService.ts";
import type { RootSecretVault } from "../../platform/rootSecretVault.ts";
import { createQuestService } from "../../quests/questService.ts";
import { createMemberReports } from "../../reports/memberReports.ts";
import { createAccountService } from "../accountService.ts";
import { memoryStore } from "./memoryStore.ts";

export type { SyncCall } from "./memoryStore.ts";

export const NOW = 1_800_000_000_000;
export const KEEP_URL = "https://keep.example";

function memoryVault(): RootSecretVault {
  let secret: Hex | null = null;
  return {
    hasSecret: async () => secret !== null,
    seal: async (rootSecret) => {
      if (secret !== null) throw new Error("already holds a root secret");
      secret = rootSecret;
    },
    open: async () => {
      if (secret === null) throw new Error("holds no root secret");
      return secret;
    },
  };
}

export function service() {
  const store = memoryStore(() => NOW);
  const vault = memoryVault();
  let opens = 0;
  const accounts = createAccountService({
    vault,
    openStore: async () => {
      opens += 1;
      return store.client;
    },
    now: () => NOW,
    keepUrl: KEEP_URL,
    followUp: async () =>
      (await roster.syncCards()) + (await dispatch.settle()),
  });
  const circles = createCircleService({
    vault,
    store: async () => store.client,
    now: () => NOW,
  });
  const shared = { vault, store: async () => store.client, now: () => NOW };
  const roster = createRosterService(shared);
  const reports = createMemberReports(shared);
  const intake = createIntakeService(shared);
  const dispatch = createDispatchService(shared);
  const assists = createAssistService(shared);
  const chronicle = createChronicleService({ ...shared, keepUrl: KEEP_URL });
  const quests = createQuestService({ ...shared, keepUrl: KEEP_URL });
  const moderation = createModerationService(shared);
  const audit = createAuditService({ ...shared, keepUrl: KEEP_URL });
  const admin = createAdminService(shared);
  const keep = createKeepService({ ...shared, keepUrl: KEEP_URL });
  return {
    admin,
    keep,
    audit,
    quests,
    moderation,
    assists,
    chronicle,
    accounts,
    circles,
    reports,
    intake,
    dispatch,
    roster,
    events: store.events,
    syncs: store.syncs,
    accept: store.accept,
    auditLogs: store.auditLogs,
    opens: () => opens,
    /** The vault and store the services share, for services a test makes itself. */
    shared,
  };
}
