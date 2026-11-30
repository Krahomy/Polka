import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';

export function NewPasswordForm({ submitLabel, onDone }: { submitLabel: string; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== repeat) {
      setError('Пароли не совпадают');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setError(error.message);
    } else {
      setPassword('');
      setRepeat('');
      onDone();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <input
        type="password"
        placeholder="Новый пароль"
        autoComplete="new-password"
        value={password}
        onChange={e => setPassword(e.target.value)}
        required
        minLength={6}
        className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-black transition-colors"
      />
      <input
        type="password"
        placeholder="Повтори пароль"
        autoComplete="new-password"
        value={repeat}
        onChange={e => setRepeat(e.target.value)}
        required
        minLength={6}
        className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-black transition-colors"
      />

      {error && <p className="text-red-500 text-sm text-center">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-xl bg-black text-white py-3 text-sm font-medium disabled:opacity-50 transition-opacity"
      >
        {loading ? 'Загрузка...' : submitLabel}
      </button>
    </form>
  );
}
