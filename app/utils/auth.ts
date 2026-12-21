import { NextResponse } from 'next/server';
import { getAuthToken } from 'external/next-auth-token';
import { adminEmail as configAdminEmail, nextAuthSecret } from 'external/config';
import type { NextRequest } from 'next/server';

/**
 * Server-side admin check for API routes.
 *
 * The middleware only guards the /stacks/new-post *page* and excludes /api
 * routes, so every mutating (or draft-reading) API handler must verify the
 * caller itself. A request is admin only if it carries a valid NextAuth JWT
 * whose email matches ADMIN_EMAIL — the same allowlist the signIn callback
 * in external/next-auth.ts enforces. Fails closed: if
 * ADMIN_EMAIL or NEXTAUTH_SECRET is unset, nobody is admin.
 */
export async function isAdminRequest(req: NextRequest): Promise<boolean> {
  const adminEmail = configAdminEmail()?.trim().toLowerCase();
  const secret = nextAuthSecret();
  if (!adminEmail || !secret) {
    return false;
  }

  try {
    const token = await getAuthToken(req, secret);
    const email = typeof token?.email === 'string'
      ? token.email.trim().toLowerCase()
      : null;
    return email !== null && email === adminEmail;
  } catch {
    return false;
  }
}

/**
 * Returns a 401 response if the request is not from the signed-in admin,
 * or null if the handler may proceed.
 */
export async function requireAdmin(req: NextRequest): Promise<NextResponse | null> {
  if (await isAdminRequest(req)) {
    return null;
  }
  return NextResponse.json(
    { success: false, error: 'Unauthorized' },
    { status: 401 }
  );
}
