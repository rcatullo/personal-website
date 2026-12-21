import { sql } from './client';
import { Post, rowToPost } from './types'

const POST_COLUMNS = 'id, title, slug, published, published_at, created_at, updated_at';

export async function getPosts(): Promise<Post[]> {
  const rows = await sql().query(
    `SELECT ${POST_COLUMNS} FROM posts WHERE published = true ORDER BY published_at DESC`
  );
  return rows.map(rowToPost);
}

// Server-side only: callers must verify the admin first (see
// app/api/posts/route.ts). Never import this from a client component.
export async function getDrafts(): Promise<Post[]> {
  const rows = await sql().query(
    `SELECT ${POST_COLUMNS} FROM posts WHERE published = false ORDER BY updated_at DESC`
  );
  return rows.map(rowToPost);
}

export async function getPostBySlug(slug: string): Promise<Post> {
  const rows = await sql()`
    SELECT id, title, slug, published, published_at, created_at, updated_at
    FROM posts WHERE slug = ${slug} AND published = true LIMIT 1`;
  if (rows.length === 0) {
    throw new Error('Error fetching post by slug: not found');
  }
  return rowToPost(rows[0]);
}

export async function getContentById(id: number): Promise<string> {
  const rows = await sql()`SELECT markdown FROM content WHERE id = ${id} LIMIT 1`;
  if (rows.length === 0) {
    throw new Error('Error fetching content by ID: not found');
  }
  return rows[0].markdown as string;
}

export async function getPostById(id: number): Promise<Post> {
  const rows = await sql()`
    SELECT id, title, slug, published, published_at, created_at, updated_at
    FROM posts WHERE id = ${id} LIMIT 1`;
  if (rows.length === 0) {
    throw new Error('Error fetching post by ID: not found');
  }
  return rowToPost(rows[0]);
}
