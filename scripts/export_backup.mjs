import { writeFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';

export const BACKUP_TABLES = {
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
  post_redirects: ['id', 'old_slug', 'post_id', 'created_at'],
  contact_messages: ['id', 'name', 'email', 'message', 'created_at'],
  schema_migrations: ['id', 'applied_at'],
};

export function validateBackupTable(table) {
  if (!Object.prototype.hasOwnProperty.call(BACKUP_TABLES, table)) {
    throw new Error(`Unknown backup table: ${String(table)}`);
  }
}

export async function getTableRows(sql, table) {
  validateBackupTable(table);
  const columns = BACKUP_TABLES[table];
  const order = table === 'schema_migrations' ? 'id' : 'id';
  return sql.query(
    `SELECT ${columns.join(', ')} FROM ${table} ORDER BY ${order}`
  );
}

export async function getBackup(sql, exportedAt = new Date()) {
  const tables = {};
  for (const table of Object.keys(BACKUP_TABLES)) {
    tables[table] = await getTableRows(sql, table);
  }
  return { exported_at: exportedAt.toISOString(), tables };
}

export function parseExportArguments(argv) {
  const outIndex = argv.indexOf('--out');
  if (outIndex === -1) return { out: null };
  const out = argv[outIndex + 1];
  if (!out) throw new Error('--out requires a file path');
  return { out };
}

export async function writeBackup(argv = process.argv.slice(2)) {
  const url = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('NEON_DATABASE_URL (or DATABASE_URL) is not set');
  const backup = await getBackup(neon(url));
  const text = `${JSON.stringify(backup, null, 2)}\n`;
  const { out } = parseExportArguments(argv);
  if (out) {
    await writeFile(out, text);
    const counts = Object.entries(backup.tables)
      .map(([table, rows]) => `${table}=${rows.length}`)
      .join(' ');
    console.log(`Backup written to ${out} (${counts})`);
  } else {
    process.stdout.write(text);
  }
  return backup;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await writeBackup();
}
