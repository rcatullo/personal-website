import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildExpectedIndexName,
  checkMigrationDirectory,
  checkMigrationFileNames,
  checkTableIndexes,
  buildSchemaState,
  parseIndexColumns,
} from '../scripts/check_table_indexes.mjs';

describe('buildExpectedIndexName', () => {
  it('should prefix the table name and suffix _idx', () => {
    expect(buildExpectedIndexName('posts', ['slug'], false)).toBe('posts_slug_idx');
  });

  it('should join multiple columns in order', () => {
    expect(buildExpectedIndexName('posts', ['published', 'published_at'], false)).toBe(
      'posts_published_published_at_idx'
    );
  });

  it('should suffix unique indexes with _unique_idx', () => {
    expect(buildExpectedIndexName('posts', ['slug'], true)).toBe('posts_slug_unique_idx');
  });
});

describe('parseIndexColumns', () => {
  it('should strip sort directions', () => {
    expect(parseIndexColumns('published, published_at DESC')).toEqual([
      'published',
      'published_at',
    ]);
  });
});

describe('buildSchemaState', () => {
  it('should forget dropped tables and their indexes', () => {
    const state = buildSchemaState([
      'CREATE TABLE content (id bigint PRIMARY KEY); CREATE INDEX content_id_idx ON content (id);',
      'DROP TABLE IF EXISTS content;',
    ]);
    expect(state.tables.has('content')).toBe(false);
    expect(state.indexes.size).toBe(0);
  });

  it('should forget dropped indexes', () => {
    const state = buildSchemaState([
      'CREATE TABLE posts (slug text); CREATE INDEX posts_slug_idx ON posts (slug);',
      'DROP INDEX IF EXISTS posts_slug_idx;',
    ]);
    expect(state.indexes.size).toBe(0);
  });
});

describe('checkTableIndexes', () => {
  it('should accept a table with a correctly named index', () => {
    expect(
      checkTableIndexes([
        'CREATE TABLE posts (slug text); CREATE UNIQUE INDEX posts_slug_unique_idx ON posts (slug);',
      ])
    ).toEqual([]);
  });

  it('should reject a table whose only index is its primary key', () => {
    expect(checkTableIndexes(['CREATE TABLE posts (id bigint PRIMARY KEY);'])).toEqual([
      'table posts has no index',
    ]);
  });

  it('should reject an index name without the table prefix', () => {
    expect(
      checkTableIndexes([
        'CREATE TABLE posts (slug text); CREATE INDEX slug_idx ON posts (slug);',
      ])
    ).toEqual(['index slug_idx should be named posts_slug_idx']);
  });

  it('should reject a unique index without the _unique_idx suffix', () => {
    expect(
      checkTableIndexes([
        'CREATE TABLE posts (slug text); CREATE UNIQUE INDEX posts_slug_idx ON posts (slug);',
      ])
    ).toEqual(['index posts_slug_idx should be named posts_slug_unique_idx']);
  });

  it('should reject a plain index with the _unique_idx suffix', () => {
    expect(
      checkTableIndexes([
        'CREATE TABLE posts (slug text); CREATE INDEX posts_slug_unique_idx ON posts (slug);',
      ])
    ).toEqual(['index posts_slug_unique_idx should be named posts_slug_idx']);
  });

  it('should reject an index on an unknown table', () => {
    expect(
      checkTableIndexes(['CREATE INDEX posts_slug_idx ON posts (slug);'])
    ).toEqual(['index posts_slug_idx is on unknown table posts']);
  });
});

describe('checkMigrationDirectory', () => {
  it('should pass for the real migrations', async () => {
    const violations = await checkMigrationDirectory(
      path.join(process.cwd(), 'db/migrations')
    );
    expect(violations).toEqual([]);
  });
});

describe('checkMigrationFileNames', () => {
  it('should accept unix timestamp only filenames', () => {
    expect(checkMigrationFileNames(['1797826218.sql', '1797828209.sql'])).toEqual([]);
  });

  it('should reject numbered or descriptive filenames', () => {
    expect(checkMigrationFileNames(['0001_initial.sql'])).toEqual([
      'migration 0001_initial.sql must be named by unix timestamp only: {timestamp}.sql',
    ]);
    expect(checkMigrationFileNames(['1797826218_initial.sql'])).toHaveLength(1);
  });
});
