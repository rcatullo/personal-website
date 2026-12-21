import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';

export async function updateDatabase(sql, directory) {
  await sql.query(
    'CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())'
  );
  const applied = new Set(
    (await sql.query('SELECT id FROM schema_migrations')).map((row) => row.id)
  );
  const files = (await readdir(directory))
    .filter((file) => file.endsWith('.sql'))
    .sort();
  const ran = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const statements = (await readFile(path.join(directory, file), 'utf8'))
      .split(';')
      .map((statement) => statement.trim())
      .filter(Boolean);
    for (const statement of statements) {
      await sql.query(statement);
    }
    await sql.query('INSERT INTO schema_migrations (id) VALUES ($1)', [file]);
    ran.push(file);
  }
  return ran;
}

export async function updateMain() {
  const url = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('NEON_DATABASE_URL (or DATABASE_URL) is not set');
  const ran = await updateDatabase(
    neon(url),
    path.join(process.cwd(), 'db/migrations')
  );
  console.log(ran.length ? `Applied: ${ran.join(', ')}` : 'No pending migrations');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await updateMain();
}
