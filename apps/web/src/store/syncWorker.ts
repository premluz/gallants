// The worker's side of a sync (SPEC-005): images, then push, then pull of what the
// Keep lets this persona read.
import { foundingKeyOf } from "@gallants/protocol";
import type { HttpTransport, LocalStore } from "@gallants/store";
import { keepTransport } from "../keepTransport.ts";
import { uploadPending } from "./imageWorker.ts";
import type { SyncSummary } from "./messages.ts";
import { pushScopesOf } from "./pushScopes.ts";
import type { SyncCall } from "./syncCall.ts";

/**
 * Push what this device made, then pull the scopes it follows (SPEC-005). A Circle is
 * pulled only once the Keep counts the persona a member; until then its join and the
 * founding events are pushed and wait there.
 */
export async function sync(
  store: LocalStore,
  call: SyncCall,
): Promise<SyncSummary> {
  const transport = keepTransport(call.keep, call.identity);
  if (call.isRetry) store.retryNow();
  const listed = await readableOf(transport, call);
  // A Circle the Keep lists and the persona never joined is one a Summons or an
  // agreement to assist opened (ADR-023, decision 15); answers there are pushed too.
  const circles = new Set([...call.circles, ...listed.readable]);
  const pushTo = pushScopesOf(store, call.identity.publicKey, [
    ...call.scopes,
    ...circles,
  ]);
  try {
    await uploadPending(store, transport);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const { waiting } = store.status();
    return { pushed: 0, pulled: 0, waiting, failed: `images: ${message}` };
  }
  const report = await store.sync(transport, pushTo, [
    ...call.scopes,
    ...listed.readable,
  ]);
  return {
    pushed: report.pushed.sent,
    pulled: report.pulled.reduce((sum, page) => sum + page.stored, 0),
    waiting: store.status().waiting,
    failed: report.failed?.message ?? listed.failed,
  };
}

/**
 * The Circles the Keep lets this persona read; a failed hello reads none and says why.
 * The hello predates the push, so it still lists a Circle this push leaves.
 */
async function readableOf(
  transport: HttpTransport,
  { circles, left }: { circles: readonly string[]; left: readonly string[] },
): Promise<{ readable: string[]; failed: string | null }> {
  if (circles.length === 0) return { readable: [], failed: null };
  try {
    const listed = await transport.scopes();
    return {
      readable: listed.filter(
        (scope) => foundingKeyOf(scope) !== null && !left.includes(scope),
      ),
      failed: null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { readable: [], failed: `hello: ${message}` };
  }
}
