// Notifications for this device's personas (ADR-029, decisions 1, 5, 9 to 11): the list
// derived by the store, read marks, preferences kept on the device, and web push, which
// registers both personas with the Keep under one device id.
import type { Hex, KeyPair } from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import type { NoticeItem } from "../store/noticeMessages.ts";
import {
  type NoticePrefs,
  type PrefsStore,
  settingFor,
  wakeTypes,
} from "./noticePrefs.ts";
import type { PushPort } from "./pushPort.ts";

export type NoticeDeps = CircleDeps & {
  keepUrl: string;
  prefs: PrefsStore;
  push: PushPort | null;
};

export type CircleName = { scope: string; name: string };

export type NoticesScreenView = {
  items: NoticeItem[];
  unread: number;
  prefs: NoticePrefs;
  circles: CircleName[];
  canPush: boolean;
};

export class NoticeError extends Error {
  constructor(what: string) {
    super(`Notifications: ${what}`);
    this.name = "NoticeError";
  }
}

function keyOf(answer: unknown): string {
  const web = typeof answer === "object" && answer !== null && "web" in answer;
  if (!web || typeof answer.web !== "string") {
    throw new NoticeError("this Keep has no web push configured");
  }
  return answer.web;
}

export function createNoticeService(deps: NoticeDeps) {
  const writer = createCircleWriter(deps);
  const both = async (): Promise<KeyPair[]> => {
    const { named, masked } = await writer.personas();
    return [named, masked];
  };

  async function circles(): Promise<CircleName[]> {
    const store = await deps.store();
    const lists = await Promise.all(
      (await both()).map((p) => store.circles(p.publicKey)),
    );
    const byScope = new Map(lists.flat().map((c) => [c.scope, c.name]));
    return [...byScope].map(([scope, name]) => ({ scope, name }));
  }

  async function register(prefs: NoticePrefs, device: string): Promise<void> {
    const store = await deps.store();
    const [first] = await both();
    if (deps.push === null || first === undefined) {
      throw new NoticeError("this browser cannot receive push");
    }
    const answer = await store.pushDevice(deps.keepUrl, first, {
      method: "GET",
      path: "/push/key",
      body: null,
    });
    const subscription = await deps.push.subscribe(keyOf(answer));
    const scopes = (await circles()).map((c) => c.scope);
    const types = wakeTypes(prefs, scopes);
    const body = { device, platform: "web", ...subscription, types };
    for (const persona of await both()) {
      await store.pushDevice(deps.keepUrl, persona, {
        method: "PUT",
        path: "/push",
        body,
      });
    }
  }

  async function unregister(device: string): Promise<void> {
    const store = await deps.store();
    const path = `/push?device=${device}`;
    for (const persona of await both()) {
      await store.pushDevice(deps.keepUrl, persona, {
        method: "DELETE",
        path,
        body: null,
      });
    }
    await deps.push?.unsubscribe();
  }

  /** Keeps the choice, then brings the Keep in line with it. */
  async function settle(prefs: NoticePrefs): Promise<void> {
    await deps.prefs.write(prefs);
    if (prefs.device === null) return;
    if (prefs.isPushOn) await register(prefs, prefs.device);
    else await unregister(prefs.device);
    await deps.prefs.write({ ...prefs, isRegistered: prefs.isPushOn });
  }

  // One change at a time: each reads the record as stored, so two changes made from
  // the same drawn screen both hold, whichever is saved first.
  let last: Promise<void> = Promise.resolve();
  function inTurn(work: () => Promise<void>): Promise<void> {
    const mine = last.then(work, work);
    last = mine.catch(() => undefined);
    return mine;
  }

  return {
    async view(): Promise<NoticesScreenView> {
      const prefs = await deps.prefs.read();
      const personas: Hex[] = (await both()).map((p) => p.publicKey);
      const { items } = await (await deps.store()).notices(personas);
      const shown = items.filter(
        (i) => settingFor(prefs, i.scope, i.type) !== "off",
      );
      const unread = shown.filter((item) => !item.read).length;
      const canPush = deps.push !== null;
      return { items: shown, unread, prefs, circles: await circles(), canPush };
    },
    async markRead(keys: readonly string[]): Promise<void> {
      await (await deps.store()).readNotices(keys);
    },
    /** Kept at once; with push on, the Keep learns the types that may wake. */
    changePrefs(change: PrefsChange): Promise<void> {
      return inTurn(async () => {
        const prefs = change(await deps.prefs.read());
        await (prefs.isPushOn ? settle(prefs) : deps.prefs.write(prefs));
      });
    },
    setPush(isOn: boolean): Promise<void> {
      return inTurn(async () => {
        const prefs = await deps.prefs.read();
        if (isOn && (await deps.push?.permit()) !== "granted") {
          throw new NoticeError("the browser did not allow notifications");
        }
        const device = prefs.device ?? randomId();
        await settle({ ...prefs, device, isPushOn: isOn });
      });
    },
    /** A choice made offline reaches the Keep once online (decision 11). */
    reconcile(): Promise<void> {
      return inTurn(async () => {
        const prefs = await deps.prefs.read();
        if (prefs.isPushOn || prefs.isRegistered) await settle(prefs);
      });
    },
    /** Takes this device off the Keep's push list, if it was put there (ADR-034). */
    forgetDevice(): Promise<void> {
      return inTurn(async () => {
        const prefs = await deps.prefs.read();
        if (prefs.isRegistered) await settle({ ...prefs, isPushOn: false });
      });
    },
  };
}

export type NoticeService = ReturnType<typeof createNoticeService>;

/** A change to the preferences as stored, not as a screen last drew them. */
export type PrefsChange = (stored: NoticePrefs) => NoticePrefs;
