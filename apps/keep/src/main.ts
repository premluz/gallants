import { Keep } from "./keep.ts";
import { openNodeDriver } from "./node-driver.ts";
import { createKeepServer } from "./server.ts";

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`${name} must be set to start the Keep`);
  }
  return value;
}

const port = Number(required("KEEP_PORT"));
if (!Number.isInteger(port)) throw new Error("KEEP_PORT must be a port number");
const keep = new Keep(
  openNodeDriver(required("KEEP_DB")),
  required("KEEP_ROOT"),
);
const server = createKeepServer(keep, {
  log: (line) => console.error(line),
  now: Date.now,
});
server.listen(port, () => console.error(`Keep listening on port ${port}`));
