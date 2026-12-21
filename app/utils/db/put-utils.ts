import { sql } from './client';
import { Post, rowToPost } from './types'

export async function updatePost(update: Post): Promise<Post> {
    try {
        const rows = await sql()`
            UPDATE posts SET
                title = ${update.title},
                slug = ${update.slug},
                published = ${update.published},
                published_at = ${update.published_at},
                created_at = ${update.created_at},
                updated_at = ${update.updated_at}
            WHERE id = ${update.id}
            RETURNING id, title, slug, published, published_at, created_at, updated_at`;
        if (rows.length === 0) {
            throw new Error('post not found');
        }
        return rowToPost(rows[0]);
    } catch (error) {
        throw new Error(`Failed to update post: ${error instanceof Error ? error.message : error}`);
    }
}

export async function updateContent(id: number, content: string): Promise<void> {
    try {
        await sql()`UPDATE content SET markdown = ${content} WHERE id = ${id}`;
    } catch (error) {
        throw new Error(`Failed to update post content: ${error instanceof Error ? error.message : error}`);
    }
}
