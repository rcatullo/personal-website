// Wrapper for next-auth/jwt — the only place that entry point is
// imported. Kept separate from next-auth.ts because middleware.ts
// (edge runtime) needs token verification without pulling the full
// NextAuth handler and Google provider into the edge bundle.
import { getToken } from 'next-auth/jwt';
import type { NextRequest } from 'next/server';

export interface AuthToken {
  email?: string | null;
  [key: string]: unknown;
}

export async function getAuthToken(
  req: NextRequest,
  secret: string | undefined
): Promise<AuthToken | null> {
  return (await getToken({ req, secret })) as AuthToken | null;
}
