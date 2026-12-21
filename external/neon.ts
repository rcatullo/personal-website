// Wrapper for @neondatabase/serverless — the only place that package
// is imported. Server-only: the connection string grants full
// database access, so never import this from a client component.
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

export type SqlClient = NeonQueryFunction<false, false>;

export function createSqlClient(connectionString: string): SqlClient {
  return neon(connectionString);
}
