

export function isDevelopment(): boolean {
  return process.env.NODE_ENV === 'development';
}

export function getDatabaseUrl(): string | undefined {
  return process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
}

export function getNextAuthSecret(): string | undefined {
  return process.env.NEXTAUTH_SECRET;
}

export function getAdminEmail(): string | undefined {
  return process.env.ADMIN_EMAIL;
}

export function getGoogleClientId(): string | undefined {
  return process.env.GOOGLE_CLIENT_ID;
}

export function getGoogleClientSecret(): string | undefined {
  return process.env.GOOGLE_CLIENT_SECRET;
}

export function getSentryDsn(): string | undefined {
  return process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
}

export function getResendApiKey(): string | undefined {
  return process.env.RESEND_API_KEY;
}

export function getContactFromEmail(): string | undefined {
  return process.env.CONTACT_FROM_EMAIL;
}
