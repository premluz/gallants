// Interface text for Quests and Musters, kept beside COPY until REQ-141 moves it into
// translation files. Every flow says what happens offline (PRIN-002).
import type { ListingKind, MusterAnswer } from "@gallants/protocol";
import type { QuestLayout } from "./questRoute.ts";

const KINDS: Readonly<Record<ListingKind, string>> = {
  quest: "Quest",
  muster: "Muster",
};

const ANSWERS: Readonly<Record<MusterAnswer, string>> = {
  going: "Going",
  maybe: "Maybe",
  not_going: "Not going",
};

const LAYOUTS: Readonly<Record<QuestLayout, string>> = {
  grid: "Grid",
  list: "List with distances",
};

export const QUEST_COPY = {
  tab: "Quests",
  heading: "Quests and Musters",
  intro:
    "Projects to join and gatherings to attend in your Circles. Everything here is kept on this device: you can search, propose, join and answer offline, and it reaches your Circle with the next sync.",
  loading: "Opening Quests and Musters",
  failed: "This device could not open Quests and Musters",
  noAccount: "Make your coat of arms to find Quests and Musters.",
  noCircle: "Join a Circle to find and propose Quests and Musters.",
  empty: "Nothing matches these filters on this device.",
  kinds: KINDS,
  answers: ANSWERS,
  layouts: LAYOUTS,
  layout: "Show as",
  filters: {
    kind: "Kind",
    craft: "Craft",
    circle: "Circle",
    places: "Only with a place free",
    text: "Search words",
  },
  awaiting: "Waiting for a Steward",
  awaitingHint:
    "Only its organizers and the Circle's Stewards see a proposal until a Steward publishes it.",
  publish: "Publish",
  publishOrder: "Publish to the whole Order",
  join: "Join",
  leave: "Leave",
  answer: "Your answer",
  seats: {
    place: "You hold a place",
    waiting: "You are on the waiting list",
  },
  places: (taken: number, capacity: number) =>
    capacity === 0 ? `${taken} going` : `${taken} of ${capacity} places taken`,
  waitingCount: (count: number) => `${count} waiting`,
  closed: (outcome: string) => `Closed: ${outcome}`,
  cancelled: "Cancelled",
  listed: "Listed for the whole Order",
  distance: (km: number) => (km < 1 ? "In your area" : `About ${km} km away`),
  noDistance: "Set your area in your profile to see distances.",
  calendar: "Add to calendar",
  zone: (zone: string) => `Times in ${zone}`,
  place: {
    heading: "Where",
    address: "Address",
    point: "Map cell of the place",
    pointHint:
      "A geohash of up to nine characters, about 5 m. It is never used for search.",
    forAttendees: "Show only to those holding a place",
    save: "Set the place",
  },
  propose: {
    heading: "Propose",
    kind: "What",
    title: "Title",
    description: "What it is about",
    crafts: "Crafts it needs",
    cell: "Area",
    cellHint: "Your area is used. Only a coarse cell is ever shared.",
    capacity: "Places",
    capacityHint: "0 means places are not counted.",
    starts: "Starts",
    order: "Ask to list it for the whole Order",
    send: "Propose",
    sent: "Kept on this device. A Steward of the Circle publishes it after the next sync.",
  },
  order: {
    search: "Search the whole Order",
    hint: "Asks the Keep, so it needs a connection. It adds what Circles you are not in listed for the whole Order.",
    heading: "From the Keep",
    none: "The Keep lists nothing more for these filters.",
  },
} as const;
