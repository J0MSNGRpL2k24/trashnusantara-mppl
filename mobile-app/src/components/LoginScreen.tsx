import { useState } from 'react';
import { Recycle, ShieldCheck, Loader2 } from 'lucide-react';
import { apiFetch, type AuthSession } from '../lib/api';

export function LoginScreen({ onLogin }: { onLogin: (s: AuthSession) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setLoading(true);
    setError('');
    try {
      const session = await apiFetch<AuthSession>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      });
      onLogin(session);
    } catch (err: any) {
      setError(err.message || 'Gagal terhubung ke server API');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-5 space-y-5 my-auto">
      <div className="bg-emerald-700 text-white rounded-2xl p-5 shadow-md">
        <div className="flex items-center gap-3">
          <div className="bg-white/20 p-2.5 rounded-xl">
            <Recycle className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">TrashNusantara</h1>
            <p className="text-xs text-emerald-100">SirkularNusantara • Offline-First Field App</p>
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-emerald-600/60 flex items-center justify-between text-xs text-emerald-100">
          <span>30 Desa • 12 TPS3R • 80 Pengepul</span>
          <span className="inline-flex items-center gap-1 bg-emerald-800 px-2 py-0.5 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" /> JWT + AES-256
          </span>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4"
      >
        <div>
          <h2 className="text-base font-bold text-slate-800">Masuk Akun Lapangan</h2>
          <p className="text-xs text-slate-500">Gunakan kredensial Kader Desa, TPS3R, Pengepul, atau Admin DLH</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
          <input
            type="text"
            required
            placeholder="Masukkan username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-600"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
          <input
            type="password"
            required
            placeholder="Masukkan password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-600"
          />
        </div>

        {error && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm py-2.5 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Masuk ke Sistem
        </button>
      </form>
    </div>
  );
}
