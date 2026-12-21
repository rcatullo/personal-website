import * as db from './db';

// Model for the content table (post markdown, 1:1 with posts:
// content.id = posts.id). Bare-verb functions, called via namespace
// import (contentModel.add(...)). Strict verb set only, no SQL here
// (generic helpers in models/db.ts), no business logic; writes exactly
// the row it is given, getters return null instead of throwing.

export type Content = {
  id: number;
  markdown: string;
};

const TABLE = 'content';

function rowToContent(row: db.Row): Content {
  return {
    id: Number(row.id),
    markdown: String(row.markdown),
  };
}

export async function add(content: Content): Promise<Content> {
  return rowToContent(await db.add(TABLE, { ...content }));
}

export async function update(content: Content): Promise<void> {
  await db.update(TABLE, content.id, { markdown: content.markdown });
}

export async function get(id: number): Promise<Content | null> {
  const row = await db.get(TABLE, id);
  return row === null ? null : rowToContent(row);
}
