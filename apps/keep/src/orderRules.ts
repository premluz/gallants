// Who is a member of the Order (ADR-025, decision 1): admitted to a recognized Circle,
// or holding an Order grant of a role the table lets read the Order. Only the Keep
// holds every scope, so only the Keep can tell; it serves `members` and admits Order
// comments and reactions by this.
import {
  EVENT,
  type Hex,
  ORDER_SCOPE,
  ROLES,
  roleAllows,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { NO_ENTITY, RECOGNITION_TYPES } from "./ruleTables.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

type Load = (
  scope: string,
  entity: string,
  types: readonly string[],
) => Promise<SignedEvent[]>;

/** What the Circle rules already decide, asked here per Circle. */
export type CircleQuestions = {
  isRecognized(scope: string): Promise<boolean>;
  isMember(scope: string, persona: Hex): Promise<boolean>;
};

const READS_ORDER = ROLES.filter((role) =>
  roleAllows(role, "read_order_content"),
);

export class OrderRules {
  private readonly load: Load;
  private readonly storage: KeepStorage;
  private readonly root: Hex;
  private readonly circles: CircleQuestions;

  constructor(
    load: Load,
    storage: KeepStorage,
    root: Hex,
    circles: CircleQuestions,
  ) {
    this.load = load;
    this.storage = storage;
    this.root = root;
    this.circles = circles;
  }

  async isMember(persona: Hex): Promise<boolean> {
    const order = await this.load(ORDER_SCOPE, NO_ENTITY, RECOGNITION_TYPES);
    const readers = scopeReaders(order, ORDER_SCOPE, this.root);
    if (READS_ORDER.some((role) => readers.holds(persona, role))) return true;
    const { circles } = this;
    for (const scope of await this.storage.circlesOf(
      persona,
      EVENT.roleGranted,
    )) {
      const admitted =
        (await circles.isRecognized(scope)) &&
        (await circles.isMember(scope, persona));
      if (admitted) return true;
    }
    return false;
  }
}
