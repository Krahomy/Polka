import { Toaster } from 'sonner';
import { Shelf } from '../components/Shelf';
import { ShelfTest } from '../components/ShelfTest';
import { BookList } from '../components/BookList';
import { BottomNav } from '../components/BottomNav';

export default function MainPage() {
  return (
    <div className="min-h-screen bg-[#F8F8F8] text-gray-900 font-sans pb-24">
      <Toaster position="top-center" />
      <section className="bg-[#F8F8F8]">
        {/* Title above shelf */}
        <div className="text-center pt-3 pb-4 bg-[#F8F8F8]">
          <div className="inline-block">
            <h1 className="text-gray-800 font-[Manrope] font-semibold tracking-[-0.01em] text-[22px]">
              Прочитано в этом году
            </h1>
            <img
              src="/underline-stroke.svg"
              alt=""
              aria-hidden="true"
              className="block mx-auto -mt-1"
              style={{ width: '100%', maxWidth: '220px', height: 'auto', opacity: 0.75 }}
            />
          </div>
        </div>
        {/* Shelf Component */}
        <Shelf />

        {/* Test shelf for design comparison (design branch only) */}
        <div className="text-center pt-8 pb-4 bg-[#F8F8F8]">
          <h2 className="text-gray-500 font-[Open_Sans] text-[16px]">
            Тестовая полка
          </h2>
        </div>
        <ShelfTest />
      </section>

      <main className="max-w-md mx-auto relative z-0">
        <BookList />
      </main>

      <BottomNav />
    </div>
  );
}
