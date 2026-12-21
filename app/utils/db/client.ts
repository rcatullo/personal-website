import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

// Server-only Postgres client for Neon. DATABASE_URL is provided by the
// Vercel Neon integration and must never be NEXT_PUBLIC_-prefixed: unlike
// Supabase's anon key, this credential grants full database access, and
// there is no public REST API or Row Level Security layer behind it.
// Never import this module (or anything under app/utils/db) from a client
// component — go through app/api/posts/route.ts instead.
let _sql: NeonQueryFunction<false, false> | undefined;

export function sql(): NeonQueryFunction<false, false> {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error(
        'DATABASE_URL is not set. Create a Neon database via the Vercel ' +
        'integration (or set DATABASE_URL manually) before using the data layer.'
      );
    }
    _sql = neon(url);
  }
  return _sql;
}
