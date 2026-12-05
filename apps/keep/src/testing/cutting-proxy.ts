import { connect, createServer, type Server, type Socket } from "node:net";
import { seededRandom } from "@gallants/protocol/testing";

export type CuttingProxy = {
  server: Server;
  cuts: { toKeep: number; toClient: number };
};

/**
 * Forwards chunks and, for a share of them, forwards only a random prefix and then
 * drops both sockets. Deciding per chunk, not per connection, matters because HTTP
 * clients keep connections alive and reuse them.
 */
function relay(
  from: Socket,
  to: Socket,
  shouldCut: () => number | null,
  onCut: () => void,
): void {
  from.on("data", (chunk: Buffer) => {
    const share = shouldCut();
    if (share === null) {
      to.write(chunk);
      return;
    }
    to.write(chunk.subarray(0, Math.floor(chunk.length * share)));
    onCut();
    from.destroy();
    to.destroy();
  });
  from.on("end", () => to.end());
  // A reset is what this proxy exists to cause; pass it on as a cut, not a failure.
  from.on("error", () => to.destroy());
}

/**
 * A TCP proxy in front of the Keep that breaks requests and answers partway through on
 * the wire, in either direction (TEST-008).
 */
export function startCuttingProxy(
  target: { host: string; port: number },
  options: { seed: number; cutRate: number },
): CuttingProxy {
  const random = seededRandom(options.seed);
  const cuts = { toKeep: 0, toClient: 0 };
  const shouldCut = (): number | null =>
    random() < options.cutRate ? random() : null;
  const server = createServer((client) => {
    const keep = connect(target.port, target.host);
    relay(client, keep, shouldCut, () => {
      cuts.toKeep += 1;
    });
    relay(keep, client, shouldCut, () => {
      cuts.toClient += 1;
    });
  });
  return { server, cuts };
}
