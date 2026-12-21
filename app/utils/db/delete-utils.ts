import { sql } from './client'
import { validateId } from 'app/utils/validation'

// content.id references posts(id) ON DELETE CASCADE (see db/schema.sql),
// so deleting the post removes its markdown too.
export async function deletePost(id: number) {
    try {
        await sql()`DELETE FROM posts WHERE id = ${id}`;
    } catch (error) {
        throw new Error(`Failed to delete post: ${error instanceof Error ? error.message : error}`);
    }
}

export function validateDeleteRequest(id: unknown): number {
    return validateId(id);
}
