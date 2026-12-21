import { neon } from '@neondatabase/serverless';

export interface SqlClient {
  query: (
    text: string,
    params?: unknown[]
  ) => Promise<Array<Record<string, unknown>>>;
}

export function createPgliteSqlClient(): SqlClient {
  let databasePromise: Promise<{
    query: (
      text: string,
      params?: unknown[]
    ) => Promise<{ rows: Array<Record<string, unknown>> }>;
  }> | null = null;
  return {
    query: async (text, params) => {
      if (!databasePromise) {
        databasePromise = import('@electric-sql/pglite').then(
          ({ PGlite }) => new PGlite()
        );
      }
      const database = await databasePromise;
      const result = await database.query(text, params);
      return result.rows;
    },
  };
}

export function createSqlClient(connectionString: string): SqlClient {
  if (connectionString.startsWith('pglite://')) {
    return createPgliteSqlClient();
  }
  const sql = neon(connectionString);
  return {
    query: async (text, params) =>
      (await sql.query(text, params)) as Array<Record<string, unknown>>,
  };
}
