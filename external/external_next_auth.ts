

import NextAuth from 'next-auth/next';
import GoogleProvider from 'next-auth/providers/google';
import {
  getAdminEmail,
  getGoogleClientId,
  getGoogleClientSecret,
  getNextAuthSecret,
} from './external_config';

export const authHandler = NextAuth({
  providers: [
    GoogleProvider({
      clientId: getGoogleClientId() as string,
      clientSecret: getGoogleClientSecret() as string,
    }),
  ],
  pages: {
    signIn: '/login',
  },
  session: {
    strategy: 'jwt',
  },
  secret: getNextAuthSecret(),
  callbacks: {
    async signIn({ profile }) {
      return profile?.email === getAdminEmail();
    },
  },
});
