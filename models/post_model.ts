import * as db from './db';

export type Post = {
  id: number;
  title: string;
  slug: string;
  published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
  markdown: string;
  version: number;
  slug_manual: boolean;
};

const TABLE = 'posts';

export function convertToIso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

export function convertRowToPost(row: db.Row): Post {
  return {
    id: Number(row.id),
    title: String(row.title),
    slug: String(row.slug),
    published: Boolean(row.published),
    published_at: convertToIso(row.published_at),
    created_at: convertToIso(row.created_at),
    updated_at: convertToIso(row.updated_at),
    markdown: String(row.markdown ?? ''),
    version: Number(row.version ?? 1),
    slug_manual: Boolean(row.slug_manual),
  };
}

export async function add(post: Omit<Post, 'id'>): Promise<Post> {
  return convertRowToPost(await db.add(TABLE, { ...post }));
}

export async function update(
  post: Post,
  expectedVersion?: number
): Promise<Post | null> {
  const { id, ...row } = post;
  const updated =
    expectedVersion === undefined
      ? await db.update(TABLE, id, row)
      : await db.updateBy(TABLE, { id, version: expectedVersion }, row);
  return updated === null ? null : convertRowToPost(updated);
}

export async function remove(id: number): Promise<void> {
  await db.remove(TABLE, id);
}

export async function get(id: number): Promise<Post | null> {
  const row = await db.get(TABLE, id);
  return row === null ? null : convertRowToPost(row);
}

export async function getBySlug(slug: string): Promise<Post | null> {
  const row = await db.getBy(TABLE, { slug });
  return row === null ? null : convertRowToPost(row);
}

export async function getAllByPublished(
  published: boolean
): Promise<Post[]> {
  const rows = await db.getAllBy(TABLE, { published });
  return rows.map(convertRowToPost);
}
