import { useEffect, useState } from 'react';
import { Scale, Search, ShieldAlert, CheckCircle2, RefreshCw } from 'lucide-react';
import { apiFetch, type AuthSession } from '../lib/api';
import { generateUUID } from '../lib/offlineQueue';

export function OperatorTps3rView({ session }: { session: AuthSession }) {
  const [batches, setBatches] = useState<any[]>([]);
  const [batchCode, setBatchCode] = useState('');
  const [grossWeight, setGrossWeight] = useState('');
  const [contamPct, setContamPct] = useState('8');
  const [gradeCode, setGradeCode] = useState<'GRADE_A' | 'GRADE_B' | 'GRADE_C'>('GRADE_A');
  const [triDesa, setTriDesa] = useState('');
  const [triWeight, setTriWeight] = useState('');
  const [triMatches, setTriMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadBatches() {
    try {
      const res = await apiFetch('/api/v1/batches');
      setBatches(res.batches || []);
    } catch {}
  }

  useEffect(() => { loadBatches(); }, []);

  function handleContamChange(val: string) {
    setContamPct(val);
    const num = parseFloat(val);
    if (!isNaN(num)) {
      if (num > 25) setGradeCode('GRADE_C');
      else if (num > 10) setGradeCode('GRADE_B');
      else setGradeCode('GRADE_A');
    }
  }

  async function handleTriangulate(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({ status: 'TERDAFTAR_SUMBER' });
    if (triDesa.trim()) params.set('desa_code', triDesa.trim().toUpperCase());
    if (triWeight) params.set('approx_weight_kg', triWeight);
    const res = await apiFetch(`/api/v1/batches?${params.toString()}`);
    setTriMatches(res.batches || []);
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const res = await apiFetch('/api/v1/weighings/verify', {
        method: 'POST',
        body: JSON.stringify({
          batch_code: batchCode.trim(),
          tps3r_id: session.entity_ref_id || 'TPS-01',
          gross_weight_kg: parseFloat(grossWeight),
          contamination_pct: parseFloat(contamPct),
          grade_code: gradeCode,
          client_sync_uuid: generateUUID(),
        }),
      });
      const st = res?.data?.status || (gradeCode === 'GRADE_C' ? 'RESIDU_TPA' : 'TERVERIFIKASI_TPS3R');
      setMsg({ type: 'ok', text: `Batch ${batchCode} terverifikasi (${gradeCode} -> ${st}).` });
      await loadBatches();
    } catch (err: any) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  }
  const incoming = batches.filter((b) => b.status === 'TERDAFTAR_SUMBER');

  return (
    <div className="space-y-4">
      <form onSubmit={handleVerify} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-emerald-600" /> Verifikasi Timbang & Mutu TPS3R
          </h2>
          <button type="button" onClick={loadBatches} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {incoming.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {incoming.map((b) => (
              <button
                key={b.batch_code}
                type="button"
                onClick={() => { setBatchCode(b.batch_code); setGrossWeight(String(b.source_weight_kg)); }}
                className="text-[11px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 text-slate-700 font-medium cursor-pointer"
              >
                {b.batch_code} ({b.desa_code} - {b.source_weight_kg} kg)
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Kode QR Batch (Bisa Uji Scan Ganda)</label>
            <input required placeholder="BATCH-..." value={batchCode} onChange={(e) => setBatchCode(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Berat Kotor TPS3R (kg)</label>
            <input type="number" step="0.01" required value={grossWeight} onChange={(e) => setGrossWeight(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Kontaminasi (%)</label>
            <input type="number" step="0.1" min="0" max="100" required value={contamPct} onChange={(e) => handleContamChange(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Grade Mutu ({gradeCode === 'GRADE_C' ? 'Otomatis Residu TPA' : 'Layak Serap'})</label>
            <select value={gradeCode} onChange={(e) => setGradeCode(e.target.value as any)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
              <option value="GRADE_A">GRADE_A (Kontaminasi max 10% - Pengali 1.2x)</option>
              <option value="GRADE_B">GRADE_B (Kontaminasi 11-25% - Pengali 1.0x)</option>
              <option value="GRADE_C">GRADE_C (Kontaminasi &gt;25% - Dialihkan Residu TPA)</option>
            </select>
          </div>
        </div>

        {msg && (
          <div className={`text-xs p-2.5 rounded-xl flex items-start gap-2 ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
            {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <ShieldAlert className="w-4 h-4 shrink-0" />}
            <span>{msg.text}</span>
          </div>
        )}

        <button type="submit" disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 rounded-xl cursor-pointer">
          {loading ? 'Memverifikasi...' : 'Kunci Verifikasi Timbang'}
        </button>
      </form>

      <form onSubmit={handleTriangulate} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5">
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <Search className="w-3.5 h-3.5 text-amber-600" /> Triangulasi Karung Tanpa Label (+/- 15%)
        </h3>
        <div className="grid grid-cols-3 gap-2">
          <input placeholder="Kode Desa (DS-01)" value={triDesa} onChange={(e) => setTriDesa(e.target.value)} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="number" step="0.1" placeholder="Berat (kg)" value={triWeight} onChange={(e) => setTriWeight(e.target.value)} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <button type="submit" className="bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer">Cari Kandidat</button>
        </div>
        {triMatches.map((m) => (
          <button
            key={m.batch_code}
            type="button"
            onClick={() => { setBatchCode(m.batch_code); setGrossWeight(String(m.source_weight_kg)); }}
            className="w-full text-left p-2 rounded-lg bg-amber-50 border border-amber-200 text-xs flex justify-between cursor-pointer"
          >
            <span className="font-bold text-slate-800">{m.batch_code} ({m.head_of_family})</span>
            <span className="text-amber-800 font-semibold">{m.source_weight_kg} kg</span>
          </button>
        ))}
      </form>
    </div>
  );
}
