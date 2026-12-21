import * as db from './db_helpers';

export type Post = {
  id: number;
  title: string;
  slug: string;
  published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
  markdown: string;
};

const TABLE = 'posts';

export function convertRowToPost(row: db.Row): Post {
  const convertToIso = (v: unknown): string =>
    v instanceof Date ? v.toISOString() : String(v);
  return {
    id: Number(row.id),
    title: String(row.title),
    slug: String(row.slug),
    published: Boolean(row.published),
    published_at: convertToIso(row.published_at),
    created_at: convertToIso(row.created_at),
    updated_at: convertToIso(row.updated_at),
    markdown: String(row.markdown ?? ''),
  };
}

export async function add(post: Omit<Post, 'id'>): Promise<Post> {
  return convertRowToPost(await db.add(TABLE, { ...post }));
}

export async function update(post: Post): Promise<Post | null> {
  const { id, ...row } = post;
  const updated = await db.update(TABLE, id, row);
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
