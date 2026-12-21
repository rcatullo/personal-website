// Single place that reads environment variables. Nothing else in the
// codebase touches process.env. Edge-safe (no Node imports) because
// middleware.ts runs in the edge runtime and imports this.
//
// Fail-closed: missing values come back undefined and callers keep
// their existing behavior — auth checks deny, the DB client throws
// with its explanatory message, NextAuth gets no secret/provider
// credentials and cannot sign anyone in. Values are returned raw
// (no trimming/casing) so each caller's existing normalization is
// preserved exactly.

export function isDevelopment(): boolean {
  return process.env.NODE_ENV === 'development';
}

/** Neon connection string; DATABASE_URL is the local-dev fallback. */
export function databaseUrl(): string | undefined {
  return process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
}

export function nextAuthSecret(): string | undefined {
  return process.env.NEXTAUTH_SECRET;
}

export function adminEmail(): string | undefined {
  return process.env.ADMIN_EMAIL;
}

export function googleClientId(): string | undefined {
  return process.env.GOOGLE_CLIENT_ID;
}

export function googleClientSecret(): string | undefined {
  return process.env.GOOGLE_CLIENT_SECRET;
}
