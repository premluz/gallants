import { createContext, useCallback, useEffect, useState } from "react";
import type { AccountService } from "./accountService.ts";
import { BUNDLED_CRAFT_LIST, type CraftList } from "./craftList.ts";

/** The craft list every picker and label reads; the bundled copy until one is loaded. */
export const CraftListContext = createContext<CraftList>(BUNDLED_CRAFT_LIST);

/**
 * The list as the device holds it, and `reload` for after a sync, which may have
 * brought the Order's newer entries. A failed read keeps the list already shown and is
 * reported on the console with its cause.
 */
export function useCraftList(service: AccountService) {
  const [list, setList] = useState(BUNDLED_CRAFT_LIST);
  const reload = useCallback(
    () =>
      service.crafts().then(setList, (error: unknown) => {
        console.error("Craft list: could not be read from the store", error);
      }),
    [service],
  );
  useEffect(() => {
    void reload();
  }, [reload]);
  return { list, reload };
}
