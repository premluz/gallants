// What the assessment form holds, and the assessment it becomes: only what the Warden
// changed, so the log shows who corrected what (ADR-022, decision 1). Pure.
import { MAX_GALLANTS, URGENCIES, type Urgency } from "@gallants/protocol";
import type { ReportView } from "../store/circleMessages.ts";

const CORRECTABLE = ["description", "place", "contact"] as const;
type Correctable = (typeof CORRECTABLE)[number];

export type AssessmentDraft = Record<Correctable, string> & {
  urgency: Urgency;
  isSensitive: boolean;
  gallants: string;
  note: string;
};

export const GALLANT_COUNTS: readonly string[] = Array.from(
  { length: MAX_GALLANTS },
  (_, n) => String(n + 1),
);

const DEFAULTS = { urgency: "normal", sensitive: "no", gallants: "1" } as const;

export function isUrgency(value: string | null): value is Urgency {
  return URGENCIES.some((level) => level === value);
}

/** The Report as assessed so far, with defaults for marks nobody set. */
function current(report: ReportView): Record<string, string> {
  return { ...DEFAULTS, ...report.fields };
}

export function draftOf(report: ReportView): AssessmentDraft {
  const now = current(report);
  const urgency = now.urgency ?? null;
  return {
    description: now.description ?? "",
    place: now.place ?? "",
    contact: now.contact ?? "",
    urgency: isUrgency(urgency) ? urgency : DEFAULTS.urgency,
    isSensitive: now.sensitive === "yes",
    gallants: now.gallants ?? DEFAULTS.gallants,
    note: "",
  };
}

/** The fields the draft changes, and the note when one was written. */
export function changesOf(
  report: ReportView,
  draft: AssessmentDraft,
): Record<string, string> {
  const now = current(report);
  const wanted: Record<string, string> = {
    urgency: draft.urgency,
    sensitive: draft.isSensitive ? "yes" : "no",
    gallants: draft.gallants,
  };
  for (const field of CORRECTABLE) wanted[field] = draft[field].trim();
  const changes: Record<string, string> = {};
  for (const [field, value] of Object.entries(wanted)) {
    if (value !== "" && value !== now[field]) changes[field] = value;
  }
  if (draft.note.trim() !== "") changes.note = draft.note.trim();
  return changes;
}
