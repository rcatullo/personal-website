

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
