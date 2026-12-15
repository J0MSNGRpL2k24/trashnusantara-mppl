import { useState } from 'react';
import { Recycle, Smartphone, ShieldCheck, Loader2 } from 'lucide-react';
import { apiFetch, type AuthSession } from '../lib/api';

const DEMO_ACCOUNTS = [
  { username: 'kader_ds01', label: 'Kader Desa 01', desc: 'Penyetoran & QR Batch (DS-01)', badge: 'KADER' },
  { username: 'kader_ds06', label: 'Kader Desa 06 (Shared)', desc: 'Perangkat Bersama Balai Desa', badge: 'SHARED' },
  { username: 'op_tps01', label: 'Operator TPS3R-01', desc: 'Verifikasi Timbang & Mutu', badge: 'TPS3R' },
  { username: 'pengepul_01', label: 'Pengepul 01 (CV Maju)', desc: 'Serah-Terima & Harga Rahasia', badge: 'PENGEPUL' },
  { username: 'pengepul_02', label: 'Pengepul 02 (UD Berkah)', desc: 'Uji Privasi Harga Pesaing', badge: 'PENGEPUL' },
  { username: 'admin_dlh', label: 'Admin DLH & Koperasi', desc: 'Dasbor KPI MOV & Klaim Poin', badge: 'ADMIN' },
];

export function LoginScreen({ onLogin }: { onLogin: (s: AuthSession) => void }) {
  const [username, setUsername] = useState('kader_ds01');
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(u = username, p = password) {
    setLoading(true);
    setError('');
    try {
      const session = await apiFetch<AuthSession>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: u, password: p }),
      });
      onLogin(session);
    } catch (err: any) {
      setError(err.message || 'Gagal terhubung ke server API');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-5 space-y-5">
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
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3"
      >
        <h2 className="text-sm font-semibold text-slate-800">Masuk Akun Lapangan</h2>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-600"
          />
        </div>
        {error && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm py-2.5 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Masuk ke Sistem
        </button>
      </form>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 px-1">
          <Smartphone className="w-3.5 h-3.5" />
          <span>1-Tap Login Akun Simulasi Demo (Password: password123)</span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.username}
              type="button"
              disabled={loading}
              onClick={() => {
                setUsername(acc.username);
                handleSubmit(acc.username, 'password123');
              }}
              className="bg-white hover:bg-emerald-50/70 border border-slate-200 rounded-xl p-3 text-left flex items-center justify-between transition cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-slate-800">{acc.label}</div>
                <div className="text-[11px] text-slate-500">{acc.desc}</div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                {acc.badge}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
