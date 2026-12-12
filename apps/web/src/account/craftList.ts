// The Order's two-level list of crafts as the interface uses it (SPEC-007, REQ-066):
// the copy bundled with the build, overridden and extended by the Order's own skill
// entries once the device has synced them.
import { CRAFT_GROUPS, CRAFTS } from "../fixtures.ts";
import type { SkillsView } from "../store/skillMessages.ts";

export interface CraftGroup {
  id: string;
  label: string;
}

export interface Craft {
  id: string;
  group: string;
  label: string;
  /** Shown as unconfirmed until a Steward has seen a credential (REQ-067). */
  isRegulated: boolean;
  /** No longer offered, but still named where a member holds it. */
  isRetired: boolean;
}

export interface CraftList {
  groups: readonly CraftGroup[];
  crafts: readonly Craft[];
}

// Field names of a `skill.set` entry (SPEC-007). An entry without a group is a group.
export const FIELD = {
  label: "label",
  group: "group",
  regulated: "regulated",
  retired: "retired",
} as const;
export const YES = "yes";

type Fields = { readonly [name: string]: string };

function bundledFields(): Map<string, Fields> {
  const entries = new Map<string, Fields>();
  for (const { id, label } of CRAFT_GROUPS) entries.set(id, { label });
  for (const craft of CRAFTS) {
    entries.set(craft.id, {
      label: craft.label,
      group: craft.group,
      regulated: craft.isRegulated === true ? YES : "",
    });
  }
  return entries;
}

/** The bundled copy with the Order's entries laid over it, field by field. */
export function craftListOf(skills: SkillsView): CraftList {
  const entries = bundledFields();
  for (const [key, skill] of Object.entries(skills)) {
    entries.set(key, { ...entries.get(key), ...skill.fields });
  }
  const groups: CraftGroup[] = [];
  const crafts: Craft[] = [];
  for (const [id, fields] of entries) {
    const label = fields[FIELD.label] ?? id;
    const group = fields[FIELD.group] ?? "";
    if (group === "") groups.push({ id, label });
    else {
      crafts.push({
        id,
        group,
        label,
        isRegulated: fields[FIELD.regulated] === YES,
        isRetired: fields[FIELD.retired] === YES,
      });
    }
  }
  return { groups, crafts };
}

export const BUNDLED_CRAFT_LIST: CraftList = craftListOf({});

export function craftOf(list: CraftList, id: string): Craft | null {
  return list.crafts.find((craft) => craft.id === id) ?? null;
}

/** A craft the list does not know keeps its key as its name. */
export function craftLabel(list: CraftList, id: string): string {
  return craftOf(list, id)?.label ?? id;
}

/** What a member may pick, by group, without retired crafts or the ones in `held`. */
export function pickableByGroup(
  list: CraftList,
  held: readonly string[],
): { group: CraftGroup; crafts: Craft[] }[] {
  const open = list.crafts.filter(
    (craft) => !craft.isRetired && !held.includes(craft.id),
  );
  const named = list.groups.map((group) => ({
    group,
    crafts: open.filter((craft) => craft.group === group.id),
  }));
  // A craft filed under a group the list never names still has to be reachable.
  const known = new Set(list.groups.map((group) => group.id));
  const strays = [...new Set(open.map((craft) => craft.group))]
    .filter((id) => !known.has(id))
    .map((id) => ({
      group: { id, label: id },
      crafts: open.filter((craft) => craft.group === id),
    }));
  return [...named, ...strays].filter((section) => section.crafts.length > 0);
}
