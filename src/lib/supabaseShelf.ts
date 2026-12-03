import { supabase } from './supabase';
import type { Book } from '../app/components/bookData';

type DbShelf = {
  share_token: string | null;
  decor_id: string | null;
  decor_height: number | null;
};

// Book fields a shared shelf gets from get_shared_shelf (no owner, no books still being read)
type SharedDbBook = {
  id: number;
  title: string;
  author: string | null;
  height: string;
  pages: number | null;
  tilt: number | null;
  status: string | null;
  spine_rgb: string | null;
  cover_image: string | null;
  completed_at: string | null;
};

export type SharedShelf = {
  books: Book[];
  decorId: string | null;
  decorHeight: number | null;
};

const TOKEN_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

// 16 random letters and digits: the link can't be guessed
function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => TOKEN_ALPHABET[b % TOKEN_ALPHABET.length]).join('');
}

export async function fetchShelf(userId: string): Promise<DbShelf | null> {
  const { data, error } = await supabase
    .from('shelves')
    .select('share_token, decor_id, decor_height')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as DbShelf | null;
}

export async function saveDecor(userId: string, decorId: string, decorHeight: number): Promise<void> {
  const { error } = await supabase
    .from('shelves')
    .upsert({ user_id: userId, decor_id: decorId, decor_height: decorHeight, updated_at: new Date().toISOString() });
  if (error) throw error;
}

// Returns the current share token, or makes a new one if the link is off
export async function enableShare(userId: string): Promise<string> {
  const shelf = await fetchShelf(userId);
  if (shelf?.share_token) return shelf.share_token;
  const token = randomToken();
  const { error } = await supabase
    .from('shelves')
    .upsert({ user_id: userId, share_token: token, updated_at: new Date().toISOString() });
  if (error) throw error;
  return token;
}

// Someone's shelf by link; null when the link is wrong or turned off
export async function fetchSharedShelf(token: string): Promise<SharedShelf | null> {
  const { data, error } = await supabase.rpc('get_shared_shelf', { p_token: token });
  if (error) throw error;
  if (!data) return null;
  const shelf = data as { decor_id: string | null; decor_height: number | null; books: SharedDbBook[] };
  return {
    decorId: shelf.decor_id,
    decorHeight: shelf.decor_height,
    books: shelf.books.map((db) => ({
      id: db.id,
      title: db.title,
      author: db.author ?? undefined,
      height: db.height,
      // Not used for drawing the shelf
      width: 'w-9',
      spineColor: '',
      pages: db.pages ?? undefined,
      tilt: db.tilt ?? 0,
      status: db.status as Book['status'],
      spineRgb: db.spine_rgb ?? undefined,
      coverImage: db.cover_image ?? undefined,
      finishedAt: db.completed_at ? Date.parse(db.completed_at) : undefined,
    })),
  };
}
