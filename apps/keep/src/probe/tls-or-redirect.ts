import { connect, createServer, type Server, type Socket } from "node:net";

/** The first byte of a TLS handshake; a plain HTTP request starts with a letter. */
const TLS_HANDSHAKE = 0x16;
const REDIRECT = 308;

function redirectTo(first: Buffer): string {
  const head = first.toString("latin1");
  const target = /^[A-Z]+ (\S+) HTTP\//.exec(head)?.[1] ?? "/";
  const host = /^host:\s*(\S+)/im.exec(head)?.[1];
  if (host === undefined) {
    return "HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n";
  }
  return `HTTP/1.1 ${REDIRECT} Permanent Redirect\r\nLocation: https://${host}${target}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`;
}

function report(what: string): (error: Error) => void {
  // Phones drop connections routinely; log it so a real fault is still visible.
  return (error) => console.error(`${what}: ${error.message}`);
}

function route(client: Socket, httpsPort: number): void {
  client.on("error", report("phone connection"));
  client.once("data", (first: string | Buffer) => {
    // No encoding is set on the socket, so chunks are always buffers.
    if (typeof first === "string")
      throw new Error("socket gave text, not bytes");
    if (first[0] !== TLS_HANDSHAKE) {
      client.end(redirectTo(first));
      return;
    }
    const upstream = connect(httpsPort, "127.0.0.1");
    upstream.on("error", report("local HTTPS server"));
    upstream.write(first);
    client.pipe(upstream);
    upstream.pipe(client);
  });
}

/**
 * One port that answers both kinds of request: TLS goes to the HTTPS server on
 * `httpsPort`, plain HTTP gets a redirect to https. Typed without a scheme, an address
 * with a port opens as http in Android Chrome, which otherwise shows "empty response".
 */
export function listenTlsOrRedirect(
  port: number,
  httpsPort: number,
): Promise<Server> {
  const server = createServer((client) => route(client, httpsPort));
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", () => resolve(server));
  });
}
