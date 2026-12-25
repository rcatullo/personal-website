import { readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';
import { BACKUP_TABLES, validateBackupTable } from './export_backup.mjs';

const REQUIRED_COLUMNS = {
  posts: ['id', 'title', 'slug'],
  post_redirects: ['id', 'old_slug', 'post_id'],
  contact_messages: ['id', 'name', 'email', 'message'],
  schema_migrations: ['id'],
};

const COLUMN_TYPES = {
  posts: {
    id: 'integer',
    title: 'string',
    slug: 'string',
    published: 'boolean',
    published_at: 'timestamp',
    created_at: 'timestamp',
    updated_at: 'timestamp',
    markdown: 'string',
    version: 'integer',
    slug_manual: 'boolean',
  },
  post_redirects: {
    id: 'integer',
    old_slug: 'string',
    post_id: 'integer',
    created_at: 'timestamp',
  },
  contact_messages: {
    id: 'integer',
    name: 'string',
    email: 'string',
    message: 'string',
    created_at: 'timestamp',
  },
  schema_migrations: {
    id: 'string',
    applied_at: 'timestamp',
  },
};

const UNIQUE_COLUMNS = {
  posts: ['id', 'slug'],
  post_redirects: ['id', 'old_slug'],
  contact_messages: ['id'],
  schema_migrations: ['id'],
};

export function validateColumnValue(table, column, value) {
  const type = COLUMN_TYPES[table][column];
  const validInteger =
    (typeof value === 'number' && Number.isInteger(value) && value > 0) ||
    (typeof value === 'string' && /^[1-9]\d*$/.test(value));
  const valid =
    type === 'integer'
      ? validInteger
      : type === 'string'
        ? typeof value === 'string' &&
          (!REQUIRED_COLUMNS[table].includes(column) || value.length > 0)
        : type === 'boolean'
          ? typeof value === 'boolean'
          : typeof value === 'string' && !Number.isNaN(Date.parse(value));
  if (!valid) {
    throw new Error(
      `Backup column ${column} on table ${table} must be a valid ${type}`
    );
  }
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
  for (const column of REQUIRED_COLUMNS[table]) {
    if (row[column] === undefined || row[column] === null) {
      throw new Error(`Backup row in ${table} must contain ${column}`);
    }
  }
  for (const column of Object.keys(row)) {
    validateColumnValue(table, column, row[column]);
  }
}

export function validateBackup(backup) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    throw new Error('Backup must be a JSON object');
  }
  if (
    !backup.tables ||
    typeof backup.tables !== 'object' ||
    Array.isArray(backup.tables)
  ) {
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
    for (const column of UNIQUE_COLUMNS[table]) {
      const seen = new Set();
      for (const row of rows) {
        const key = String(row[column]);
        if (seen.has(key)) {
          throw new Error(
            `Duplicate ${column} ${key} in backup table ${table}`
          );
        }
        seen.add(key);
      }
    }
  }
  return backup;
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
  const writes = plan.map(({ table }) => ({
    table,
    queries: (backup.tables[table] || []).map((row) =>
      buildUpsertQuery(table, row)
    ),
  }));
  for (const { table, queries } of writes) {
    for (const query of queries) {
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
  let file = null;
  let apply = false;
  let confirm = null;
  for (const argument of argv) {
    if (argument === '--apply') {
      if (apply) throw new Error('Duplicate argument: --apply');
      apply = true;
    } else if (argument.startsWith('--confirm=')) {
      if (confirm !== null) throw new Error('Duplicate argument: --confirm');
      const value = argument.slice('--confirm='.length);
      if (!value) {
        throw new Error('--confirm requires a host: --confirm=<host>');
      }
      confirm = value;
    } else if (argument.startsWith('-')) {
      throw new Error(
        `Unknown argument: ${argument}. ` +
          'Usage: restore_backup.mjs <backup.json> [--apply --confirm=<host>]'
      );
    } else if (file !== null) {
      throw new Error(
        `Unexpected argument: ${argument}. ` +
          'Usage: restore_backup.mjs <backup.json> [--apply --confirm=<host>]'
      );
    } else {
      file = argument;
    }
  }
  if (!file) {
    throw new Error(
      'Usage: restore_backup.mjs <backup.json> [--apply --confirm=<host>]'
    );
  }
  if (confirm !== null && !apply) {
    throw new Error('--confirm is only valid with --apply');
  }
  return { file, apply, confirm };
}

export function getDatabaseHost(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Database URL is not a valid URL');
  }
  if (!parsed.hostname) {
    throw new Error('Database URL does not contain a host');
  }
  return parsed.hostname;
}

export function validateApplyConfirmation(apply, confirm, host) {
  if (!apply) return;
  if (!host) {
    throw new Error('NEON_DATABASE_URL (or DATABASE_URL) is not set');
  }
  if (confirm !== host) {
    throw new Error(
      'Refusing to apply: --confirm must match the database host. ' +
        `Re-run with --apply --confirm=${host}`
    );
  }
}

export async function updateRestore(argv = process.argv.slice(2)) {
  const { file, apply, confirm } = parseRestoreArguments(argv);
  const backup = JSON.parse(await readFile(file, 'utf8'));
  validateBackup(backup);
  const url = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
  const host = url ? getDatabaseHost(url) : null;
  console.log(`Database host: ${host || 'not set'}`);
  validateApplyConfirmation(apply, confirm, host);
  const sql = apply ? neon(url) : { query: async () => [] };
  const outcome = await updateFromBackup(sql, backup, apply);
  const counts = outcome.plan
    .map(({ table, rows }) => `${table}=${rows}`)
    .join(' ');
  console.log(
    outcome.applied
      ? `Restored ${counts} into ${host}`
      : `Dry run, no writes. Would restore ${counts}. ` +
          'Re-run with --apply --confirm=<host> to write.'
  );
  return outcome;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await updateRestore();
}
