// The development Order the evidence run and its scripts play in (ADR-032, decision 2).
// Its founding key's secret is a published test fixture: never a real Order's key.
import { ROOT } from "@gallants/protocol/testing";

export const ORDER_ROOT_KEY = ROOT.publicKey;
