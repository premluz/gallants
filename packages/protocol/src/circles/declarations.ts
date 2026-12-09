// Facts a persona states about itself in a Circle, indexed for the authority checks of
// ADR-020: the visor each join declares (decision 8) and the vouches given (decision 7).
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT, readText } from "../schemas.ts";
import { membershipEntity } from "./scope.ts";

type Declared = { lamport: number; named: boolean };

/** `scope|persona`: indexes are shared by every scope in one reduction. */
const keyOf = (scope: string, persona: Hex) => `${scope}|${persona}`;

export interface Declarations {
  /** Whether the persona's latest join below `lamport` declared the named visor. */
  isNamedBefore(scope: string, persona: Hex, lamport: number): boolean;
  /** Vouch events in the scope naming `member`, below `lamport`, not by `member`. */
  vouchesFor(scope: string, member: Hex, lamport: number): SignedEvent[];
}

/** `ordered` is in protocol order, so the last declaration below a lamport is the latest. */
export function indexDeclarations(
  ordered: readonly SignedEvent[],
): Declarations {
  const visors = new Map<string, Declared[]>();
  const vouches = new Map<string, SignedEvent[]>();
  for (const event of ordered) {
    const { type, scope, author, lamport } = event.header;
    if (event.payload === null) continue;
    // A join on another entity is skipped by the membership reducer; it declares nothing.
    if (
      type === EVENT.membershipJoined &&
      event.header.entity === membershipEntity(scope, author)
    ) {
      const list = visors.get(keyOf(scope, author)) ?? [];
      list.push({ lamport, named: event.payload.visor === "named" });
      visors.set(keyOf(scope, author), list);
    } else if (type === EVENT.vouchGiven) {
      const member = readText(event.payload, "member");
      if (member === author) continue;
      const list = vouches.get(keyOf(scope, member)) ?? [];
      list.push(event);
      vouches.set(keyOf(scope, member), list);
    }
  }
  return {
    isNamedBefore(scope, persona, lamport) {
      const before = (visors.get(keyOf(scope, persona)) ?? []).filter(
        (declared) => declared.lamport < lamport,
      );
      return before.at(-1)?.named ?? false;
    },
    vouchesFor(scope, member, lamport) {
      return (vouches.get(keyOf(scope, member)) ?? []).filter(
        (vouch) => vouch.header.lamport < lamport,
      );
    },
  };
}
