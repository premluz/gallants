// The moderation, audit, Circle administration and Keep console services (ADR-028), one per page like the others in
// service.ts, made from the same vault and store.
import {
  type AuditService,
  createAuditService,
} from "../audit/auditService.ts";
import {
  type AdminService,
  createAdminService,
} from "../circles/adminService.ts";
import { createKeepService, type KeepService } from "../keep/keepService.ts";
import {
  createModerationService,
  type ModerationService,
} from "../moderation/moderationService.ts";
import { keepUrl } from "../order.ts";
import { sharedDeps } from "./service.ts";

let moderation: ModerationService | null = null;
let audit: AuditService | null = null;

export function moderationService(): ModerationService {
  moderation ??= createModerationService(sharedDeps());
  return moderation;
}

export function auditService(): AuditService {
  audit ??= createAuditService({ ...sharedDeps(), keepUrl: keepUrl() });
  return audit;
}

let admin: AdminService | null = null;

export function adminService(): AdminService {
  admin ??= createAdminService(sharedDeps());
  return admin;
}

let keep: KeepService | null = null;

export function keepService(): KeepService {
  keep ??= createKeepService({ ...sharedDeps(), keepUrl: keepUrl() });
  return keep;
}
