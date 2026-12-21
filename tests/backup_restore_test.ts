import { describe, expect, it } from 'vitest';
import {
  getBackup,
  getTableRows,
  parseExportArguments,
  validateBackupTable,
} from '../scripts/export_backup.mjs';
import {
  buildRestorePlan,
  buildUpsertQuery,
  parseRestoreArguments,
  updateFromBackup,
  validateBackup,
} from '../scripts/restore_backup.mjs';

const backup = {
  exported_at: '2026-12-21T00:00:00.000Z',
  tables: {
    posts: [{ id: 1, title: 'Hello', slug: 'hello', published: true }],
    post_redirects: [{ id: 2, old_slug: 'hi', post_id: 1 }],
    contact_messages: [{ id: 3, name: 'A', email: 'a@example.com', message: 'hi' }],
    schema_migrations: [{ id: '1797826218.sql' }],
  },
};

describe('validateBackupTable', () => {
  it('should reject tables outside the allowlist', () => {
    expect(() => validateBackupTable('users')).toThrow('Unknown backup table');
  });
});

describe('getTableRows', () => {
  it('should select allowlisted columns in id order', async () => {
    const queries: string[] = [];
    const sql = {
      query: async (text: string) => {
        queries.push(text);
        return [{ id: 1 }];
      },
    };
    await expect(getTableRows(sql, 'post_redirects')).resolves.toEqual([
      { id: 1 },
    ]);
    expect(queries[0]).toContain('FROM post_redirects ORDER BY id');
    expect(queries[0]).not.toContain('*');
  });
});

describe('getBackup', () => {
  it('should dump every backup table with a timestamp and no secrets', async () => {
    const sql = { query: async () => [{ id: 1 }] };
    const exported = await getBackup(sql, new Date('2026-12-21T00:00:00Z'));
    expect(exported.exported_at).toBe('2026-12-21T00:00:00.000Z');
    expect(Object.keys(exported.tables)).toEqual([
      'posts',
      'post_redirects',
      'contact_messages',
      'schema_migrations',
    ]);
    expect(JSON.stringify(exported)).not.toContain('postgres');
  });
});

describe('parseExportArguments', () => {
  it('should default to stdout and accept an output path', () => {
    expect(parseExportArguments([])).toEqual({ out: null });
    expect(parseExportArguments(['--out', 'backup.json'])).toEqual({
      out: 'backup.json',
    });
    expect(() => parseExportArguments(['--out'])).toThrow('--out requires');
  });
});

describe('validateBackup', () => {
  it('should accept a well-formed backup', () => {
    expect(validateBackup(backup)).toBe(backup);
  });

  it('should reject unknown tables, columns, and missing ids', () => {
    expect(() => validateBackup({ tables: { users: [] } })).toThrow(
      'Unknown backup table'
    );
    expect(() =>
      validateBackup({ tables: { posts: [{ id: 1, password: 'x' }] } })
    ).toThrow('Unknown column password');
    expect(() =>
      validateBackup({ tables: { posts: [{ title: 'x' }] } })
    ).toThrow('must contain id');
    expect(() => validateBackup(null)).toThrow('JSON object');
  });
});

describe('buildRestorePlan', () => {
  it('should count rows per table in restore order', () => {
    expect(buildRestorePlan(backup)).toEqual([
      { table: 'posts', rows: 1 },
      { table: 'post_redirects', rows: 1 },
      { table: 'contact_messages', rows: 1 },
      { table: 'schema_migrations', rows: 1 },
    ]);
  });
});

describe('buildUpsertQuery', () => {
  it('should build a parameterized idempotent upsert', () => {
    const query = buildUpsertQuery('posts', backup.tables.posts[0]);
    expect(query.text).toContain('INSERT INTO posts (id, title, slug, published)');
    expect(query.text).toContain('ON CONFLICT (id) DO UPDATE SET');
    expect(query.values).toEqual([1, 'Hello', 'hello', true]);
  });
});

describe('updateFromBackup', () => {
  it('should write nothing on a dry run', async () => {
    const queries: string[] = [];
    const sql = {
      query: async (text: string) => {
        queries.push(text);
        return [];
      },
    };
    const outcome = await updateFromBackup(sql, backup, false);
    expect(outcome.applied).toBe(false);
    expect(queries).toEqual([]);
  });

  it('should upsert every row and reset sequences when applied', async () => {
    const queries: string[] = [];
    const sql = {
      query: async (text: string) => {
        queries.push(text);
        return [];
      },
    };
    const outcome = await updateFromBackup(sql, backup, true);
    expect(outcome.applied).toBe(true);
    expect(queries.filter((text) => text.startsWith('INSERT'))).toHaveLength(4);
    expect(queries.filter((text) => text.includes('setval'))).toHaveLength(3);
  });
});

describe('parseRestoreArguments', () => {
  it('should default to dry run and require a file', () => {
    expect(parseRestoreArguments(['backup.json'])).toEqual({
      file: 'backup.json',
      apply: false,
    });
    expect(parseRestoreArguments(['backup.json', '--apply'])).toEqual({
      file: 'backup.json',
      apply: true,
    });
    expect(() => parseRestoreArguments([])).toThrow('Usage:');
  });
});
