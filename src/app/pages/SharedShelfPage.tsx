import { useEffect, useState } from 'react';
import { ShelfView } from '../components/Shelf';
import SpineSymbols from '../components/SpineSymbols';
import { ProfileIcon } from '../components/Avatar';
import { fetchSharedShelf } from '../../lib/supabaseShelf';
import type { SharedShelf } from '../../lib/supabaseShelf';
import { currentYear, finishedInYear } from '../../lib/bookYears';

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error' }
  | { status: 'ready'; shelf: SharedShelf };

// Someone's shelf opened by link: same look as the owner's, nothing can be changed
export default function SharedShelfPage({ token }: { token: string }) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    fetchSharedShelf(token)
      .then((shelf) => {
        if (!cancelled) setState(shelf ? { status: 'ready', shelf } : { status: 'missing' });
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setState({ status: 'error' });
      });
    return () => { cancelled = true; };
  }, [token]);

  if (state.status !== 'ready') {
    const message = state.status === 'loading'
      ? 'Загрузка...'
      : state.status === 'missing'
        ? 'Ссылка недействительна: владелец её отключил или в ней ошибка'
        : 'Не удалось загрузить полку. Попробуйте обновить страницу';
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 bg-[#F8F8F8] px-8 text-center">
        <p className="text-gray-400 text-sm">{message}</p>
        {state.status !== 'loading' && <OwnShelfLink />}
      </div>
    );
  }

  const books = finishedInYear(state.shelf.books, currentYear());

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-gray-900 font-sans pb-16">
      <SpineSymbols />
      <section className="bg-[#F8F8F8]">
        {/* Owner's nickname, then what the shelf is: no grammar to get wrong with any nickname */}
        <div className="text-center pt-3 pb-4 px-4 bg-[#F8F8F8]">
          {state.shelf.displayName && (
            <div className="flex items-center justify-center gap-2.5">
              <ProfileIcon className="w-9 h-9" />
              <h1 className="min-w-0 text-gray-800 font-[Manrope] font-semibold tracking-[-0.01em] text-[22px] break-words">
                {state.shelf.displayName}
              </h1>
            </div>
          )}
          <div className={`inline-block max-w-full ${state.shelf.displayName ? 'mt-3' : ''}`}>
            {state.shelf.displayName ? (
              <p className="text-gray-600 font-[Manrope] font-medium text-[18px]">
                Прочитано в {currentYear()}
              </p>
            ) : (
              <h1 className="text-gray-800 font-[Manrope] font-semibold tracking-[-0.01em] text-[22px]">
                Прочитано в этом году
              </h1>
            )}
            <img
              src="/underline-stroke.svg"
              alt=""
              aria-hidden="true"
              className="block mx-auto -mt-1"
              style={{ width: '100%', maxWidth: '220px', height: 'auto', opacity: 0.75 }}
            />
          </div>
        </div>
        <ShelfView
          books={books}
          decor={{ id: state.shelf.decorId, height: state.shelf.decorHeight }}
        />
      </section>

      <div className="relative z-30 flex flex-col items-center gap-4 pt-24 px-8 text-center">
        {books.length === 0 && (
          <p className="text-gray-400 text-sm">Пока ничего не прочитано в этом году</p>
        )}
        <OwnShelfLink />
      </div>
    </div>
  );
}

// Opens sign-up for a new visitor; a signed-in user just goes to their own shelf
function OwnShelfLink() {
  return (
    <a
      href="/?signup"
      className="inline-block rounded-full px-8 py-3.5 font-[Manrope] font-semibold text-[17px] text-[#fff8ef] shadow-md transition-transform active:scale-[0.97] hover:shadow-lg"
      style={{ background: 'linear-gradient(to bottom, #aec3a6, #7e9a78)' }}
    >
      Собрать свою полку
    </a>
  );
}
