// Wrapper for next-auth (server side) — the only place next-auth/next
// and next-auth/providers/* are imported. Client hooks live in
// next-auth-client.tsx and the edge-safe JWT reader in
// next-auth-token.ts; the split is by runtime boundary, not by topic.
import NextAuth from 'next-auth/next';
import GoogleProvider from 'next-auth/providers/google';
import {
  adminEmail,
  googleClientId,
  googleClientSecret,
  nextAuthSecret,
} from './config';

// The auth route handler. Sign-in is allowlisted to the admin email;
// everyone else is rejected by the signIn callback.
export const authHandler = NextAuth({
  providers: [
    GoogleProvider({
      clientId: googleClientId() as string,
      clientSecret: googleClientSecret() as string,
    }),
  ],
  session: {
    strategy: 'jwt',
  },
  secret: nextAuthSecret(),
  callbacks: {
    async signIn({ profile }) {
      return profile?.email === adminEmail();
    },
  },
});
