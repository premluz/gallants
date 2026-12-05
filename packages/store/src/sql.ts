/** Values the store binds and reads; integers fit in a double for every column used. */
export type SqlValue = string | number | null;

export type Row = { readonly [column: string]: SqlValue };

/**
 * The one storage seam (ADR-006): SQLite WebAssembly in browsers, native SQLite in the
 * mobile shell, Node.js SQLite in the Keep. Synchronous, so a transaction can never
 * interleave with another caller on the same connection.
 */
export interface SqlDriver {
  run(sql: string, params?: readonly SqlValue[]): void;
  all(sql: string, params?: readonly SqlValue[]): Row[];
  transaction<T>(work: () => T): T;
  close(): void;
}

export function text(row: Row, column: string): string {
  const value = row[column];
  if (typeof value !== "string") {
    throw new Error(`column ${column} is not text: ${String(value)}`);
  }
  return value;
}

export function integer(row: Row, column: string): number {
  const value = row[column];
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new Error(`column ${column} is not an integer: ${String(value)}`);
  }
  return value;
}

export function optionalText(row: Row, column: string): string | null {
  const value = row[column];
  return value === null ? null : text(row, column);
}
