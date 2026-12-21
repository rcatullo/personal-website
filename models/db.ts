import { createSqlClient, type SqlClient } from 'external/neon';
import { databaseUrl } from 'external/config';

// Generic database helpers — the ONLY place SQL exists in the app.
// No custom SQL anywhere else, and no custom helpers here either:
// every function is general-purpose, parameterized by table, columns,
// and values. Model files (models/post.ts, models/content.ts) provide
// the specificity via constants and delegation only.
//
// Verb set mirrors the models: add / update / remove / get / getAll /
// getBy / getAllBy. No ORDER BY anywhere — services sort.
//
// Safety: values are always bound parameters. Table/column identifiers
// cannot be bound parameters in SQL, so they are validated against the
// allowlist below before being interpolated; anything not listed
// throws instead of reaching the database.
//
// Server-only: the connection string grants full database access
// (there is no public REST API or Row Level Security layer behind it,
// unlike Supabase's anon key). Never import models from a client
// component — go through app/api/posts/route.ts instead.

const TABLES = {
  posts: [
    'id',
    'title',
    'slug',
    'published',
    'published_at',
    'created_at',
    'updated_at',
  ],
  content: ['id', 'markdown'],
} as const;

export type Table = keyof typeof TABLES;
export type Row = Record<string, unknown>;

let _sql: SqlClient | undefined;

function sql(): SqlClient {
  if (!_sql) {
    const url = databaseUrl();
    if (!url) {
      throw new Error(
        'NEON_DATABASE_URL (or DATABASE_URL) is not set. Connect the Neon ' +
        'database via the Vercel integration with the NEON prefix (or set ' +
        'DATABASE_URL manually) before using the data layer.'
      );
    }
    _sql = createSqlClient(url);
  }
  return _sql;
}

function checkTable(table: Table): void {
  if (!Object.prototype.hasOwnProperty.call(TABLES, table)) {
    throw new Error(`Unknown table: ${String(table)}`);
  }
}

function checkColumns(table: Table, columns: string[]): void {
  checkTable(table);
  const allowed: readonly string[] = TABLES[table];
  for (const column of columns) {
    if (!allowed.includes(column)) {
      throw new Error(`Unknown column ${column} on table ${table}`);
    }
  }
}

function placeholders(count: number, offset = 0): string {
  return Array.from({ length: count }, (_, i) => `$${offset + i + 1}`).join(
    ', '
  );
}

function whereClause(
  table: Table,
  criteria: Row
): { text: string; values: unknown[] } {
  const columns = Object.keys(criteria);
  checkColumns(table, columns);
  if (columns.length === 0) {
    return { text: '', values: [] };
  }
  const text =
    ' WHERE ' +
    columns.map((column, i) => `${column} = $${i + 1}`).join(' AND ');
  return { text, values: columns.map((column) => criteria[column]) };
}

export async function add(table: Table, row: Row): Promise<Row> {
  const columns = Object.keys(row);
  checkColumns(table, columns);
  const rows = await sql().query(
    `INSERT INTO ${table} (${columns.join(', ')}) ` +
      `VALUES (${placeholders(columns.length)}) RETURNING *`,
    columns.map((column) => row[column])
  );
  return rows[0] as Row;
}

export async function update(
  table: Table,
  id: number,
  row: Row
): Promise<Row | null> {
  const columns = Object.keys(row);
  checkColumns(table, columns);
  const assignments = columns
    .map((column, i) => `${column} = $${i + 1}`)
    .join(', ');
  const rows = await sql().query(
    `UPDATE ${table} SET ${assignments} ` +
      `WHERE id = $${columns.length + 1} RETURNING *`,
    [...columns.map((column) => row[column]), id]
  );
  return rows.length === 0 ? null : (rows[0] as Row);
}

export async function remove(table: Table, id: number): Promise<void> {
  checkTable(table);
  await sql().query(`DELETE FROM ${table} WHERE id = $1`, [id]);
}

export async function get(table: Table, id: number): Promise<Row | null> {
  checkTable(table);
  const rows = await sql().query(
    `SELECT * FROM ${table} WHERE id = $1 LIMIT 1`,
    [id]
  );
  return rows.length === 0 ? null : (rows[0] as Row);
}

export async function getAll(table: Table): Promise<Row[]> {
  checkTable(table);
  const rows = await sql().query(`SELECT * FROM ${table}`);
  return rows as Row[];
}

export async function getBy(
  table: Table,
  criteria: Row
): Promise<Row | null> {
  const where = whereClause(table, criteria);
  const rows = await sql().query(
    `SELECT * FROM ${table}${where.text} LIMIT 1`,
    where.values
  );
  return rows.length === 0 ? null : (rows[0] as Row);
}

export async function getAllBy(
  table: Table,
  criteria: Row
): Promise<Row[]> {
  const where = whereClause(table, criteria);
  const rows = await sql().query(
    `SELECT * FROM ${table}${where.text}`,
    where.values
  );
  return rows as Row[];
}
