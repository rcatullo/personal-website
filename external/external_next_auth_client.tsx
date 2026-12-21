"use client";

import { SessionProvider, useSession, signIn, signOut } from 'next-auth/react';
import type { ReactNode } from 'react';

export { useSession, signIn, signOut };

export function AuthProvider({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
