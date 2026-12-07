// The Keep's side of ADR-018: recovery bundles filed by locator, with no account and no
// persona session. The first write under a locator names the key; every later write or
// delete must be signed by that key and be newer than what is filed, so a captured
// request replayed later changes nothing.
import {
  type BundleWrite,
  parseBundleDelete,
  parseBundleWrite,
} from "@gallants/protocol";
import { HttpError, STATUS } from "./http-util.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

export class BundleShelf {
  private readonly storage: KeepStorage;
  /** Changes run one after another, so check-then-write is never interleaved. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(storage: KeepStorage) {
    this.storage = storage;
  }

  async read(locator: string): Promise<BundleWrite | null> {
    const body = await this.storage.bundle(locator);
    if (body === null) return null;
    const filed = parseBundleWrite(JSON.parse(body));
    if (filed === null) throw new Error(`the bundle at ${locator} is corrupt`);
    return filed;
  }

  write(input: unknown): Promise<void> {
    return this.serially(async () => {
      const bundle = parseBundleWrite(input);
      if (bundle === null) {
        throw new HttpError(STATUS.badRequest, "not a signed bundle");
      }
      await this.checkChange(bundle);
      await this.storage.putBundle(bundle.locator, JSON.stringify(bundle));
    });
  }

  remove(input: unknown): Promise<void> {
    return this.serially(async () => {
      const request = parseBundleDelete(input);
      if (request === null) {
        throw new HttpError(STATUS.badRequest, "not a signed bundle delete");
      }
      await this.checkChange(request);
      await this.storage.removeBundle(request.locator);
    });
  }

  private async checkChange(change: {
    locator: string;
    key: string;
    at: number;
  }): Promise<void> {
    const filed = await this.read(change.locator);
    if (filed === null) return;
    if (filed.key !== change.key) {
      throw new HttpError(
        STATUS.forbidden,
        "the bundle is held for another key",
      );
    }
    if (change.at <= filed.at) {
      throw new HttpError(STATUS.conflict, "a newer bundle is already filed");
    }
  }

  private serially(change: () => Promise<void>): Promise<void> {
    const run = this.queue.then(change);
    // The caller gets the failure through `run`; the queue only needs to move on.
    this.queue = run.catch(() => undefined);
    return run;
  }
}
