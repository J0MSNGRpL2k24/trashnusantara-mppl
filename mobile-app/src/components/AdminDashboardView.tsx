import { useEffect, useState } from 'react';
import { BarChart3, Award, RefreshCw, CheckCircle2, ShieldAlert, History } from 'lucide-react';
import { apiFetch } from '../lib/api';

const KPI_META: Record<string, { label: string; unit: string }> = {
  tpa_waste_ton_month: { label: 'Residu ke TPA (MOV-01)', unit: 'ton/bln' },
  net_cost_idr_per_ton: { label: 'Biaya Bersih (MOV-02)', unit: 'Rp/ton' },
  mass_balance_accuracy_pct: { label: 'Akurasi Neraca Massa (MOV-03)', unit: '%' },
  contamination_pct: { label: 'Tingkat Kontaminasi (MOV-04)', unit: '%' },
  active_households_pct: { label: 'Partisipasi KK Aktif (MOV-05)', unit: '%' },
};

export function AdminDashboardView() {
  const [kpi, setKpi] = useState<Record<string, any>>({});
  const [audits, setAudits] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [ledgers, setLedgers] = useState<any[]>([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [claimCode, setClaimCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadAll() {
    try {
      const [dRes, bRes, iRes] = await Promise.all([
        apiFetch('/api/v1/dashboard/residue'),
        apiFetch('/api/v1/batches'),
        apiFetch('/api/v1/incentives'),
      ]);
      setKpi(dRes.kpi_comparison || {});
      setAudits(dRes.recent_audit_logs || []);
      const eligible = (bRes.batches || []).filter(
        (b: any) => (b.status === 'TERVERIFIKASI_TPS3R' || b.status === 'TERJUAL_PENGEPUL' || b.status === 'RESIDU_TPA')
      );
      setBatches(eligible);
      setLedgers(iRes.ledgers || []);
      setTotalPoints(iRes.total_points || 0);
    } catch (e: any) {
      setMsg({ type: 'err', text: e.message });
    }
  }

  useEffect(() => { loadAll(); }, []);

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!claimCode.trim()) return;
    setLoading(true);
    setMsg(null);
    try {
      const res = await apiFetch('/api/v1/incentives/claim', {
        method: 'POST',
        body: JSON.stringify({ batch_code: claimCode.trim() }),
      });
      setMsg({ type: 'ok', text: `Klaim poin batch ${claimCode} berhasil dicairkan (${res?.data?.points_awarded ?? ''} poin).` });
      setClaimCode('');
      await loadAll();
    } catch (err: any) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-emerald-600" /> Dasbor KPI MOV (Baseline vs Aktual)
          </h2>
          <button type="button" onClick={loadAll} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {Object.entries(KPI_META).map(([key, meta]) => {
            const item = kpi[key] || { baseline: '-', actual: '-', target_mov: '-' };
            return (
              <div key={key} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800">{meta.label}</div>
                  <div className="text-[11px] text-slate-500">
                    Baseline: {item.baseline} | Target: <b>{item.target_mov}</b> {meta.unit}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-extrabold text-emerald-700">{item.actual}</span>
                  <div className="text-[10px] text-slate-400">{meta.unit}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleClaim} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-600" /> Klaim Buku Besar Insentif Warga
          </h3>
          <span className="text-[11px] font-bold text-emerald-700">Total: {totalPoints.toLocaleString('id-ID')} pts</span>
        </div>

        {batches.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {batches.map((b) => (
              <button
                key={b.batch_code}
                type="button"
                onClick={() => setClaimCode(b.batch_code)}
                className="text-[11px] px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-amber-50 font-medium cursor-pointer"
              >
                {b.batch_code} ({b.grade_code})
              </button>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <input required placeholder="Kode Batch Siap Klaim" value={claimCode} onChange={(e) => setClaimCode(e.target.value)} className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl" />
          <button type="submit" disabled={loading} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 rounded-xl cursor-pointer">
            Klaim
          </button>
        </div>

        {msg && (
          <div className={`text-xs p-2.5 rounded-xl flex items-start gap-2 ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
            {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <ShieldAlert className="w-4 h-4 shrink-0" />}
            <span>{msg.text}</span>
          </div>
        )}

        <div className="text-[11px] text-slate-500">Riwayat Klaim Disetujui: {ledgers.length} transaksi</div>
      </form>

      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2">
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <History className="w-3.5 h-3.5 text-slate-600" /> Jejak Audit Sistem (10 Terbaru)
        </h3>
        {audits.map((a) => (
          <div key={a.log_id} className="text-[11px] p-2 rounded-lg bg-slate-50 border border-slate-200 flex justify-between">
            <span className="font-semibold text-slate-700">{a.action_type}</span>
            <span className="font-mono text-slate-500">{a.target_entity_id?.slice(0, 12)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
