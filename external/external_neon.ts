

import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

export type SqlClient = NeonQueryFunction<false, false>;

export function createSqlClient(connectionString: string): SqlClient {
  return neon(connectionString);
}
