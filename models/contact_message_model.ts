import * as db from './db';

export type ContactMessage = {
  id: number;
  name: string;
  email: string;
  message: string;
  created_at: string;
};

const TABLE = 'contact_messages';

export function convertRowToContactMessage(row: db.Row): ContactMessage {
  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    message: String(row.message),
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

export async function add(
  message: Omit<ContactMessage, 'id' | 'created_at'>
): Promise<ContactMessage> {
  return convertRowToContactMessage(await db.add(TABLE, { ...message }));
}

export async function getAll(): Promise<ContactMessage[]> {
  const rows = await db.getAll(TABLE);
  return rows.map(convertRowToContactMessage);
}
