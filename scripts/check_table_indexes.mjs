import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

export function buildExpectedIndexName(table, columns, unique) {
  const suffix = unique ? '_unique_idx' : '_idx';
  return `${table}_${columns.join('_')}${suffix}`;
}

export function parseIndexColumns(columnList) {
  return columnList
    .split(',')
    .map((column) => column.trim().split(/\s+/)[0].replaceAll('"', ''))
    .filter(Boolean);
}

export function buildSchemaState(sqlTexts) {
  const tables = new Set();
  const indexes = new Map();
  const pattern =
    /CREATE TABLE (?:IF NOT EXISTS )?(\w+)|DROP TABLE (?:IF EXISTS )?(\w+)|CREATE (UNIQUE )?INDEX (?:IF NOT EXISTS )?(\w+) ON (\w+) \(([^)]+)\)|DROP INDEX (?:IF EXISTS )?(\w+)/gi;
  for (const sql of sqlTexts) {
    for (const match of sql.matchAll(pattern)) {
      const [, createdTable, droppedTable, unique, indexName, indexTable, columnList, droppedIndex] =
        match;
      if (createdTable) tables.add(createdTable);
      if (droppedTable) {
        tables.delete(droppedTable);
        for (const [name, index] of indexes) {
          if (index.table === droppedTable) indexes.delete(name);
        }
      }
      if (indexName) {
        indexes.set(indexName, {
          table: indexTable,
          columns: parseIndexColumns(columnList),
          unique: Boolean(unique),
        });
      }
      if (droppedIndex) indexes.delete(droppedIndex);
    }
  }
  return { tables, indexes };
}

export function checkTableIndexes(sqlTexts) {
  const { tables, indexes } = buildSchemaState(sqlTexts);
  const violations = [];
  for (const table of tables) {
    const hasIndex = [...indexes.values()].some((index) => index.table === table);
    if (!hasIndex) violations.push(`table ${table} has no index`);
  }
  for (const [name, index] of indexes) {
    const expected = buildExpectedIndexName(index.table, index.columns, index.unique);
    if (name !== expected) {
      violations.push(`index ${name} should be named ${expected}`);
    }
    if (!tables.has(index.table)) {
      violations.push(`index ${name} is on unknown table ${index.table}`);
    }
  }
  return violations;
}

export function checkMigrationFileNames(files) {
  return files
    .filter((file) => !/^\d+\.sql$/.test(file))
    .map(
      (file) =>
        `migration ${file} must be named by unix timestamp only: {timestamp}.sql`
    );
}

export async function readMigrationSqlTexts(directory) {
  const files = (await readdir(directory))
    .filter((file) => file.endsWith('.sql'))
    .sort();
  const sqlTexts = [];
  for (const file of files) {
    sqlTexts.push(await readFile(path.join(directory, file), 'utf8'));
  }
  return sqlTexts;
}

export async function checkMigrationDirectory(directory) {
  const files = (await readdir(directory))
    .filter((file) => file.endsWith('.sql'))
    .sort();
  return [
    ...checkMigrationFileNames(files),
    ...checkTableIndexes(await readMigrationSqlTexts(directory)),
  ];
}

export async function checkMain() {
  const violations = await checkMigrationDirectory(
    path.join(process.cwd(), 'db/migrations')
  );
  if (violations.length > 0) {
    console.error(violations.join('\n'));
    process.exitCode = 1;
    return;
  }
  console.log('Every table has a correctly named index');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await checkMain();
}
