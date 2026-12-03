import { useState } from 'react';
import { DISPLAY_NAME_MAX } from '../../lib/supabaseShelf';

interface NicknameDialogProps {
  initial?: string;
  submitLabel: string;
  onSubmit: (name: string) => void;
  onClose: () => void;
}

// Asks for the name or nickname shown above the shared shelf
export function NicknameDialog({ initial = '', submitLabel, onSubmit, onClose }: NicknameDialogProps) {
  const [name, setName] = useState(initial);
  const trimmed = name.trim();

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 px-6"
      onClick={onClose}
    >
      <form
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (trimmed) onSubmit(trimmed);
        }}
      >
        <h2 className="font-[Manrope] font-semibold text-lg text-gray-800">Как вас подписать?</h2>
        <p className="mt-1 text-sm text-gray-500">
          Имя или ник, по которому вас узнают друзья
        </p>
        <input
          autoFocus
          value={name}
          maxLength={DISPLAY_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          placeholder="Имя или ник"
          className="mt-4 w-full rounded-xl border border-gray-300 px-4 py-3 text-base outline-none focus:border-gray-500"
        />
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl border border-gray-300 text-sm text-gray-600 hover:bg-gray-100 transition-colors"
          >
            Отмена
          </button>
          <button
            type="submit"
            disabled={!trimmed}
            className="flex-1 py-3 rounded-xl bg-[#3b3b3b] text-sm text-white hover:bg-black transition-colors disabled:opacity-40"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
