import * as db from './db';

// Model for the posts table. The file provides the noun, so functions
// are bare verbs — import * as postModel from 'models/post' and call
// postModel.add(...), postModel.getBySlug(...). Strict verb set only:
// add/update/remove/get/getAll/getBy{Property}/getAllBy{Property}.
//
// No SQL here (that lives in the generic helpers in models/db.ts) and
// no business logic, validation, defaults, or ordering — a model
// writes exactly the row it is given and returns rows; the service
// decides what "not found" means, so getters return null.

export type Post = {
  id: number;
  title: string;
  slug: string;
  published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
};

const TABLE = 'posts';

// Postgres returns timestamptz columns as Date objects (and int8 ids as
// strings); normalize rows to the Post shape.
function rowToPost(row: db.Row): Post {
  const toIso = (v: unknown): string =>
    v instanceof Date ? v.toISOString() : String(v);
  return {
    id: Number(row.id),
    title: String(row.title),
    slug: String(row.slug),
    published: Boolean(row.published),
    published_at: toIso(row.published_at),
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
  };
}

export async function add(post: Omit<Post, 'id'>): Promise<Post> {
  return rowToPost(await db.add(TABLE, { ...post }));
}

export async function update(post: Post): Promise<Post | null> {
  const { id, ...row } = post;
  const updated = await db.update(TABLE, id, row);
  return updated === null ? null : rowToPost(updated);
}

// content.id references posts(id) ON DELETE CASCADE (see db/schema.sql),
// so removing the post removes its markdown too.
export async function remove(id: number): Promise<void> {
  await db.remove(TABLE, id);
}

export async function get(id: number): Promise<Post | null> {
  const row = await db.get(TABLE, id);
  return row === null ? null : rowToPost(row);
}

export async function getBySlug(slug: string): Promise<Post | null> {
  const row = await db.getBy(TABLE, { slug });
  return row === null ? null : rowToPost(row);
}

export async function getAllByPublished(
  published: boolean
): Promise<Post[]> {
  const rows = await db.getAllBy(TABLE, { published });
  return rows.map(rowToPost);
}
