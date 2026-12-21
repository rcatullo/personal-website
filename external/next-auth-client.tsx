"use client";

// Wrapper for next-auth/react — the only place that entry point is
// imported. Client components import the session hooks and provider
// from here.
import { SessionProvider, useSession, signIn, signOut } from 'next-auth/react';
import type { ReactNode } from 'react';

export { useSession, signIn, signOut };

export function AuthProvider({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
