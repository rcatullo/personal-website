import NextAuth, { getServerSession, type NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import {
  getAdminEmail,
  getGoogleClientId,
  getGoogleClientSecret,
  getNextAuthSecret,
} from './external_config';

export interface SignInProfile {
  email?: unknown;
  email_verified?: unknown;
}

export function checkIsVerifiedAdmin(
  profile: SignInProfile | null | undefined
): boolean {
  const adminEmail = getAdminEmail()?.trim().toLowerCase();
  if (!adminEmail || profile?.email_verified !== true) {
    return false;
  }
  if (typeof profile.email !== 'string') {
    return false;
  }
  const email = profile.email.trim().toLowerCase();
  return email !== '' && email === adminEmail;
}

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
    maxAge: 7 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  secret: getNextAuthSecret(),
  callbacks: {
    async signIn({ profile }) {
      return checkIsVerifiedAdmin(profile as SignInProfile | undefined);
    },
  },
};

export const authHandler = NextAuth(authOptions);

export async function getSessionEmail(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return (session?.user as { email?: string } | undefined)?.email ?? null;
}
