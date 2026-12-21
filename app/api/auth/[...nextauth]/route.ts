// NextAuth handler; configuration lives in external/next-auth.ts.
import { authHandler } from 'external/next-auth';

export { authHandler as GET, authHandler as POST };
