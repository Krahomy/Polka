import type { Book } from './bookData';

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
          {book.coverImage && (
            <img
              src={book.coverImage}
              alt=""
              className="w-20 h-28 shrink-0 rounded-md object-cover shadow-md"
            />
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
          Хочу прочитать тоже
        </button>
      </div>
    </div>
  );
}
