import { readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';
import { BACKUP_TABLES, validateBackupTable } from './export_backup.mjs';

export function validateBackup(backup) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    throw new Error('Backup must be a JSON object');
  }
  if (!backup.tables || typeof backup.tables !== 'object') {
    throw new Error('Backup must contain a tables object');
  }
  for (const table of Object.keys(backup.tables)) {
    validateBackupTable(table);
    const rows = backup.tables[table];
    if (!Array.isArray(rows)) {
      throw new Error(`Backup table ${table} must be an array`);
    }
    for (const row of rows) {
      validateBackupRow(table, row);
    }
  }
  return backup;
}

export function validateBackupRow(table, row) {
  validateBackupTable(table);
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    throw new Error(`Backup row in ${table} must be an object`);
  }
  for (const column of Object.keys(row)) {
    if (!BACKUP_TABLES[table].includes(column)) {
      throw new Error(`Unknown column ${column} on table ${table}`);
    }
  }
  if (row.id === undefined || row.id === null) {
    throw new Error(`Backup row in ${table} must contain id`);
  }
}

export function buildRestorePlan(backup) {
  validateBackup(backup);
  return Object.keys(BACKUP_TABLES).map((table) => ({
    table,
    rows: (backup.tables[table] || []).length,
  }));
}

export function buildUpsertQuery(table, row) {
  validateBackupRow(table, row);
  const columns = BACKUP_TABLES[table].filter(
    (column) => row[column] !== undefined
  );
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
  const updates = columns
    .filter((column) => column !== 'id')
    .map((column) => `${column} = EXCLUDED.${column}`)
    .join(', ');
  const conflict = updates
    ? `ON CONFLICT (id) DO UPDATE SET ${updates}`
    : 'ON CONFLICT (id) DO NOTHING';
  return {
    text:
      `INSERT INTO ${table} (${columns.join(', ')}) ` +
      `VALUES (${placeholders}) ${conflict}`,
    values: columns.map((column) => row[column]),
  };
}

export async function updateFromBackup(sql, backup, apply = false) {
  const plan = buildRestorePlan(backup);
  if (!apply) return { applied: false, plan };
  for (const { table } of plan) {
    for (const row of backup.tables[table] || []) {
      const query = buildUpsertQuery(table, row);
      await sql.query(query.text, query.values);
    }
    if (table !== 'schema_migrations') {
      await sql.query(
        `SELECT setval(pg_get_serial_sequence('${table}', 'id'), ` +
          `COALESCE((SELECT MAX(id) FROM ${table}), 1), true)`
      );
    }
  }
  return { applied: true, plan };
}

export function parseRestoreArguments(argv) {
  const file = argv.find((argument) => !argument.startsWith('--'));
  if (!file) throw new Error('Usage: restore_backup.mjs <backup.json> [--apply]');
  return { file, apply: argv.includes('--apply') };
}

export async function updateRestore(argv = process.argv.slice(2)) {
  const { file, apply } = parseRestoreArguments(argv);
  const backup = JSON.parse(await readFile(file, 'utf8'));
  const url = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
  if (apply && !url) {
    throw new Error('NEON_DATABASE_URL (or DATABASE_URL) is not set');
  }
  const sql = apply ? neon(url) : { query: async () => [] };
  const outcome = await updateFromBackup(sql, backup, apply);
  const counts = outcome.plan
    .map(({ table, rows }) => `${table}=${rows}`)
    .join(' ');
  console.log(
    outcome.applied
      ? `Restored ${counts}`
      : `Dry run, no writes. Would restore ${counts}. Re-run with --apply to write.`
  );
  return outcome;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await updateRestore();
}
