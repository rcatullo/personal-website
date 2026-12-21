import { createSqlClient, type SqlClient } from 'external/external_neon';
import { getDatabaseUrl } from 'external/external_config';

const TABLES = {
  posts: [
    'id',
    'title',
    'slug',
    'published',
    'published_at',
    'created_at',
    'updated_at',
    'markdown',
    'version',
    'slug_manual',
  ],
  contact_messages: ['id', 'name', 'email', 'message', 'created_at'],
  post_redirects: ['id', 'old_slug', 'post_id', 'created_at'],
} as const;

export type Table = keyof typeof TABLES;
export type Row = Record<string, unknown>;

let _sql: SqlClient | undefined;

export function getSqlClient(): SqlClient {
  if (!_sql) {
    const url = getDatabaseUrl();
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

export function validateTable(table: Table): void {
  if (!Object.prototype.hasOwnProperty.call(TABLES, table)) {
    throw new Error(`Unknown table: ${String(table)}`);
  }
}

export function validateColumns(table: Table, columns: string[]): void {
  validateTable(table);
  const allowed: readonly string[] = TABLES[table];
  for (const column of columns) {
    if (!allowed.includes(column)) {
      throw new Error(`Unknown column ${column} on table ${table}`);
    }
  }
}

export function buildPlaceholders(count: number, offset = 0): string {
  return Array.from({ length: count }, (_, i) => `$${offset + i + 1}`).join(
    ', '
  );
}

export function buildWhereClause(
  table: Table,
  criteria: Row
): { text: string; values: unknown[] } {
  const columns = Object.keys(criteria);
  validateColumns(table, columns);
  if (columns.length === 0) {
    return { text: '', values: [] };
  }
  const text =
    ' WHERE ' +
    columns.map((column, i) => `${column} = $${i + 1}`).join(' AND ');
  return { text, values: columns.map((column) => criteria[column]) };
}

export async function checkConnection(): Promise<void> {
  await getSqlClient().query('SELECT 1');
}

export async function add(table: Table, row: Row): Promise<Row> {
  const columns = Object.keys(row);
  validateColumns(table, columns);
  const rows = await getSqlClient().query(
    `INSERT INTO ${table} (${columns.join(', ')}) ` +
      `VALUES (${buildPlaceholders(columns.length)}) RETURNING *`,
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
  validateColumns(table, columns);
  const assignments = columns
    .map((column, i) => `${column} = $${i + 1}`)
    .join(', ');
  const rows = await getSqlClient().query(
    `UPDATE ${table} SET ${assignments} ` +
      `WHERE id = $${columns.length + 1} RETURNING *`,
    [...columns.map((column) => row[column]), id]
  );
  return rows.length === 0 ? null : (rows[0] as Row);
}

export async function updateBy(
  table: Table,
  criteria: Row,
  row: Row
): Promise<Row | null> {
  const columns = Object.keys(row);
  validateColumns(table, columns);
  const criteriaColumns = Object.keys(criteria);
  validateColumns(table, criteriaColumns);
  const assignments = columns
    .map((column, i) => `${column} = $${i + 1}`)
    .join(', ');
  const conditions = criteriaColumns
    .map((column, i) => `${column} = $${columns.length + i + 1}`)
    .join(' AND ');
  const rows = await getSqlClient().query(
    `UPDATE ${table} SET ${assignments} WHERE ${conditions} RETURNING *`,
    [...columns.map((column) => row[column]), ...criteriaColumns.map((column) => criteria[column])]
  );
  return rows.length === 0 ? null : (rows[0] as Row);
}

export async function remove(table: Table, id: number): Promise<void> {
  validateTable(table);
  await getSqlClient().query(`DELETE FROM ${table} WHERE id = $1`, [id]);
}

export async function get(table: Table, id: number): Promise<Row | null> {
  validateTable(table);
  const rows = await getSqlClient().query(
    `SELECT * FROM ${table} WHERE id = $1 LIMIT 1`,
    [id]
  );
  return rows.length === 0 ? null : (rows[0] as Row);
}

export async function getAll(table: Table): Promise<Row[]> {
  validateTable(table);
  const rows = await getSqlClient().query(`SELECT * FROM ${table}`);
  return rows as Row[];
}

export async function getBy(
  table: Table,
  criteria: Row
): Promise<Row | null> {
  const where = buildWhereClause(table, criteria);
  const rows = await getSqlClient().query(
    `SELECT * FROM ${table}${where.text} LIMIT 1`,
    where.values
  );
  return rows.length === 0 ? null : (rows[0] as Row);
}

export async function getAllBy(
  table: Table,
  criteria: Row
): Promise<Row[]> {
  const where = buildWhereClause(table, criteria);
  const rows = await getSqlClient().query(
    `SELECT * FROM ${table}${where.text}`,
    where.values
  );
  return rows as Row[];
}
