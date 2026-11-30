import { useState } from 'react';
import { Toaster } from 'sonner';
import { ChevronDown } from 'lucide-react';
import { BookList } from '../components/BookList';
import { BottomNav } from '../components/BottomNav';
import { Shelf } from '../components/Shelf';
import { useBooksContext } from '../context/BooksContext';
import { booksCountLabel, currentYear, pastYearsShelves } from '../../lib/bookYears';

export default function LibraryPage() {
  const { books } = useBooksContext();
  const [openYear, setOpenYear] = useState<number | null>(null);
  const thisYear = currentYear();
  const archive = pastYearsShelves(books);

  return (
    <div className="min-h-screen bg-[#fcfaf6] text-gray-900 font-sans pb-24">
      <Toaster position="top-center" />
      <main className="max-w-md mx-auto relative z-0">
        <BookList title={`Прочитано в ${thisYear}`} filter="finished" year={thisYear} />

        {/* Shelves of past years; the main shelf starts empty every January 1 */}
        {archive.length > 0 && (
          <section className="bg-[#f8f8f8]">
            <div className="text-center pt-6 pb-4 px-4">
              <div className="inline-block">
                <h2 className="text-gray-800 font-[Manrope] font-semibold tracking-[-0.01em] text-[22px]">Архив</h2>
                <img
                  src="/underline-stroke-2.svg"
                  alt=""
                  aria-hidden="true"
                  className="block mx-auto -mt-1"
                  style={{ width: '100%', maxWidth: '190px', height: 'auto', opacity: 0.75 }}
                />
              </div>
            </div>

            {archive.map(({ year, books: yearBooks }) => {
              const isOpen = openYear === year;
              return (
                <div key={year} className="pb-16">
                  <button
                    type="button"
                    onClick={() => setOpenYear(isOpen ? null : year)}
                    aria-expanded={isOpen}
                    className="w-full flex items-baseline justify-between px-4 pb-2 text-left"
                  >
                    <span className="font-[Manrope] font-semibold text-lg text-gray-800">{year}</span>
                    <span className="flex items-center gap-1 text-sm text-gray-500">
                      {booksCountLabel(yearBooks.length)}
                      <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </span>
                  </button>
                  <Shelf books={yearBooks} />
                  {isOpen && (
                    <div className="pt-14">
                      <BookList filter="finished" year={year} embedded />
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
