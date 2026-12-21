// One-time import of the Supabase export into Neon, preserving post ids
// (content.id == posts.id). Idempotent: re-running upserts the same rows.
//
// Usage:
//   NEON_DATABASE_URL=postgresql://... node scripts/import-supabase-export.mjs <export.json>
// (DATABASE_URL is accepted as a fallback.)
//
// The export JSON has shape { posts: [...], content: [...] } with the
// column names from db/schema.sql. Run db/schema.sql first.
import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';

const file = process.argv[2];
const databaseUrl = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
if (!file || !databaseUrl) {
  console.error('Usage: NEON_DATABASE_URL=... node scripts/import-supabase-export.mjs <export.json>');
  process.exit(1);
}

const { posts, content } = JSON.parse(readFileSync(file, 'utf8'));
const sql = neon(databaseUrl);

const queries = [
  ...posts.map((p) => sql`
    INSERT INTO posts (id, created_at, title, slug, published, updated_at, published_at)
    VALUES (${p.id}, ${p.created_at}, ${p.title}, ${p.slug}, ${p.published},
            ${p.updated_at}, ${p.published_at})
    ON CONFLICT (id) DO UPDATE SET
      created_at = EXCLUDED.created_at, title = EXCLUDED.title,
      slug = EXCLUDED.slug, published = EXCLUDED.published,
      updated_at = EXCLUDED.updated_at, published_at = EXCLUDED.published_at`),
  ...content.map((c) => sql`
    INSERT INTO content (id, markdown) VALUES (${c.id}, ${c.markdown})
    ON CONFLICT (id) DO UPDATE SET markdown = EXCLUDED.markdown`),
  sql`SELECT setval(pg_get_serial_sequence('posts', 'id'),
                    COALESCE((SELECT MAX(id) FROM posts), 1))`,
];

await sql.transaction(queries);
const [{ posts: postCount }] = await sql`SELECT count(*)::int AS posts FROM posts`;
const [{ content: contentCount }] = await sql`SELECT count(*)::int AS content FROM content`;
console.log(`Imported. posts=${postCount} content=${contentCount} (export had ${posts.length}/${content.length})`);
