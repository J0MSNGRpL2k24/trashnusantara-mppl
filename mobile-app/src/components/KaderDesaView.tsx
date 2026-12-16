import { useEffect, useState } from 'react';
import { QrCode, PlusCircle, RefreshCw, CheckCircle2, WifiOff, UserPlus } from 'lucide-react';
import { apiFetch, type AuthSession } from '../lib/api';
import { enqueueOfflineBatch, generateUUID } from '../lib/offlineQueue';

const CATEGORIES = [
  { id: 'PLS', label: 'Plastik Terpilah (PLS)' },
  { id: 'KRT', label: 'Kertas & Kardus (KRT)' },
  { id: 'LGK', label: 'Logam & Kaca (LGK)' },
  { id: 'ORG', label: 'Organik Kompos (ORG)' },
  { id: 'RSD', label: 'Residu (RSD)' },
];

export function KaderDesaView({ session, isOffline }: { session: AuthSession; isOffline: boolean }) {
  const [sources, setSources] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [sourceId, setSourceId] = useState('');
  const [categoryId, setCategoryId] = useState('PLS');
  const [weight, setWeight] = useState('');
  const [showNewKk, setShowNewKk] = useState(false);
  const [kkNumber, setKkNumber] = useState('');
  const [headOfFamily, setHeadOfFamily] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastQr, setLastQr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadData() {
    if (isOffline) return;
    try {
      const [sRes, bRes] = await Promise.all([apiFetch('/api/v1/sources'), apiFetch('/api/v1/batches')]);
      const list = sRes.sources || [];
      setSources(list);
      if (list.length > 0 && !sourceId) setSourceId(list[0].source_id);
      setBatches(bRes.batches || []);
    } catch {}
  }

  useEffect(() => { loadData(); }, [isOffline]);

  async function handleAddKk(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const desaCode = session.entity_ref_id || 'DS-01';
      const res = await apiFetch('/api/v1/sources', {
        method: 'POST',
        body: JSON.stringify({
          desa_code: desaCode,
          desa_name: `Desa ${desaCode}`,
          kk_number: kkNumber.trim(),
          head_of_family: headOfFamily.trim(),
        }),
      });
      setKkNumber(''); setHeadOfFamily(''); setShowNewKk(false);
      await loadData();
      if (res.data?.source_id) setSourceId(res.data.source_id);
      setMsg('Nomor KK baru berhasil didaftarkan.');
    } catch (err: any) {
      setMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateBatch(e: React.FormEvent) {
    e.preventDefault();
    if (!sourceId || !weight) return;
    setLoading(true);
    setMsg(null);
    const payload = { source_id: sourceId, category_id: categoryId, source_weight_kg: parseFloat(weight) };

    if (isOffline) {
      const queued = enqueueOfflineBatch(payload);
      setLastQr(`OFFLINE-QUEUE:${queued.client_sync_uuid.slice(0, 8).toUpperCase()}:${categoryId}:${payload.source_weight_kg}kg`);
      setMsg('Tersimpan di antrean luring lokal (UUID v4). Akan otomatis terkirim saat Online.');
      setWeight('');
      setLoading(false);
      return;
    }

    try {
      const res = await apiFetch('/api/v1/batches', {
        method: 'POST',
        body: JSON.stringify({ ...payload, client_sync_uuid: generateUUID() }),
      });
      setLastQr(res.data?.qr_payload || res.data?.batch_code);
      setMsg(`Batch ${res.data?.batch_code} berhasil dicatat!`);
      setWeight('');
      await loadData();
    } catch (err: any) {
      if (err instanceof TypeError || /fetch|network|offline/i.test(err.message || "")) {
        const queued = enqueueOfflineBatch(payload);
        setLastQr(`OFFLINE-QUEUE:${queued.client_sync_uuid.slice(0, 8).toUpperCase()}:${categoryId}:${payload.source_weight_kg}kg`);
        setMsg("Koneksi terputus: otomatis tersimpan di antrean luring lokal (UUID v4).");
        setWeight("");
      } else {
        if (err instanceof TypeError || /fetch|network|offline/i.test(err.message || "")) {
        const queued = enqueueOfflineBatch(payload);
        setLastQr(`OFFLINE-QUEUE:${queued.client_sync_uuid.slice(0, 8).toUpperCase()}:${categoryId}:${payload.source_weight_kg}kg`);
        setMsg("Koneksi terputus: otomatis tersimpan di antrean luring lokal (UUID v4).");
        setWeight("");
      } else {
        setMsg(err.message);
      }
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <PlusCircle className="w-4 h-4 text-emerald-600" /> Catat Setoran & QR Batch
          </h2>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setShowNewKk(!showNewKk)} className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-700 hover:bg-emerald-100 flex items-center gap-1.5 shadow-xs transition cursor-pointer">
              <UserPlus className="w-4 h-4" /> + Daftar KK Baru </button>
            <button type="button" onClick={loadData} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {showNewKk && (
          <form onSubmit={handleAddKk} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-xs font-bold text-slate-700">Daftar KK Warga (Tanpa Wajib HP)</div>
            <input required placeholder="No. KK (min 6 digit)" value={kkNumber} onChange={(e) => setKkNumber(e.target.value)} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
            <input required placeholder="Nama Kepala Keluarga" value={headOfFamily} onChange={(e) => setHeadOfFamily(e.target.value)} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" />
            <button type="submit" disabled={loading} className="w-full bg-slate-800 text-white text-xs font-semibold py-1.5 rounded-lg cursor-pointer">Simpan KK</button>
          </form>
        )}

        <form onSubmit={handleCreateBatch} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Kartu Keluarga (KK) Penyetor</label>
            <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
              {sources.map((s) => (
                <option key={s.source_id} value={s.source_id}>
                  {s.kk_number} — {s.head_of_family} ({s.desa_code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Kategori Material</label>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Berat Awal (kg)</label>
              <input type="number" step="0.1" required placeholder="Contoh: 12.5" value={weight} onChange={(e) => setWeight(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
            </div>
          </div>

          <button type="submit" disabled={loading} className={`w-full text-white text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer ${isOffline ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
            {isOffline ? <WifiOff className="w-4 h-4" /> : <QrCode className="w-4 h-4" />}
            {isOffline ? 'Simpan ke Antrean Offline' : 'Catat & Cetak Label QR Batch'}
          </button>
        </form>

        {msg && (
          <div className="text-xs p-2.5 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>{msg}</span>
          </div>
        )}

        {lastQr && (
          <div className="p-3 rounded-xl border-2 border-dashed border-emerald-500 bg-emerald-50/50 text-center space-y-1">
            <div className="text-[10px] font-bold uppercase text-emerald-700">Label QR Karung Siap Tempel</div>
            <div className="font-mono text-xs font-bold text-slate-900 break-all">{lastQr}</div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2">
        <h3 className="text-xs font-bold text-slate-800">Riwayat Batch Desa ({batches.length})</h3>
        <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
        {batches.map((b) => (
          <div key={b.batch_code} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs flex items-center justify-between">
            <div>
              <div className="font-bold text-slate-800">{b.batch_code}</div>
              <div className="text-[11px] text-slate-500">{b.head_of_family} • {b.category_id} • {b.source_weight_kg} kg</div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">{b.status}</span>
          </div>
        ))}
        </div>
      </div>
    </div>
  );
}
