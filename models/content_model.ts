import * as db from './db_helpers';

export type Content = {
  id: number;
  markdown: string;
};

const TABLE = 'content';

export function convertRowToContent(row: db.Row): Content {
  return {
    id: Number(row.id),
    markdown: String(row.markdown),
  };
}

export async function add(content: Content): Promise<Content> {
  return convertRowToContent(await db.add(TABLE, { ...content }));
}

export async function update(content: Content): Promise<void> {
  await db.update(TABLE, content.id, { markdown: content.markdown });
}

export async function get(id: number): Promise<Content | null> {
  const row = await db.get(TABLE, id);
  return row === null ? null : convertRowToContent(row);
}
