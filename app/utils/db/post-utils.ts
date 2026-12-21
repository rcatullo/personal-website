import { sql } from './client'
import { Post, rowToPost } from './types'

export async function insertPost(post: Post): Promise<Post> {
  try {
    const rows = await sql()`
      INSERT INTO posts (title, slug, published, published_at, created_at, updated_at)
      VALUES (${post.title}, ${post.slug}, ${post.published},
              ${post.published_at}, ${post.created_at}, ${post.updated_at})
      RETURNING id, title, slug, published, published_at, created_at, updated_at`;
    return rowToPost(rows[0]);
  } catch (error) {
    throw new Error(`Failed to create post: ${error instanceof Error ? error.message : error}`);
  }
}

export async function insertContent(id: number, content: string): Promise<void> {
  try {
    await sql()`INSERT INTO content (id, markdown) VALUES (${id}, ${content})`;
  } catch (error) {
    throw new Error(`Failed to save post content: ${error instanceof Error ? error.message : error}`);
  }
}

export function validate({ title, published }: Post): void {
  if (!title?.trim()) throw new Error('Title is required');
  if (typeof published !== 'boolean') throw new Error('Published status must be a boolean');
}
