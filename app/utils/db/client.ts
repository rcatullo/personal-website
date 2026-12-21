import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

// Server-only Postgres client for Neon. The connection string comes from
// NEON_DATABASE_URL: the Neon database is connected via Vercel Marketplace
// with the NEON prefix because unprefixed names collide with the existing
// Supabase POSTGRES_* variables. DATABASE_URL is accepted as a fallback
// for local dev and once the Supabase variables are cleaned up. Never
// NEXT_PUBLIC_-prefix either: unlike Supabase's anon key, this credential
// grants full database access, and there is no public REST API or Row
// Level Security layer behind it. Never import this module (or anything
// under app/utils/db) from a client component — go through
// app/api/posts/route.ts instead.
let _sql: NeonQueryFunction<false, false> | undefined;

export function sql(): NeonQueryFunction<false, false> {
  if (!_sql) {
    const url = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
    if (!url) {
      throw new Error(
        'NEON_DATABASE_URL (or DATABASE_URL) is not set. Connect the Neon ' +
        'database via the Vercel integration with the NEON prefix (or set ' +
        'DATABASE_URL manually) before using the data layer.'
      );
    }
    _sql = neon(url);
  }
  return _sql;
}
