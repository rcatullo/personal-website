import { mkdtemp, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  getBackup,
  getTableRows,
  parseExportArguments,
  validateBackupTable,
  writeBackupFile,
} from '../scripts/export_backup.mjs';
import {
  buildRestorePlan,
  buildUpsertQuery,
  getDatabaseHost,
  parseRestoreArguments,
  updateFromBackup,
  validateApplyConfirmation,
  validateBackup,
  validateColumnValue,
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

  it('should accept --out=<file> and reject unknown arguments', () => {
    expect(parseExportArguments(['--out=backup.json'])).toEqual({
      out: 'backup.json',
    });
    expect(() => parseExportArguments(['--out='])).toThrow('--out requires');
    expect(() => parseExportArguments(['--bogus'])).toThrow(
      'Unknown argument: --bogus'
    );
    expect(() => parseExportArguments(['backup.json'])).toThrow(
      'Unknown argument: backup.json'
    );
    expect(() =>
      parseExportArguments(['--out', 'a.json', '--out=b.json'])
    ).toThrow('Duplicate argument: --out');
  });
});

describe('writeBackupFile', () => {
  it('should write backups readable only by the owner', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'backup-'));
    const file = path.join(directory, 'backup.json');
    await writeFile(file, 'old', { mode: 0o644 });
    await writeBackupFile(file, 'new');
    expect((await stat(file)).mode & 0o777).toBe(0o600);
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

  it('should reject rows with missing required columns and bad types', () => {
    expect(() =>
      validateBackup({ tables: { posts: [{ id: 1, title: 'x' }] } })
    ).toThrow('must contain slug');
    expect(() =>
      validateBackup({
        tables: { posts: [{ id: 'x', title: 'x', slug: 'x' }] },
      })
    ).toThrow('must be a valid integer');
    expect(() =>
      validateBackup({
        tables: {
          posts: [{ id: 1, title: 'x', slug: 'x', published: 'yes' }],
        },
      })
    ).toThrow('must be a valid boolean');
    expect(() =>
      validateBackup({
        tables: {
          contact_messages: [
            {
              id: 1,
              name: 'A',
              email: 'a@example.com',
              message: 'hi',
              created_at: 'not-a-date',
            },
          ],
        },
      })
    ).toThrow('must be a valid timestamp');
  });

  it('should reject duplicate ids and slugs before any writes', () => {
    expect(() =>
      validateBackup({
        tables: {
          posts: [
            { id: 1, title: 'A', slug: 'a' },
            { id: 1, title: 'B', slug: 'b' },
          ],
        },
      })
    ).toThrow('Duplicate id 1');
    expect(() =>
      validateBackup({
        tables: {
          posts: [
            { id: 1, title: 'A', slug: 'same' },
            { id: 2, title: 'B', slug: 'same' },
          ],
        },
      })
    ).toThrow('Duplicate slug same');
  });
});

describe('validateColumnValue', () => {
  it('should accept numeric string ids from the database driver', () => {
    expect(() => validateColumnValue('posts', 'id', '42')).not.toThrow();
    expect(() => validateColumnValue('posts', 'markdown', '')).not.toThrow();
    expect(() => validateColumnValue('posts', 'title', '')).toThrow(
      'valid string'
    );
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
      confirm: null,
    });
    expect(
      parseRestoreArguments([
        'backup.json',
        '--apply',
        '--confirm=db.example.com',
      ])
    ).toEqual({ file: 'backup.json', apply: true, confirm: 'db.example.com' });
    expect(() => parseRestoreArguments([])).toThrow('Usage:');
  });

  it('should reject unknown, duplicate, and misplaced arguments', () => {
    expect(() => parseRestoreArguments(['backup.json', '--bogus'])).toThrow(
      'Unknown argument: --bogus'
    );
    expect(() =>
      parseRestoreArguments(['backup.json', 'other.json'])
    ).toThrow('Unexpected argument: other.json');
    expect(() =>
      parseRestoreArguments(['backup.json', '--confirm=db.example.com'])
    ).toThrow('--confirm is only valid with --apply');
    expect(() =>
      parseRestoreArguments(['backup.json', '--apply', '--confirm='])
    ).toThrow('--confirm requires a host');
    expect(() =>
      parseRestoreArguments(['backup.json', '--apply', '--apply'])
    ).toThrow('Duplicate argument: --apply');
  });
});

describe('getDatabaseHost', () => {
  it('should extract the host without credentials', () => {
    expect(
      getDatabaseHost('postgresql://user:secret@db.example.com:5432/neondb')
    ).toBe('db.example.com');
    expect(() => getDatabaseHost('not a url')).toThrow('not a valid URL');
  });
});

describe('validateApplyConfirmation', () => {
  it('should require --confirm to match the database host when applying', () => {
    expect(() =>
      validateApplyConfirmation(false, null, 'db.example.com')
    ).not.toThrow();
    expect(() =>
      validateApplyConfirmation(true, 'db.example.com', 'db.example.com')
    ).not.toThrow();
    expect(() => validateApplyConfirmation(true, null, 'db.example.com')).toThrow(
      '--confirm=db.example.com'
    );
    expect(() =>
      validateApplyConfirmation(true, 'other.example.com', 'db.example.com')
    ).toThrow('Refusing to apply');
    expect(() => validateApplyConfirmation(true, 'x', null)).toThrow(
      'is not set'
    );
  });
});
