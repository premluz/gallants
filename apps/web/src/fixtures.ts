// Invented people and places only. No real personal data (AGENTS.md section 7).

export interface ChroniclePost {
  id: string;
  author: string;
  circle: string;
  postedAt: string;
  title: string;
  body: string;
}

export type CallUrgency = "urgent" | "soon" | "flexible";

export interface Call {
  id: string;
  title: string;
  summary: string;
  craft: string;
  area: string;
  postedAt: string;
  urgency: CallUrgency;
}

export const CHRONICLE: readonly ChroniclePost[] = [
  {
    id: "post-1",
    author: "Ilsa Varn",
    circle: "Larkmere Chapter",
    postedAt: "2026-12-04T17:20:00Z",
    title: "Winter coats collected",
    body: "Thirty-one coats sorted and delivered to the Hollow Lane shelter. Thank you to every Gallant who carried a bag.",
  },
  {
    id: "post-2",
    author: "Oren Tasko",
    circle: "Fellowship of Menders",
    postedAt: "2026-12-03T09:05:00Z",
    title: "Repair muster on Saturday",
    body: "Bring broken lamps, chairs and bicycles to the Larkmere library yard. Tools provided.",
  },
  {
    id: "post-3",
    author: "Maren Holt",
    circle: "Larkmere Chapter",
    postedAt: "2026-12-01T12:40:00Z",
    title: "New Squires welcomed",
    body: "Four Squires received their Accolade this week. Say hello when you meet them on a Call.",
  },
];

export interface Craft {
  id: string;
  label: string;
}

// A stand-in for the Order's shared list of crafts (REQ-066) until TASK-014 syncs it.
export const CRAFTS: readonly Craft[] = [
  { id: "first-aid", label: "First aid" },
  { id: "carpentry", label: "Carpentry" },
  { id: "driving", label: "Driving" },
  { id: "shopping", label: "Shopping and errands" },
  { id: "tutoring", label: "Tutoring" },
  { id: "phone-help", label: "Phone and computer help" },
];

export interface Place {
  id: string;
  label: string;
  lat: number;
  lon: number;
}

// Invented districts of an invented town. Only the coarse cell of the chosen one is
// stored (REQ-068); a map or a real place search replaces this list in TASK-014.
export const PLACES: readonly Place[] = [
  {
    id: "larkmere-old-town",
    label: "Larkmere, Old Town",
    lat: 54.21,
    lon: -1.42,
  },
  {
    id: "larkmere-hollow-lane",
    label: "Larkmere, Hollow Lane",
    lat: 54.26,
    lon: -1.33,
  },
  { id: "millbrook", label: "Millbrook", lat: 54.14, lon: -1.52 },
  { id: "fenwick-cross", label: "Fenwick Cross", lat: 54.31, lon: -1.61 },
];

export const CALLS: readonly Call[] = [
  {
    id: "call-1",
    title: "Groceries for a neighbor recovering at home",
    summary: "A weekly shop for one person for the next three weeks.",
    craft: "Driving",
    area: "Hollow Lane, Larkmere",
    postedAt: "2026-12-05T08:15:00Z",
    urgency: "urgent",
  },
  {
    id: "call-2",
    title: "Fix a sticking front door",
    summary:
      "The door no longer closes fully; the owner cannot kneel to plane it.",
    craft: "Carpentry",
    area: "Millbrook Row, Larkmere",
    postedAt: "2026-12-04T15:30:00Z",
    urgency: "soon",
  },
  {
    id: "call-3",
    title: "Help sorting donations",
    summary: "Two hours of sorting at the Chapter store room.",
    craft: "Any",
    area: "Larkmere library",
    postedAt: "2026-12-02T10:00:00Z",
    urgency: "flexible",
  },
];
