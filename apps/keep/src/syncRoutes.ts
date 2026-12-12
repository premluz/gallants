// SPEC-005's `hello` and `pull` over HTTP, apart from the server for its size.
import type { IncomingMessage } from "node:http";
import type { Hex } from "@gallants/protocol";
import { HttpError, readJson, STATUS, stringField } from "./http-util.ts";
import type { Keep } from "./keep.ts";
import type { Sessions } from "./sessions.ts";

const CURSOR = /^\d+$/;

export async function hello(
  context: { keep: Keep; sessions: Sessions },
  request: IncomingMessage,
): Promise<unknown> {
  const body = await readJson(request);
  const opened = context.sessions.open({
    persona: stringField(body, "persona"),
    challenge: stringField(body, "challenge"),
    signature: stringField(body, "signature"),
  });
  if (opened === null) {
    throw new HttpError(
      STATUS.unauthorized,
      "hello proof or challenge is not valid",
    );
  }
  // A snapshot for the client; every pull checks entitlement again (PROG-019).
  return {
    token: opened.token,
    scopes: await context.keep.scopesFor(opened.session.persona),
  };
}

export async function pull(
  keep: Keep,
  url: URL,
  persona: Hex,
): Promise<unknown> {
  const scope = url.searchParams.get("scope");
  const cursor = url.searchParams.get("cursor");
  if (scope === null)
    throw new HttpError(STATUS.badRequest, "pull needs a scope");
  if (cursor !== null && !CURSOR.test(cursor)) {
    throw new HttpError(STATUS.badRequest, `cursor ${cursor} is malformed`);
  }
  if (!(await keep.scopesFor(persona)).includes(scope)) {
    throw new HttpError(
      STATUS.forbidden,
      `scope ${scope} is not readable by this persona`,
    );
  }
  return keep.pull(scope, cursor, persona);
}
