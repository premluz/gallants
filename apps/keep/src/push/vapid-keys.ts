// Prints a new VAPID key pair and its subject for a host's .env (ADR-029, decision 8).
// Run once with the Keep's https URL or a mailto: address; the private key is a
// secret and stays on the host.
import { generateVAPIDKeys } from "web-push";

const subject = process.argv[2];
if (subject === undefined || !/^(https:\/\/|mailto:)/.test(subject)) {
  throw new Error("give the Keep's https:// URL or a mailto: address");
}
const { publicKey, privateKey } = generateVAPIDKeys();
console.log(`KEEP_VAPID_PUBLIC=${publicKey}`);
console.log(`KEEP_VAPID_PRIVATE=${privateKey}`);
console.log(`KEEP_VAPID_SUBJECT=${subject}`);
