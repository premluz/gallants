// Which Order this build belongs to (ADR-032): every chain of role grants ends at the
// Order's founding key, and a build is made for one Order. The key is the build
// setting VITE_ORDER_ROOT_KEY; a build without it does not start, so no key is ever a
// silent default.
import { type Hex, isHex256 } from "@gallants/protocol";

export const ORDER_KEY_SETTING = "VITE_ORDER_ROOT_KEY";

export function orderKeyOf(value: string | undefined): Hex {
  if (value === undefined || !isHex256(value)) {
    throw new Error(
      `${ORDER_KEY_SETTING} must be the Order's founding key, 64 hex characters`,
    );
  }
  return value;
}

export const ORDER_ROOT_KEY: Hex = orderKeyOf(
  import.meta.env.VITE_ORDER_ROOT_KEY,
);
