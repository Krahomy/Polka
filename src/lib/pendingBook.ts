import type { Book } from '../app/components/bookData';

// A book a guest wanted from someone's shared shelf, kept until they sign in on this device
export type PendingBook = Pick<Book, 'title' | 'author' | 'coverImage' | 'pages'>;

const PENDING_BOOK_KEY = 'pending-want-to-read';
const PENDING_BOOK_TTL = 7 * 24 * 60 * 60 * 1000;

export function savePendingBook(book: PendingBook) {
  try {
    localStorage.setItem(PENDING_BOOK_KEY, JSON.stringify({ book, savedAt: Date.now() }));
  } catch { /* ignore */ }
}

// Returns the waiting book once and forgets it
export function takePendingBook(): PendingBook | null {
  try {
    const raw = localStorage.getItem(PENDING_BOOK_KEY);
    if (!raw) return null;
    localStorage.removeItem(PENDING_BOOK_KEY);
    const { book, savedAt } = JSON.parse(raw) as { book: PendingBook; savedAt: number };
    return Date.now() - savedAt < PENDING_BOOK_TTL ? book : null;
  } catch {
    return null;
  }
}

const normalize = (s?: string) => (s ?? '').trim().toLowerCase();

// Same title and author: the book is already in the list
export function hasBook(books: Book[], book: PendingBook): boolean {
  return books.some((b) => normalize(b.title) === normalize(book.title) && normalize(b.author) === normalize(book.author));
}
