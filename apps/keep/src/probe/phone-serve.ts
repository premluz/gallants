import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { networkInterfaces, tmpdir } from "node:os";
import { REPO_ROOT } from "../docker.ts";
import { startProbeServer } from "./probe-server.ts";
import { listenTlsOrRedirect } from "./tls-or-redirect.ts";

/**
 * Serves the phone run (packages/store/phone.html) to phones on the same Wi-Fi, over
 * HTTPS because the storage probe needs a secure context. The certificate is made for
 * this run only and deleted on exit; phones show a warning that the owner accepts once.
 * Every result is saved under docs/evidence/phones/. Stop with Ctrl-C.
 * Usage: phone:serve [events]. The phone runbook (DOC-016) says what to do on the phone.
 */
const PORT = 5443;
const DEFAULT_EVENTS = 10_000;
const CERT_DAYS = "1";
const EVIDENCE = `${REPO_ROOT}docs/evidence/phones`;

function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .flatMap((net) =>
      net !== undefined && net.family === "IPv4" && !net.internal
        ? [net.address]
        : [],
    );
}

/** A self-signed certificate for this computer's addresses, valid for one day. */
function throwawayCertificate(addresses: readonly string[]) {
  const dir = mkdtempSync(`${tmpdir()}/gallants-phone-`);
  const names = ["DNS:localhost", ...addresses.map((a) => `IP:${a}`)].join(",");
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      CERT_DAYS,
      "-subj",
      "/CN=gallants-phone-run",
      "-addext",
      `subjectAltName=${names}`,
      "-keyout",
      `${dir}/key.pem`,
      "-out",
      `${dir}/cert.pem`,
    ],
    { stdio: "pipe" },
  );
  const pair = {
    key: readFileSync(`${dir}/key.pem`, "utf8"),
    cert: readFileSync(`${dir}/cert.pem`, "utf8"),
  };
  rmSync(dir, { recursive: true, force: true });
  return pair;
}

function save(body: string): void {
  mkdirSync(EVIDENCE, { recursive: true });
  const stamp = new Date().toISOString().replaceAll(":", "-");
  const file = `${EVIDENCE}/${stamp}.json`;
  writeFileSync(file, `${JSON.stringify(JSON.parse(body), null, 2)}\n`);
  console.log(`PHONE_RESULT saved ${file}\n${body}`);
}

const events = Number(process.argv[2] ?? DEFAULT_EVENTS);
const addresses = lanAddresses();
if (addresses.length === 0)
  throw new Error("this computer has no network address");
const vite = await startProbeServer({
  // Only the front below is reachable from the network.
  host: "127.0.0.1",
  port: 0,
  https: throwawayCertificate(addresses),
  onResult: save,
});
const httpsPort = Number(new URL(vite.urls[0] ?? "").port);
if (!Number.isInteger(httpsPort) || httpsPort === 0) {
  throw new Error(`no port in the HTTPS server's address ${vite.urls[0]}`);
}
const front = await listenTlsOrRedirect(PORT, httpsPort);
for (const address of addresses) {
  console.log(
    `Open on the phone: https://${address}:${PORT}/phone.html?events=${events}`,
  );
}
process.on("SIGINT", () => {
  front.close();
  vite.close().then(
    () => process.exit(0),
    (error: unknown) => {
      console.error(`closing the server failed: ${String(error)}`);
      process.exit(1);
    },
  );
});
