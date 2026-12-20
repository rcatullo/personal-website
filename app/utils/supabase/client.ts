import { createClient } from '@supabase/supabase-js';

// On the server, prefer the service-role key so API routes and server
// components keep working once Row Level Security is locked down to
// "anon can only SELECT published posts" (see supabase/rls-policies.sql).
// The service-role key bypasses RLS, so it must never reach the browser:
// it is read from a non-NEXT_PUBLIC_ env var, which Next.js does not inline
// into client bundles, and the typeof window check keeps this branch
// server-only. In the browser this always uses the public anon key.
//
// If SUPABASE_SERVICE_ROLE_KEY is not set, the server falls back to the anon
// key so the site keeps working before the key is configured — but admin
// writes and draft reads will break once RLS is locked down without it.
const isServer = typeof window === 'undefined';
const serviceRoleKey = isServer
  ? process.env.SUPABASE_SERVICE_ROLE_KEY
  : undefined;

if (isServer && !serviceRoleKey) {
  console.warn(
    'SUPABASE_SERVICE_ROLE_KEY is not set; falling back to the anon key on the server. ' +
    'Admin writes/draft reads will fail once Supabase RLS is locked down.'
  );
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  serviceRoleKey ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default supabase;
