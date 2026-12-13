// Interface text for Reports, kept beside COPY until REQ-141 moves it into translation
// files. Every flow says what happens offline (PRIN-002).
export const REPORT_COPY = {
  heading: "Report someone who needs help",
  intro:
    "You do not need an account. A Warden of the local Chapter reads your Report and may contact you. This form needs a connection.",
  emergency: {
    title: "Gallants is not an emergency service",
    withNumber: (number: string) =>
      `If someone is in danger or needs urgent medical help, call ${number} now.`,
    generic:
      "If someone is in danger or needs urgent medical help, call your local emergency number now.",
  },
  sensitive: {
    title: "Share only what a helper needs",
    description:
      "Leave out diagnoses, finances, beliefs and anything else private unless help is impossible without it. Wardens read this Report, and the helper sees the address and contact only after accepting.",
  },
  subject: "Who needs help",
  subjects: { self: "I do", other: "Someone else" },
  subjectKnows: "Do they know about this Report?",
  subjectKnowsMissing: "Say whether they know.",
  knows: { yes: "Yes", no: "No", unknown: "I am not sure" },
  craft: "What kind of help",
  craftMissing: "Pick the kind of help.",
  description: "What is needed",
  descriptionHint: "A sentence or two: what to do, and for how long.",
  descriptionMissing: "Say what is needed.",
  place: "Area",
  placeHint: "The area where help is needed.",
  placeMissing: "Pick the area.",
  address: "Address",
  addressMissing: "Give the address where help is needed.",
  when: "When",
  times: {
    now: "As soon as possible",
    by: "By a date",
    recurring: "Regularly",
  },
  whenDetail: { by: "By when", recurring: "How often" },
  whenDetailMissing: "Say when.",
  contact: "How to reach the person",
  contactHint: "A phone number or another way to reach them.",
  contactMissing: "Say how to reach the person.",
  contactTime: "Best time to reach them",
  reporterContact: "How to reach you",
  reporterContactHint:
    "So a Warden can ask you a question. You can also follow the Report with your private link.",
  notes: "Anything the helper must know",
  notesHint: "Access, language, mobility.",
  submit: "Send the Report",
  sending:
    "Sending: your device is doing a short calculation the Keep asks for",
  coverage: {
    looking: "Finding the Chapter for this area",
    chapter: (name: string) => `Your Report goes to the Chapter ${name}.`,
    order:
      "No Chapter covers this area yet. Your Report goes to the Order, which passes it on.",
    membersOnly: (name: string) =>
      `The Chapter ${name} takes Reports from its members only. If you are a member, report from the app.`,
    offline:
      "This form could not reach the Keep. Check your connection and pick the area again.",
  },
  refused: {
    title: "The Report was not sent",
    reasons: {
      rate_limited:
        "Too many Reports came from this connection or for this contact. Try again later, or call the emergency number if it is urgent.",
      members_only: "This Chapter takes Reports from its members only.",
    } as Readonly<Record<string, string>>,
    other: (reason: string) => `The Keep refused it (${reason}). Try again.`,
  },
  failed: "The Report could not be sent. Check your connection and try again.",
  sent: {
    heading: "Your Report was sent",
    intro:
      "Keep this private link. It is the only way to follow your Report, add information or withdraw it. Anyone who has it can read the Report, so do not share it, and remember it stays in this browser's history.",
    link: "Private link",
    open: "Follow my Report",
    another: "Send another Report",
  },
  status: {
    heading: "Your Report",
    loading: "Looking for your Report",
    notFound:
      "No Report was found for this link. Check that the whole link was copied.",
    notACode: "This is not a private Report link.",
    offline:
      "The Keep could not be reached. Following a Report needs a connection.",
    state: "Status",
    states: {
      submitted: "Sent. Waiting for a Warden.",
      in_review: "A Warden is reading it.",
      needs_info: "A Warden has a question for you.",
      qualified: "Accepted. The Chapter is arranging help.",
      merged: "Joined with another Report about the same need.",
      referred: "Passed to another service.",
      rejected: "Not accepted.",
      withdrawn: "Withdrawn by you.",
      transferred:
        "Passed to another Chapter. Check again shortly to follow it there.",
    } as Readonly<Record<string, string>>,
    log: "What has happened",
    steps: {
      "report.submitted": "You sent the Report",
      "report.review_started": "A Warden began reading it",
      "report.info_requested": "A Warden asked",
      "report.info_added": "You added",
      "report.qualified": "A Warden accepted it",
      "report.merged": "A Warden joined it with another Report",
      "report.referred": "A Warden passed it on to",
      "report.rejected": "A Warden did not accept it",
      "report.withdrawn": "You withdrew it",
      "report.transferred": "A Warden passed it to another Chapter",
      "report.feedback": "You said whether help arrived",
    } as Readonly<Record<string, string>>,
    add: "Add information",
    addHint: "Answer a Warden's question, or add what you forgot.",
    addMissing: "Write what you want to add.",
    addSubmit: "Send",
    withdraw: "Withdraw the Report",
    refresh: "Check again",
    actionFailed:
      "That could not be sent. Check your connection and try again.",
    newReport: "Report someone else",
  },
  member: {
    heading: (chapter: string) => `Report a need to ${chapter}`,
    intro:
      "A Warden of this Chapter reads your Report. It works offline: the Report is kept on this device at once and sent when the device next syncs.",
    open: "Report a need to this Chapter",
    submit: "Save the Report",
    cancel: "Back to the Chapter",
    yours: "Your Reports here",
    backToYours: "Back to your Reports",
    own: "It works offline: what you add, or a withdrawal, is kept on this device at once and sent when the device next syncs.",
    none: "You have written no Reports to this Chapter.",
    written:
      "Written. A Warden reads it once this device has synced with your Keep.",
  },
  back: "Back to Gallants",
} as const;
