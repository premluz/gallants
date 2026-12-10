// What the Report form holds while it is filled in, and the payload it becomes
// (SPEC-008; ADR-021, decision 3). Pure.
import {
  REPORT_SUBJECTS,
  REPORT_TIMES,
  type ReportForm,
} from "@gallants/protocol";

export type Subject = (typeof REPORT_SUBJECTS)[number];
export type Timing = (typeof REPORT_TIMES)[number];

export interface ReportDraft {
  subject: Subject;
  /** Asked only when the Report is about someone else. */
  subjectKnows: string | null;
  craft: string | null;
  description: string;
  placeId: string | null;
  address: string;
  when: Timing;
  whenDetail: string;
  contact: string;
  contactTime: string;
  reporterContact: string;
  notes: string;
}

export const EMPTY_REPORT: ReportDraft = {
  subject: "self",
  subjectKnows: null,
  craft: null,
  description: "",
  placeId: null,
  address: "",
  when: "now",
  whenDetail: "",
  contact: "",
  contactTime: "",
  reporterContact: "",
  notes: "",
};

export type ProblemField =
  | "subjectKnows"
  | "craft"
  | "description"
  | "placeId"
  | "address"
  | "whenDetail"
  | "contact";

export function isSubject(value: string): value is Subject {
  return (REPORT_SUBJECTS as readonly string[]).includes(value);
}

export function isTiming(value: string): value is Timing {
  return (REPORT_TIMES as readonly string[]).includes(value);
}

const isBlank = (text: string) => text.trim() === "";

/** The answers still missing, by field. */
export function problemsOf(draft: ReportDraft): ReadonlySet<ProblemField> {
  const problems = new Set<ProblemField>();
  if (draft.subject === "other" && draft.subjectKnows === null) {
    problems.add("subjectKnows");
  }
  if (draft.craft === null) problems.add("craft");
  if (isBlank(draft.description)) problems.add("description");
  if (draft.placeId === null) problems.add("placeId");
  if (isBlank(draft.address)) problems.add("address");
  if (draft.when !== "now" && isBlank(draft.whenDetail)) {
    problems.add("whenDetail");
  }
  if (isBlank(draft.contact)) problems.add("contact");
  return problems;
}

/** Null until every required answer is present. `cell` is the picked area's cell. */
export function formOf(
  draft: ReportDraft,
  cell: string | null,
): ReportForm | null {
  if (problemsOf(draft).size > 0 || draft.craft === null || cell === null) {
    return null;
  }
  const optional = {
    subject_knows: draft.subject === "other" ? (draft.subjectKnows ?? "") : "",
    when_detail: draft.when === "now" ? "" : draft.whenDetail,
    contact_time: draft.contactTime,
    reporter_contact: draft.reporterContact,
    notes: draft.notes,
  };
  const filled = Object.entries(optional)
    .map(([field, text]) => [field, text.trim()] as const)
    .filter(([, text]) => text !== "");
  return {
    subject: draft.subject,
    craft: draft.craft,
    description: draft.description.trim(),
    place: draft.address.trim(),
    cell,
    when: draft.when,
    contact: draft.contact.trim(),
    ...Object.fromEntries(filled),
  };
}
