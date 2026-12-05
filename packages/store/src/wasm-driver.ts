import init, {
  type Database,
  type SAHPoolUtil,
  type Sqlite3Static,
  type SqlValue as WasmValue,
} from "@sqlite.org/sqlite-wasm";
import type { Row, SqlDriver, SqlValue } from "./sql.ts";

const OPFS_VFS_DIRECTORY = ".gallants-store";

function narrow(value: WasmValue, column: string): SqlValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number"
  ) {
    return value;
  }
  throw new Error(`column ${column} holds an unsupported value type`);
}

function toRow(raw: Record<string, WasmValue>): Row {
  const row: { [column: string]: SqlValue } = {};
  for (const [column, value] of Object.entries(raw)) {
    row[column] = narrow(value, column);
  }
  return row;
}

function driverFor(db: Database): SqlDriver {
  return {
    run: (sql, params = []) => {
      db.exec({ sql, bind: [...params] });
    },
    all: (sql, params = []) => db.selectObjects(sql, [...params]).map(toRow),
    transaction: (work) => db.transaction(() => work()),
    close: () => db.close(),
  };
}

// One module instance and one pool per worker: each init() call builds a new module.
let module: Promise<Sqlite3Static> | null = null;
let pool: Promise<SAHPoolUtil> | null = null;

function sqlite(): Promise<Sqlite3Static> {
  module ??= init();
  return module;
}

function opfsPool(): Promise<SAHPoolUtil> {
  pool ??= sqlite().then((sqlite3) =>
    sqlite3.installOpfsSAHPoolVfs({ directory: OPFS_VFS_DIRECTORY }),
  );
  return pool;
}

/** A database that lives only as long as the page or process (tests, Node.js). */
export async function openMemoryDriver(): Promise<SqlDriver> {
  const sqlite3 = await sqlite();
  return driverFor(new sqlite3.oo1.DB(":memory:"));
}

/**
 * A database on the origin private file system. Only works inside a dedicated
 * worker: the pool VFS needs synchronous access handles, which pages do not get.
 */
export async function openOpfsDriver(filename: string): Promise<SqlDriver> {
  const util = await opfsPool();
  return driverFor(new util.OpfsSAHPoolDb(filename));
}

/** Deletes a closed database file from the pool; true if it existed. */
export async function removeOpfsFile(filename: string): Promise<boolean> {
  return (await opfsPool()).unlink(filename);
}
