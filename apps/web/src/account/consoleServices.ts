// The moderation, audit, Circle administration and Keep console services (ADR-028),
// notifications (ADR-029) and account deletion (ADR-034), one per page like the
// others in service.ts, made from the same vault and store.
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
import { idbPrefs } from "../notices/noticePrefs.ts";
import {
  createNoticeService,
  type NoticeService,
} from "../notices/noticeService.ts";
import { browserPush } from "../notices/pushPort.ts";
import { keepUrl } from "../order.ts";
import { forgetDeviceSecrets } from "../platform/deviceVault.ts";
import { deletionMark, wipeDevice } from "../platform/deviceWipe.ts";
import {
  type AccountDeletion,
  createAccountDeletion,
} from "./accountDeletion.ts";
import { recoveryBundles, sharedDeps } from "./service.ts";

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

let notices: NoticeService | null = null;

export function noticeService(): NoticeService {
  notices ??= createNoticeService({
    ...sharedDeps(),
    keepUrl: keepUrl(),
    prefs: idbPrefs(indexedDB),
    push: browserPush(),
  });
  return notices;
}

let deletion: AccountDeletion | null = null;

export function accountDeletion(): AccountDeletion {
  deletion ??= createAccountDeletion({
    ...sharedDeps(),
    keepUrl: keepUrl(),
    mark: deletionMark(window.localStorage),
    forgetPush: () => noticeService().forgetDevice(),
    forgetBundles: () => recoveryBundles().forget(),
    wipeDevice: async () => {
      await forgetDeviceSecrets();
      await wipeDevice(indexedDB, window.localStorage);
    },
  });
  return deletion;
}
