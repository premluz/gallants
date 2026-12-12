// The unread count on the notifications tab, read again whenever the tab changes; and,
// once a page, a push choice made offline sent on to the Keep (ADR-029, decision 11).
import { useEffect, useState } from "react";
import { noticeService } from "../account/consoleServices.ts";
import { accountService } from "../account/service.ts";

export function useUnread(screen: string): number {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    void noticeService()
      .reconcile()
      .catch((error: unknown) =>
        console.error("Notifications: push could not reach the Keep", error),
      );
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each change of tab rereads
  useEffect(() => {
    const read = async () => {
      if ((await accountService().load()) === null) return;
      setUnread((await noticeService().view()).unread);
    };
    read().catch((error: unknown) =>
      console.error("Notifications: the unread count could not be read", error),
    );
  }, [screen]);
  return unread;
}
