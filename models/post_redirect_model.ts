import * as db from './db';

export type PostRedirect = {
  id: number;
  old_slug: string;
  post_id: number;
  created_at: string;
};

const TABLE = 'post_redirects';

export function convertRowToPostRedirect(row: db.Row): PostRedirect {
  return {
    id: Number(row.id),
    old_slug: String(row.old_slug),
    post_id: Number(row.post_id),
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

export async function add(
  redirect: Omit<PostRedirect, 'id'>
): Promise<PostRedirect> {
  return convertRowToPostRedirect(await db.add(TABLE, { ...redirect }));
}

export async function update(
  redirect: PostRedirect
): Promise<PostRedirect | null> {
  const { id, ...row } = redirect;
  const updated = await db.update(TABLE, id, row);
  return updated === null ? null : convertRowToPostRedirect(updated);
}

export async function remove(id: number): Promise<void> {
  await db.remove(TABLE, id);
}

export async function getByOldSlug(
  oldSlug: string
): Promise<PostRedirect | null> {
  const row = await db.getBy(TABLE, { old_slug: oldSlug });
  return row === null ? null : convertRowToPostRedirect(row);
}

export async function getAllByPostId(
  postId: number
): Promise<PostRedirect[]> {
  const rows = await db.getAllBy(TABLE, { post_id: postId });
  return rows.map(convertRowToPostRedirect);
}
