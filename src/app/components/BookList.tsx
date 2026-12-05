import { useState, useRef } from 'react';
import { ChevronDown, Trash2 } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import type { Book } from './bookData';
import { useBooksContext } from '../context/BooksContext';
import { titleToRgb } from '../../lib/spineGenerator';
import { getFinishedYear } from '../../lib/bookYears';

function CoverPlaceholder({ title }: { title: string }) {
  const [r, g, b] = titleToRgb(title);
  const luminance = r * 0.299 + g * 0.587 + b * 0.114;
  const textColor = luminance > 140 ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.9)';
  const darkEdge = `rgba(0,0,0,0.18)`;
  const lightEdge = luminance > 140 ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.15)';

  return (
    <div
      className="absolute inset-0 rounded-br-[12px] rounded-tr-[1px] flex flex-col items-center justify-center px-2 overflow-hidden select-none"
      style={{
        background: `linear-gradient(135deg, rgb(${Math.min(r+20,255)},${Math.min(g+20,255)},${Math.min(b+20,255)}) 0%, rgb(${r},${g},${b}) 50%, rgb(${Math.max(r-25,0)},${Math.max(g-25,0)},${Math.max(b-25,0)}) 100%)`,
        boxShadow: `inset 3px 0 6px ${lightEdge}, inset -2px 0 4px ${darkEdge}`,
      }}
    >
      <p
        className="text-center text-[11px] font-semibold leading-tight break-words hyphens-auto"
        style={{ color: textColor, maxHeight: '90%', overflow: 'hidden' }}
      >
        {title}
      </p>
    </div>
  );
}

const getStatusStyles = (status?: string) => {
  switch (status) {
    case 'Reading':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
    case 'Finished':
      return 'bg-[#D1FAE5] text-[#065F46] border-[#A7F3D0]';
    case 'To Read':
    default:
      return 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]';
  }
};

interface BookListProps {
  title?: string;
  filter?: 'active' | 'finished';
  // With filter="finished": only books finished in this year
  year?: number;
  // Compact variant for the archive: no heading, no bottom padding
  embedded?: boolean;
}

export function BookList({ title = 'Хочу прочитать', filter = 'active', year, embedded = false }: BookListProps) {
  const { books, updateBook, deleteBook } = useBooksContext();
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const updateBookStatus = (book: Book, newStatus: 'To Read' | 'Reading' | 'Finished') => {
    const updates: Partial<Book> = { status: newStatus };
    if (newStatus === 'Finished') {
      updates.finishedAt = book.status === 'Finished' && book.finishedAt
        ? book.finishedAt
        : Date.now();
    } else {
      updates.finishedAt = undefined;
    }
    updateBook(book.id, updates).catch(console.error);
    setOpenDropdownId(null);
  };

  const handleDelete = (bookId: number) => {
    deleteBook(bookId).catch(console.error);
  };

  const booksWithInfo = books.filter(book =>
    (book.title || book.author) &&
    (filter === 'finished'
      ? book.status === 'Finished' && (year === undefined || getFinishedYear(book) === year)
      : book.status !== 'Finished')
  )
    // Finished: the most recently finished on top. Active: books being read on top, the rest keep their order
    .sort((a, b) => filter === 'finished'
      ? (b.finishedAt ?? 0) - (a.finishedAt ?? 0)
      : Number(b.status === 'Reading') - Number(a.status === 'Reading'));
  const statusOptions: Array<'To Read' | 'Reading' | 'Finished'> = ['To Read', 'Reading', 'Finished'];

  return (
    <div className={`px-4 bg-[#f8f8f8] ${embedded ? 'pb-2' : 'pb-24'}`}>
      {!embedded && <div className="text-center pt-6 pb-4 border-b border-gray-200/60">
        <div className="inline-block">
          <h2 className="text-gray-800 font-[Manrope] font-semibold tracking-[-0.01em] text-[22px]">{title}</h2>
          <img
            src="/underline-stroke-2.svg"
            alt=""
            aria-hidden="true"
            className="block mx-auto -mt-1"
            style={{ width: '100%', maxWidth: '190px', height: 'auto', opacity: 0.75 }}
          />
        </div>
      </div>}
      <ul className="divide-y divide-gray-200/60">
        {booksWithInfo.map((book) => (
          <li
            key={book.id}
            className="group flex items-center gap-3 py-3 hover:bg-gray-50 transition-colors px-2 rounded-lg"
          >
            {/* Book Cover Image */}
            <div className="w-28 h-40 flex-shrink-0 relative">
              {book.coverImage ? (
                <div className="absolute inset-0 pointer-events-none rounded-br-[12px] rounded-tr-[12px]">
                  <ImageWithFallback
                    src={book.coverImage}
                    alt={book.title || 'Book cover'}
                    className="absolute inset-0 max-w-none object-cover rounded-br-[12px] rounded-tr-[1px] size-full"
                  />
                  <div aria-hidden="true" className="absolute border-[#e2e3e3] border-b-4 border-l-4 border-solid inset-0 rounded-br-[12px] rounded-tr-[12px]" />
                </div>
              ) : (
                <CoverPlaceholder title={book.title || '?'} />
              )}
            </div>

            {/* Book Info */}
            <div className="flex-1 min-w-0 -mt-[75px]">
              <h3 className="text-base font-medium text-gray-900 truncate">
                {book.title || 'Untitled'}
              </h3>
              {book.author && (
                <p className="text-sm text-gray-500 truncate mt-0.5">
                  {book.author}
                </p>
              )}
              {book.status && (
                <div className="mt-1.5 inline-block relative" ref={openDropdownId === book.id ? dropdownRef : null}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenDropdownId(openDropdownId === book.id ? null : book.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border ${getStatusStyles(book.status)} hover:opacity-80 transition-opacity cursor-pointer`}
                  >
                    {book.status}
                    <ChevronDown className="w-3 h-3" />
                  </button>

                  {openDropdownId === book.id && (
                    <div className="absolute left-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50 min-w-[120px]">
                      {statusOptions.map((status) => (
                        <button
                          key={status}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateBookStatus(book, status);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs font-medium hover:bg-gray-50 transition-colors ${
                            book.status === status ? 'bg-gray-100' : ''
                          }`}
                        >
                          <span className={`inline-block px-2 py-0.5 rounded-full border ${getStatusStyles(status)}`}>
                            {status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Delete Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleDelete(book.id);
              }}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
              aria-label="Delete book"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </li>
        ))}
        {booksWithInfo.length === 0 && (
          <li className="py-8 text-center text-gray-400 text-sm">
            {filter === 'finished'
              ? 'Здесь появятся книги, которые ты прочитал/а. Но ты пока ничего не прочитал/а 😊'
              : 'No books with titles yet. Add titles to books using the config menu!'}
          </li>
        )}
      </ul>
    </div>
  );
}
