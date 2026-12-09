// A Circle is named by its founding key (ADR-020, decision 1): the root of its authority
// chain is read from the scope name, with no registry to ask.
import { canonicalize } from "../canonical.ts";
import { type Hex, isHex256, sha256Hex } from "../crypto.ts";

export const CIRCLE_SCOPE_PREFIX = "circle:";
export const CIRCLE_KINDS = ["chapter", "fellowship"] as const;
export type CircleKind = (typeof CIRCLE_KINDS)[number];
export const VISORS = ["named", "masked"] as const;
export type Visor = (typeof VISORS)[number];

const MEMBERSHIP_CONTEXT = "gallants/v1/membership";
// Entity ids are 128 bits (SPEC-003).
const ENTITY_HEX_LENGTH = 32;

export function isCircleKind(value: unknown): value is CircleKind {
  return CIRCLE_KINDS.some((kind) => kind === value);
}

export function isVisor(value: unknown): value is Visor {
  return VISORS.some((visor) => visor === value);
}

export function circleScopeOf(foundingKey: Hex): string {
  return CIRCLE_SCOPE_PREFIX + foundingKey;
}

/** The founding key a Circle scope is named by; null for any other scope. */
export function foundingKeyOf(scope: string): Hex | null {
  if (!scope.startsWith(CIRCLE_SCOPE_PREFIX)) return null;
  const key = scope.slice(CIRCLE_SCOPE_PREFIX.length);
  return isHex256(key) ? key : null;
}

/** The root a scope's chain of grants ends at: its founding key, or the Order's. */
export function rootOfScope(scope: string, orderRoot: Hex): Hex {
  return foundingKeyOf(scope) ?? orderRoot;
}

/** One membership entity per persona and Circle, so every party computes the same id. */
export function membershipEntity(scope: string, persona: Hex): Hex {
  const digest = sha256Hex(
    canonicalize({ context: MEMBERSHIP_CONTEXT, scope, persona }),
  );
  return digest.slice(0, ENTITY_HEX_LENGTH);
}
