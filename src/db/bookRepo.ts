import type { Book, CustomSticker } from '@/types/book';

import { getDb } from './index';

export async function loadBook(id: string): Promise<Book | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ data_json: string }>(
    'SELECT data_json FROM books WHERE id = ?;',
    [id],
  );
  if (!row) return null;
  try {
    return JSON.parse(row.data_json) as Book;
  } catch (e) {
    console.warn('[db] loadBook parse failed:', e);
    return null;
  }
}

export async function saveBook(book: Book): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO books (id, title, data_json, updated_at) VALUES (?, ?, ?, ?);',
    [book.id, book.title, JSON.stringify(book), Date.now()],
  );
}

export async function loadCustomStickers(): Promise<CustomSticker[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    uri: string;
    width: number;
    height: number;
  }>(
    'SELECT id, uri, width, height FROM custom_stickers ORDER BY created_at ASC;',
  );
  return rows;
}

export async function addCustomSticker(s: CustomSticker): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO custom_stickers (id, uri, width, height, created_at) VALUES (?, ?, ?, ?, ?);',
    [s.id, s.uri, s.width, s.height, Date.now()],
  );
}

export async function removeCustomSticker(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM custom_stickers WHERE id = ?;', [id]);
}
