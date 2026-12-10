// What a device asks a Keep before it sends a Report from outside a Circle
// (ADR-021, decisions 2 and 9). Neither question needs a session.

import { REQUEST_TIMEOUT_MS } from "./http-transport.ts";

export type ChapterListing = {
  scope: string;
  name: string;
  intake: "public" | "members";
  /** Empty when the Charter names no emergency number. */
  emergency: string;
};

/** Chapters covering a cell, first recognized first, and the Keep's emergency number. */
export type Coverage = { chapters: ChapterListing[]; emergency: string };

export type StampChallenge = { salt: string; bits: number; expires: number };

type Fetcher = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseListing(input: unknown): ChapterListing {
  if (!isRecord(input)) throw new Error("a Chapter listing is not an object");
  const { scope, name, intake, emergency } = input;
  if (
    typeof scope !== "string" ||
    typeof name !== "string" ||
    typeof emergency !== "string" ||
    (intake !== "public" && intake !== "members")
  ) {
    throw new Error("a Chapter listing is missing a field");
  }
  return { scope, name, intake, emergency };
}

export function parseCoverage(input: unknown): Coverage {
  if (
    !isRecord(input) ||
    !Array.isArray(input.chapters) ||
    typeof input.emergency !== "string"
  ) {
    throw new Error("the Keep's answer about Chapters is malformed");
  }
  return {
    chapters: input.chapters.map(parseListing),
    emergency: input.emergency,
  };
}

export function parseStampChallenge(input: unknown): StampChallenge {
  if (
    !isRecord(input) ||
    typeof input.salt !== "string" ||
    typeof input.bits !== "number" ||
    typeof input.expires !== "number"
  ) {
    throw new Error("the Keep's stamp challenge is malformed");
  }
  return { salt: input.salt, bits: input.bits, expires: input.expires };
}

async function ask(
  keep: string,
  path: string,
  fetcher: Fetcher,
): Promise<unknown> {
  const response = await fetcher(`${keep.replace(/\/$/, "")}${path}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${path} failed with ${response.status}`);
  }
  return response.json();
}

const browserFetch: Fetcher = (input, init) => fetch(input, init);

export async function fetchCoverage(
  keep: string,
  cell: string,
  fetcher: Fetcher = browserFetch,
): Promise<Coverage> {
  const query = new URLSearchParams({ cell });
  return parseCoverage(await ask(keep, `/intake/chapters?${query}`, fetcher));
}

export async function fetchStampChallenge(
  keep: string,
  fetcher: Fetcher = browserFetch,
): Promise<StampChallenge> {
  return parseStampChallenge(await ask(keep, "/intake/challenge", fetcher));
}
