// A session with a Keep over HTTP, for route tests: hello, sign, bearer token.
import { type KeyPair, signHello } from "@gallants/protocol";

export async function json(
  response: Response,
): Promise<Record<string, unknown>> {
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null) {
    throw new Error(`the Keep answered ${String(body)}`);
  }
  return Object.fromEntries(Object.entries(body));
}

export async function session(base: string, keys: KeyPair): Promise<string> {
  const { challenge } = await json(await fetch(`${base}/hello`));
  if (typeof challenge !== "string") throw new Error("no challenge");
  const opened = await fetch(`${base}/hello`, {
    method: "POST",
    body: JSON.stringify({
      persona: keys.publicKey,
      challenge,
      signature: signHello(challenge, keys.secretKey),
    }),
  });
  const { token } = await json(opened);
  if (typeof token !== "string") throw new Error("no session token");
  return token;
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
