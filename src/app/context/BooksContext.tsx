import React, { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from './AuthContext';
import type { Book } from '../components/bookData';
import {
  fetchUserBooks,
  insertBook,
  updateBook as dbUpdateBook,
  deleteBook as dbDeleteBook,
} from '../../lib/supabaseBooks';
import { takePendingBook, hasBook } from '../../lib/pendingBook';

const SPINE_COLORS = [
  'bg-[#3b3b3b]', 'bg-[#1e293b]', 'bg-[#92400e]', 'bg-[#4b5563]',
  'bg-[#d97706]', 'bg-[#57534e]', 'bg-[#1f2937]', 'bg-[#a16207]',
  'bg-[#14532d]', 'bg-[#ef4444]', 'bg-[#9ca3af]', 'bg-[#e5e1db]',
];
const HEIGHT_OPTIONS = ['h-48', 'h-50', 'h-52', 'h-54', 'h-56'];
const WIDTH_OPTIONS = ['w-8', 'w-9', 'w-10'];

const pick = <T,>(options: T[]): T => options[Math.floor(Math.random() * options.length)];

// Look of a new book on the shelf: random height, width, colour and tilt
export function newBookLook(): Pick<Book, 'height' | 'width' | 'spineColor' | 'tilt'> {
  return {
    height: pick(HEIGHT_OPTIONS),
    width: pick(WIDTH_OPTIONS),
    spineColor: pick(SPINE_COLORS),
    tilt: Math.floor(Math.random() * 9) - 4,
  };
}

interface BooksContextValue {
  books: Book[];
  loading: boolean;
  addBook: (title: string, author: string, coverImage?: string, pages?: number) => Promise<Book>;
  updateBook: (id: number, updates: Partial<Book>) => Promise<void>;
  deleteBook: (id: number) => Promise<void>;
}

const BooksContext = createContext<BooksContextValue | null>(null);

export function BooksProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    setLoading(true);
    fetchUserBooks(user.id)
      .then(async (fetched) => {
        if (cancelled) return;
        setBooks(fetched);
        // A book picked on someone's shared shelf before signing in
        const pending = takePendingBook();
        if (pending && !hasBook(fetched, pending)) {
          const added = await insertBook(user.id, {
            ...pending,
            pages: pending.pages ?? 300,
            ...newBookLook(),
            status: 'To Read',
          });
          if (cancelled) return;
          setBooks(prev => [...prev, added]);
          toast.success(`«${added.title}» добавлена в «Хочу прочитать»`);
        }
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [user?.id]);

  async function addBook(title: string, author: string, coverImage?: string, pages?: number): Promise<Book> {
    if (!user) throw new Error('Not authenticated');
    const newBook = await insertBook(user.id, {
      title,
      author,
      coverImage,
      pages: pages ?? 300,
      ...newBookLook(),
      status: 'To Read',
    });
    setBooks(prev => [...prev, newBook]);
    return newBook;
  }

  async function updateBook(id: number, updates: Partial<Book>): Promise<void> {
    await dbUpdateBook(id, updates);
    setBooks(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
  }

  async function deleteBook(id: number): Promise<void> {
    await dbDeleteBook(id);
    setBooks(prev => prev.filter(b => b.id !== id));
  }

  return (
    <BooksContext.Provider value={{ books, loading, addBook, updateBook, deleteBook }}>
      {children}
    </BooksContext.Provider>
  );
}

export function useBooksContext() {
  const ctx = useContext(BooksContext);
  if (!ctx) throw new Error('useBooksContext must be used within BooksProvider');
  return ctx;
}
