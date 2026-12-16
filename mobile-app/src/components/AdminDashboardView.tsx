import { useEffect, useState } from 'react';
import { BarChart3, Award, RefreshCw, CheckCircle2, ShieldAlert, History, Info, ChevronDown, ChevronUp } from 'lucide-react';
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
  const [showPointGuide, setShowPointGuide] = useState(false);
  const [auditFilter, setAuditFilter] = useState<string>('ALL');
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

        <p className="text-[11px] text-slate-500 leading-relaxed">
          Perbandingan kondisi awal (<b>Baseline</b>), sasaran (<b>Target</b>), dan capaian <i>real-time</i> saat ini (<b>Aktual</b>).
        </p>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-600 text-[10px] uppercase tracking-wider border-b border-slate-200">
                <th className="py-2 px-2.5 font-bold">Indikator MOV</th>
                <th className="py-2 px-2 text-right font-bold">Baseline</th>
                <th className="py-2 px-2 text-right font-bold">Target</th>
                <th className="py-2 px-2.5 text-right font-bold text-emerald-700">Aktual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {Object.entries(KPI_META).map(([key, meta]) => {
                const item = kpi[key] || { baseline: null, actual: null, target_mov: null };
                const fmt = (v: any) => (typeof v === "number" ? v.toLocaleString("id-ID") : v ?? "-");
                return (
                  <tr key={key} className="hover:bg-slate-50">
                    <td className="py-2 px-2.5">
                      <div className="font-bold text-slate-800 leading-tight">{meta.label}</div>
                      <div className="text-[10px] text-slate-400">Satuan: {meta.unit}</div>
                    </td>
                    <td className="py-2 px-2 text-right text-slate-500 font-medium">{fmt(item.baseline)}</td>
                    <td className="py-2 px-2 text-right text-slate-700 font-semibold">{fmt(item.target_mov)}</td>
                    <td className="py-2 px-2.5 text-right">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold">
                        {fmt(item.actual)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <form onSubmit={handleClaim} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-600" /> Klaim Buku Besar Insentif Warga
          </h3>
          <span className="text-[11px] font-bold text-emerald-700">Total: {totalPoints.toLocaleString('id-ID')} pts</span>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowPointGuide(!showPointGuide)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 active:scale-[0.99] border border-amber-400 text-xs font-bold text-amber-950 shadow-xs transition cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Info className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Skema & Rumus Poin Insentif</span>
            </span>
            <span className="flex items-center gap-1 text-[10px] font-bold bg-amber-500 text-white px-2 py-0.5 rounded-full">
              <span>{showPointGuide ? "Tutup" : "Buka Panduan"}</span>
              {showPointGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </button>

          {showPointGuide && (
            <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-2 leading-relaxed">
              <div className="font-mono text-[10px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-800 font-semibold">
                Poin = Berat Bersih (kg) × Poin Dasar × Pengali Grade
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="font-bold text-slate-800 mb-0.5">Poin Dasar Material</div>
                  <div>• Logam/Kaca (LGK): <b>60</b> pts/kg</div>
                  <div>• Plastik (PLS): <b>50</b> pts/kg</div>
                  <div>• Kertas/Karton (KRT): <b>35</b> pts/kg</div>
                  <div>• Organik (ORG): <b>20</b> pts/kg</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="font-bold text-slate-800 mb-0.5">Pengali Mutu TPS3R</div>
                  <div>• <b>GRADE_A</b> (&le;15%): <b>1,0×</b></div>
                  <div>• <b>GRADE_B</b> (16–25%): <b>0,7×</b></div>
                  <div>• <b>GRADE_C</b> (&gt;25%): <b>0×</b> (Residu/Ditolak)</div>
                </div>
              </div>
              <div className="text-[10px] text-slate-500">
                Contoh: 18 kg KRT (GRADE_A) = 18 × 35 × 1,0 = <b>630 poin</b>. Syarat klaim: status <i>TERVERIFIKASI_TPS3R</i> atau <i>TERJUAL_PENGEPUL</i>.
              </div>
            </div>
          )}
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

      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-slate-600" /> Jejak Audit Lintas Aktor
          </h3>
          <span className="text-[10px] font-semibold text-slate-400">{audits.length} log terbaru</span>
        </div>

        <div className="flex flex-wrap gap-1">
          {[
            { id: "ALL", label: "Semua" },
            { id: "KADER_DESA", label: "Kader" },
            { id: "OPERATOR_TPS3R", label: "TPS3R" },
            { id: "PENGEPUL", label: "Pengepul" },
            { id: "ADMIN_DLH_KOPERASI", label: "Admin" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAuditFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                auditFilter === tab.id
                  ? "bg-slate-800 text-white border-slate-800"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
          {audits
            .filter((a) => auditFilter === "ALL" || a.actor_role === auditFilter)
            .map((a) => {
              const badgeStyle =
                a.actor_role === "KADER_DESA"
                  ? "bg-sky-100 text-sky-800 border-sky-200"
                  : a.actor_role === "OPERATOR_TPS3R"
                  ? "bg-indigo-100 text-indigo-800 border-indigo-200"
                  : a.actor_role === "PENGEPUL"
                  ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                  : a.actor_role === "ADMIN_DLH_KOPERASI"
                  ? "bg-amber-100 text-amber-800 border-amber-200"
                  : "bg-slate-200 text-slate-700 border-slate-300";
              const roleName =
                a.actor_role === "KADER_DESA"
                  ? "KADER DESA"
                  : a.actor_role === "OPERATOR_TPS3R"
                  ? "UNIT TPS3R"
                  : a.actor_role === "PENGEPUL"
                  ? "PENGEPUL"
                  : a.actor_role === "ADMIN_DLH_KOPERASI"
                  ? "ADMIN DLH"
                  : "SISTEM";
              const timeStr = a.created_at
                ? new Date(a.created_at).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "";
              return (
                <div key={a.log_id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded border ${badgeStyle}`}>
                      {roleName}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">{timeStr}</span>
                  </div>
                  <div className="font-semibold text-slate-800 leading-snug">
                    {a.summary || `${a.action_type} • ${a.target_entity_id}`}
                  </div>
                </div>
              );
            })}
          {audits.filter((a) => auditFilter === "ALL" || a.actor_role === auditFilter).length === 0 && (
            <div className="text-[11px] text-slate-400 text-center py-3">
              Belum ada aktivitas tercatat untuk kategori aktor ini.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
