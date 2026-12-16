import { useEffect, useState } from 'react';
import { Lock, Unlock, Handshake, RefreshCw, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { apiFetch, type AuthSession } from '../lib/api';
import { generateUUID } from '../lib/offlineQueue';

export function PengepulView({ session }: { session: AuthSession }) {
  const [batches, setBatches] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [refPrices, setRefPrices] = useState<any[]>([]);
  const [batchCode, setBatchCode] = useState('');
  const [soldWeight, setSoldWeight] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadData() {
    try {
      const [bRes, tRes, rRes] = await Promise.all([
        apiFetch('/api/v1/batches'),
        apiFetch('/api/v1/transactions'),
        apiFetch('/api/v1/transactions/reference-prices'),
      ]);
      setBatches((bRes.batches || []).filter((b: any) => b.status === 'TERVERIFIKASI_TPS3R'));
      setTransactions((tRes.transactions || []).filter((t: any) => t.collector_id === session.entity_ref_id));
      setRefPrices(rRes.categories || []);
    } catch (e: any) {
      setMsg({ type: 'err', text: e.message });
    }
  }

  useEffect(() => { loadData(); }, []);

  function selectBatch(b: any) {
    setBatchCode(b.batch_code);
    setSoldWeight(String(b.verified_net_weight_kg || b.source_weight_kg || ''));
    const ref = refPrices.find((c) => c.category_id === b.category_id);
    if (ref) setUnitPrice(String(ref.min_ref_price_idr_per_kg));
  }

  async function handleCollect(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      await apiFetch('/api/v1/transactions/collect', {
        method: 'POST',
        body: JSON.stringify({
          batch_code: batchCode.trim(),
          collector_id: session.entity_ref_id,
          sold_weight_kg: parseFloat(soldWeight),
          unit_price_idr: parseFloat(unitPrice),
          client_sync_uuid: generateUUID(),
        }),
      });
      setMsg({ type: 'ok', text: `Transaksi ${batchCode} terenkripsi AES-256 khusus untuk ${session.entity_ref_id}.` });
      setBatchCode(''); setSoldWeight(''); setUnitPrice('');
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleCollect} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Handshake className="w-4 h-4 text-emerald-600" /> Serah-Terima Material TPS3R
          </h2>
          <button type="button" onClick={loadData} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {batches.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {batches.map((b) => (
              <button
                key={b.batch_code}
                type="button"
                onClick={() => selectBatch(b)}
                className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium cursor-pointer ${
                  batchCode === b.batch_code ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {b.batch_code} ({b.category_id} • {b.verified_net_weight_kg} kg)
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Kode Batch Terverifikasi</label>
            <input required placeholder="BATCH-..." value={batchCode} onChange={(e) => setBatchCode(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Berat Beli (kg)</label>
            <input type="number" step="0.01" required value={soldWeight} onChange={(e) => setSoldWeight(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Harga Beli (Rp/kg)</label>
            <input type="number" required value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
          </div>
        </div>

        {msg && (
          <div className={`text-xs p-2.5 rounded-xl flex items-start gap-2 ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
            {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <ShieldAlert className="w-4 h-4 shrink-0" />}
            <span>{msg.text}</span>
          </div>
        )}

        <button type="submit" disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 rounded-xl cursor-pointer">
          {loading ? 'Menyimpan...' : 'Simpan & Enkripsi Transaksi (AES-256)'}
        </button>
      </form>

      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2">
        <h3 className="text-xs font-bold text-slate-800">Riwayat Transaksi Saya ({session.entity_ref_id})</h3>
        {transactions.map((t) => (
          <div key={t.transaction_id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1">
            <div className="flex justify-between font-bold text-slate-800">
              <span>{t.batch_code} ({t.category_id} • {t.sold_weight_kg} kg)</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200">{t.collector_id}</span>
            </div>
            {t.privacy_state === 'DECRYPTED_OWNER' ? (
              <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <Unlock className="w-3.5 h-3.5" />
                <span>Rp{Number(t.unit_price_idr).toLocaleString('id-ID')}/kg • Total Rp{Number(t.total_amount_idr).toLocaleString('id-ID')}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-amber-700 font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>TERENKRIPSI AES-256 (Harga Pengepul Lain Dirahasiakan)</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
