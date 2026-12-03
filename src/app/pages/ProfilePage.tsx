import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useBooksContext } from '../context/BooksContext';
import { BottomNav } from '../components/BottomNav';
import { NewPasswordForm } from '../components/NewPasswordForm';
import { currentYear, finishedInYear } from '../../lib/bookYears';
import { fetchShelf, saveShelf } from '../../lib/supabaseShelf';
import { NicknameDialog } from '../components/NicknameDialog';

export default function ProfilePage() {
  const { user, signOut } = useAuth();
  const { books } = useBooksContext();
  const [changingPassword, setChangingPassword] = useState(false);
  // Nickname on the shared shelf; undefined while loading
  const [displayName, setDisplayName] = useState<string | null | undefined>(undefined);
  const [editingName, setEditingName] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchShelf(user.id)
      .then((shelf) => { if (!cancelled) setDisplayName(shelf?.display_name ?? null); })
      .catch(console.error);
    return () => { cancelled = true; };
  }, [user?.id]);

  async function saveDisplayName(name: string) {
    if (!user) return;
    setEditingName(false);
    try {
      await saveShelf(user.id, { display_name: name });
      setDisplayName(name);
      toast.success('Ник сохранён');
    } catch (e) {
      console.error(e);
      toast.error('Не удалось сохранить ник');
    }
  }

  const email = user?.email ?? '';
  const initials = email.charAt(0).toUpperCase();

  const thisYear = currentYear();
  const finished = finishedInYear(books, thisYear).length;
  const reading = books.filter(b => b.status === 'Reading').length;
  const toRead = books.filter(b => b.status === 'To Read').length;

  return (
    <div className="min-h-screen bg-[#fcfaf6] text-gray-900 font-sans pb-24">
      <main className="max-w-md mx-auto px-6 pt-12">

        {/* Avatar + Email */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-20 h-20 rounded-full bg-[#3b3b3b] flex items-center justify-center mb-4 shadow-md">
            <span className="text-white text-3xl font-semibold font-[Open_Sans]">{initials}</span>
          </div>
          {displayName && <p className="text-lg font-semibold text-gray-800 mb-1">{displayName}</p>}
          <p className="text-sm text-gray-500">{email}</p>
          {displayName !== undefined && (
            <button
              onClick={() => setEditingName(true)}
              className="mt-2 text-sm text-gray-500 underline underline-offset-4 hover:text-black transition-colors"
            >
              {displayName ? 'Изменить ник' : 'Задать ник'}
            </button>
          )}
        </div>

        {editingName && (
          <NicknameDialog
            initial={displayName ?? ''}
            submitLabel="Сохранить"
            onClose={() => setEditingName(false)}
            onSubmit={saveDisplayName}
          />
        )}

        {/* Stats */}
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3 px-1">
          Моя статистика
        </h3>
        <div className="grid grid-cols-3 gap-3 mb-10">
          <div className="bg-[#fff8ef] rounded-2xl p-4 text-center shadow-sm">
            <p className="text-3xl font-bold text-gray-800">{finished}</p>
            <p className="text-xs text-gray-500 mt-1 leading-snug">Прочитано в {thisYear}</p>
          </div>
          <div className="bg-[#fff8ef] rounded-2xl p-4 text-center shadow-sm">
            <p className="text-3xl font-bold text-gray-800">{reading}</p>
            <p className="text-xs text-gray-500 mt-1 leading-snug">Читаю сейчас</p>
          </div>
          <div className="bg-[#fff8ef] rounded-2xl p-4 text-center shadow-sm">
            <p className="text-3xl font-bold text-gray-800">{toRead}</p>
            <p className="text-xs text-gray-500 mt-1 leading-snug">Хочу прочитать</p>
          </div>
        </div>

        {/* Change password */}
        {changingPassword ? (
          <div className="mb-3">
            <NewPasswordForm
              submitLabel="Сохранить пароль"
              onDone={() => {
                toast.success('Пароль изменён');
                setChangingPassword(false);
              }}
            />
            <button
              onClick={() => setChangingPassword(false)}
              className="w-full mt-3 text-sm text-gray-500 hover:text-black transition-colors"
            >
              Отмена
            </button>
          </div>
        ) : (
          <button
            onClick={() => setChangingPassword(true)}
            className="w-full py-3 mb-3 rounded-xl border border-gray-300 text-sm text-gray-600 hover:bg-gray-100 transition-colors"
          >
            Сменить пароль
          </button>
        )}

        {/* Sign out */}
        <button
          onClick={() => signOut()}
          className="w-full py-3 rounded-xl border border-gray-300 text-sm text-gray-600 hover:bg-gray-100 transition-colors"
        >
          Выйти
        </button>

      </main>
      <BottomNav />
    </div>
  );
}
