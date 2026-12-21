
import NextAuth, { getServerSession, type NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import {
  getAdminEmail,
  getGoogleClientId,
  getGoogleClientSecret,
  getNextAuthSecret,
} from './external_config';

export const authOptions: NextAuthOptions = {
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
};

export const authHandler = NextAuth(authOptions);

export async function getSessionEmail(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return (session?.user as { email?: string } | undefined)?.email ?? null;
}
