import init, {
  type Database,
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
  };
}

/** A database that lives only as long as the page or process (tests, Node.js). */
export async function openMemoryDriver(): Promise<SqlDriver> {
  const sqlite3 = await init();
  return driverFor(new sqlite3.oo1.DB(":memory:"));
}

/**
 * A database on the origin private file system. Only works inside a dedicated
 * worker: the pool VFS needs synchronous access handles, which pages do not get.
 */
export async function openOpfsDriver(filename: string): Promise<SqlDriver> {
  const sqlite3 = await init();
  const pool = await sqlite3.installOpfsSAHPoolVfs({
    directory: OPFS_VFS_DIRECTORY,
  });
  return driverFor(new pool.OpfsSAHPoolDb(filename));
}
