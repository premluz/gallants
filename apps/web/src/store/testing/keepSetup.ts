// Vitest global setup for the browser store tests: a browser cannot start a server, so
// a local Keep is started here, in Node.js, and its address is handed to the tests.
import { startLocalKeep } from "@gallants/keep/testing";
import { ROOT } from "@gallants/protocol/testing";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    keepUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const keep = await startLocalKeep(ROOT.publicKey);
  project.provide("keepUrl", keep.url);
  return () => keep.close();
}
