import type { Book } from './bookData';
import { titleToRgb, applyColorSettings } from '../../lib/spineGenerator';
import { hexToRgb } from '../../lib/colorExtractor';

// Stand-in cover for a book without one: the spine's colour (same rule as on the shelf) and the title
function DummyCover({ book }: { book: Book }) {
  const [r, g, b] = applyColorSettings(...((book.spineRgb && hexToRgb(book.spineRgb)) || titleToRgb(book.title)));
  const light = r * 0.299 + g * 0.587 + b * 0.114 > 160;
  return (
    <div
      className="w-20 h-28 shrink-0 rounded-md shadow-md flex flex-col justify-between overflow-hidden p-2"
      style={{ backgroundColor: `rgb(${r},${g},${b})`, color: light ? '#2b2b2b' : '#fff8ef' }}
    >
      <p className="font-[Manrope] font-semibold text-[10px] leading-tight line-clamp-5 break-words">{book.title}</p>
      {book.author && <p className="text-[8px] leading-tight opacity-80 line-clamp-2">{book.author}</p>}
    </div>
  );
}

interface SharedBookCardProps {
  book: Book;
  adding: boolean;
  onWant: () => void;
  onClose: () => void;
}

// A book tapped on someone's shared shelf, with a way to put it on your own list
export function SharedBookCard({ book, adding, onWant, onClose }: SharedBookCardProps) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/30" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-3xl bg-white px-6 pt-6 pb-10 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex gap-4">
          {book.coverImage ? (
            <img
              src={book.coverImage}
              alt=""
              className="w-20 h-28 shrink-0 rounded-md object-cover shadow-md"
            />
          ) : (
            <DummyCover book={book} />
          )}
          <div className="min-w-0">
            <h2 className="font-[Manrope] font-semibold text-lg leading-snug text-gray-800 break-words">{book.title}</h2>
            {book.author && <p className="mt-1 text-sm text-gray-500">{book.author}</p>}
            {book.pages && <p className="mt-1 text-xs text-gray-400">{book.pages} стр.</p>}
          </div>
        </div>
        <button
          onClick={onWant}
          disabled={adding}
          className="mt-6 w-full rounded-full py-3.5 font-[Manrope] font-semibold text-[16px] text-white shadow-md transition-transform active:scale-[0.97] disabled:opacity-60"
          style={{ background: '#01934f' }}
        >
          Тоже хочу прочитать
        </button>
      </div>
    </div>
  );
}
