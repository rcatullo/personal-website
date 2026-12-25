import { chmod, writeFile } from 'node:fs/promises';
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
  let out = null;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--out') {
      if (out !== null) throw new Error('Duplicate argument: --out');
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) {
        throw new Error('--out requires a file path');
      }
      out = value;
      index += 1;
    } else if (argument.startsWith('--out=')) {
      if (out !== null) throw new Error('Duplicate argument: --out');
      const value = argument.slice('--out='.length);
      if (!value) throw new Error('--out requires a file path');
      out = value;
    } else {
      throw new Error(
        `Unknown argument: ${argument}. Usage: export_backup.mjs [--out <file>]`
      );
    }
  }
  return { out };
}

export async function writeBackupFile(out, text) {
  await writeFile(out, text, { mode: 0o600 });
  await chmod(out, 0o600);
}

export async function writeBackup(argv = process.argv.slice(2)) {
  const { out } = parseExportArguments(argv);
  const url = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('NEON_DATABASE_URL (or DATABASE_URL) is not set');
  const backup = await getBackup(neon(url));
  const text = `${JSON.stringify(backup, null, 2)}\n`;
  if (out) {
    await writeBackupFile(out, text);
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
