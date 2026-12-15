import { useEffect, useState } from 'react';
import { Wifi, WifiOff, RefreshCw, LogOut, CheckCircle2 } from 'lucide-react';
import { getSession, saveSession, type AuthSession } from './lib/api';
import { flushOfflineQueue, getOfflineQueue } from './lib/offlineQueue';
import { LoginScreen } from './components/LoginScreen';
import { KaderDesaView } from './components/KaderDesaView';
import { OperatorTps3rView } from './components/OperatorTps3rView';
import { PengepulView } from './components/PengepulView';
import { AdminDashboardView } from './components/AdminDashboardView';

export function App() {
  const [session, setSession] = useState<AuthSession | null>(() => getSession());
  const [isOffline, setIsOffline] = useState(() => typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [queueCount, setQueueCount] = useState(() => getOfflineQueue().length);
  const [syncMsg, setSyncMsg] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setQueueCount(getOfflineQueue().length), 1000);
    const goOffline = () => setIsOffline(true);
    const goOnline = async () => {
      setIsOffline(false);
      if (getOfflineQueue().length > 0) {
        try {
          const res = await flushOfflineQueue();
          setQueueCount(getOfflineQueue().length);
          setSyncMsg(`Koneksi pulih — sinkronisasi otomatis: ${res.synced} baru, ${res.deduplicated} deduplikasi.`);
          setTimeout(() => setSyncMsg(''), 4000);
        } catch {}
      }
    };
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      clearInterval(timer);
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  async function handleToggleNetwork() {
    const nextOffline = !isOffline;
    setIsOffline(nextOffline);
    if (!nextOffline && getOfflineQueue().length > 0) {
      try {
        const res = await flushOfflineQueue();
        setQueueCount(getOfflineQueue().length);
        setSyncMsg(`Sinkronisasi otomatis: ${res.synced} baru, ${res.deduplicated} deduplikasi.`);
        setTimeout(() => setSyncMsg(''), 4000);
      } catch (e: any) {
        setSyncMsg(`Gagal sinkron: ${e.message}`);
      }
    }
  }

  return (
    <div className="min-h-screen flex justify-center bg-slate-200">
      <div className="w-full max-w-md bg-slate-50 min-h-screen shadow-xl flex flex-col">
        <div
          className={`px-4 py-2 text-xs font-medium flex items-center justify-between transition ${
            isOffline ? 'bg-amber-600 text-white' : 'bg-slate-900 text-slate-100'
          }`}
        >
          <div className="flex items-center gap-2">
            {isOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5 text-emerald-400" />}
            <span>{isOffline ? 'MODE LURING (OFFLINE)' : 'TERHUBUNG SERVER'}</span>
            {queueCount > 0 && (
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-[11px] font-bold">
                Antrean: {queueCount}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleToggleNetwork}
            className="bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            {isOffline ? 'Online-kan' : 'Simulasi Offline'}
          </button>
        </div>

        {syncMsg && (
          <div className="bg-emerald-100 text-emerald-900 px-4 py-2 text-xs flex items-center gap-2 border-b border-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>{syncMsg}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {!session ? (
            <LoginScreen
              onLogin={(s) => {
                saveSession(s);
                setSession(s);
              }}
            />
          ) : (
            <div className="p-4 space-y-4">
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    {session.role} {session.entity_ref_id ? `- ${session.entity_ref_id}` : ''}
                  </div>
                  <div className="text-sm font-bold text-slate-900">{session.full_name}</div>
                  <div className="text-xs text-slate-500">@{session.username}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    saveSession(null);
                    setSession(null);
                  }}
                  className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
                  title="Keluar"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>

              {session.role === 'KADER_DESA' && <KaderDesaView session={session} isOffline={isOffline} />}
              {session.role === 'OPERATOR_TPS3R' && <OperatorTps3rView session={session} />}
              {session.role === 'PENGEPUL' && <PengepulView session={session} />}
              {session.role === 'ADMIN_DLH_KOPERASI' && <AdminDashboardView />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
