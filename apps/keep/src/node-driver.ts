import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import type { Row, SqlDriver, SqlValue } from "@gallants/store";

function narrow(value: SQLOutputValue, column: string): SqlValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number"
  ) {
    return value;
  }
  throw new Error(`column ${column} holds an unsupported value type`);
}

function toRow(raw: Record<string, SQLOutputValue>): Row {
  const row: { [column: string]: SqlValue } = {};
  for (const [column, value] of Object.entries(raw)) {
    row[column] = narrow(value, column);
  }
  return row;
}

/** The Keep's database on Node.js's built-in SQLite; `:memory:` for tests. */
export function openNodeDriver(path: string): SqlDriver {
  const db = new DatabaseSync(path);
  db.exec("pragma journal_mode = wal");
  return {
    run: (sql, params = []) => {
      db.prepare(sql).run(...params);
    },
    all: (sql, params = []) =>
      db
        .prepare(sql)
        .all(...params)
        .map(toRow),
    transaction: (work) => {
      db.exec("begin immediate");
      try {
        const result = work();
        db.exec("commit");
        return result;
      } catch (error) {
        db.exec("rollback");
        throw error;
      }
    },
    close: () => db.close(),
  };
}
