export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const STANDALONE_MODE = import.meta.env.VITE_STANDALONE !== 'false';
const DB_KEY = 'tn_standalone_db_v1';

export interface AuthSession {
  access_token: string;
  user_id: string;
  username: string;
  full_name: string;
  role: 'KADER_DESA' | 'OPERATOR_TPS3R' | 'PENGEPUL' | 'ADMIN_DLH_KOPERASI';
  entity_ref_id: string | null;
}

export function getSession(): AuthSession | null {
  const raw = localStorage.getItem('tn_session');
  return raw ? JSON.parse(raw) : null;
}

export function saveSession(session: AuthSession | null) {
  if (session) localStorage.setItem('tn_session', JSON.stringify(session));
  else localStorage.removeItem('tn_session');
}

function createInitialDb() {
  const now = Date.now();
  const iso = (offsetMs = 0) => new Date(now + offsetMs).toISOString();

  const users = [
    { user_id: 'USR-KADER-01', username: 'kader_ds01', full_name: 'Ibu Siti (Kader DS-01)', role: 'KADER_DESA', entity_ref_id: 'DS-01' },
    { user_id: 'USR-KADER-06', username: 'kader_ds06', full_name: 'Petugas Balai Desa DS-06 (Shared)', role: 'KADER_DESA', entity_ref_id: 'DS-06' },
    { user_id: 'USR-TPS-01', username: 'op_tps01', full_name: 'Joko Susanto (Operator TPS-01)', role: 'OPERATOR_TPS3R', entity_ref_id: 'TPS-01' },
    { user_id: 'USR-COL-01', username: 'pengepul_01', full_name: 'CV Plastik Jaya (COL-01)', role: 'PENGEPUL', entity_ref_id: 'COL-01' },
    { user_id: 'USR-COL-02', username: 'pengepul_02', full_name: 'UD Sumber Logam & Kertas (COL-02)', role: 'PENGEPUL', entity_ref_id: 'COL-02' },
    { user_id: 'USR-DLH-01', username: 'admin_dlh', full_name: 'Admin DLH & Koperasi Kabupaten', role: 'ADMIN_DLH_KOPERASI', entity_ref_id: null },
  ];

  const desaList = [
    ['DS-01', 'Desa Sukamaju'],
    ['DS-02', 'Desa Harapan Baru'],
    ['DS-03', 'Desa Sumber Rejo'],
    ['DS-04', 'Desa Karang Tengah'],
    ['DS-05', 'Desa Mulyorejo'],
    ['DS-06', 'Desa Pelosok Mandiri'],
  ];

  const sources: any[] = [];
  let idx = 1;
  for (const [dCode, dName] of desaList) {
    for (let kkI = 1; kkI <= 3; kkI++) {
      sources.push({
        source_id: `SRC-${dCode}-00${kkI}`,
        desa_code: dCode,
        desa_name: dName,
        kk_number: `351508010190${String(idx).padStart(4, '0')}`,
        head_of_family: `Warga ${dName} #${kkI}`,
        status_aktif: idx <= 10,
      });
      idx++;
    }
  }

  const categories = [
    { category_id: 'ORG', category_name: 'Organik', min_ref_price_idr_per_kg: 500, base_incentive_points_per_kg: 20 },
    { category_id: 'PLS', category_name: 'Plastik', min_ref_price_idr_per_kg: 3000, base_incentive_points_per_kg: 50 },
    { category_id: 'KRT', category_name: 'Kertas/Karton', min_ref_price_idr_per_kg: 2000, base_incentive_points_per_kg: 35 },
    { category_id: 'LGK', category_name: 'Logam/Kaca', min_ref_price_idr_per_kg: 4500, base_incentive_points_per_kg: 60 },
    { category_id: 'RSD', category_name: 'Residu', min_ref_price_idr_per_kg: 0, base_incentive_points_per_kg: 0 },
  ];

  const grades: Record<string, { incentive_multiplier: number }> = {
    GRADE_A: { incentive_multiplier: 1.0 },
    GRADE_B: { incentive_multiplier: 0.7 },
    GRADE_C: { incentive_multiplier: 0.0 },
  };

  const batches: any[] = [];
  const weighings: any[] = [];
  const transactions: any[] = [];
  const ledgers: any[] = [];

  for (let i = 1; i <= 5; i++) {
    batches.push({
      batch_id: `BAT-ID-00${i}`,
      batch_code: `BATCH-DS01-000${i}`,
      source_id: 'SRC-DS-01-001',
      category_id: 'PLS',
      schedule_id: 'SCH-001',
      vehicle_plate: 'W-8821-UP',
      source_weight_kg: 10 + i,
      verified_net_weight_kg: null,
      grade_code: null,
      status: 'TERDAFTAR_SUMBER',
      client_sync_uuid: `seed-batch-${i}`,
      created_by: 'USR-KADER-01',
      created_at: iso(-4 * 3600 * 1000),
    });
  }

  for (let i = 6; i <= 10; i++) {
    const bId = `BAT-ID-${String(i).padStart(3, '0')}`;
    batches.push({
      batch_id: bId,
      batch_code: `BATCH-DS01-00${String(i).padStart(2, '0')}`,
      source_id: 'SRC-DS-01-002',
      category_id: 'KRT',
      schedule_id: 'SCH-001',
      vehicle_plate: 'W-8821-UP',
      source_weight_kg: 20,
      verified_net_weight_kg: 18,
      grade_code: 'GRADE_A',
      status: 'TERVERIFIKASI_TPS3R',
      client_sync_uuid: `seed-batch-${i}`,
      created_by: 'USR-KADER-01',
      created_at: iso(-6 * 3600 * 1000),
    });
    weighings.push({
      weighing_id: `WGH-${String(i).padStart(3, '0')}`,
      batch_id: bId,
      tps3r_id: 'TPS-01',
      gross_weight_kg: 20,
      contamination_pct: 10,
      net_weight_kg: 18,
      operator_id: 'USR-TPS-01',
      verified_at: iso(-3 * 3600 * 1000),
    });
  }

  for (let i = 11; i <= 16; i++) {
    const bId = `BAT-ID-${String(i).padStart(3, '0')}`;
    const bCode = `BATCH-DS01-00${String(i).padStart(2, '0')}`;
    const isCol1 = i <= 13;
    const colId = isCol1 ? 'COL-01' : 'COL-02';
    const price = isCol1 ? 3200 : 3450;
    const netW = isCol1 ? 45 : 60;
    const isClaimed = i === 11 || i === 14;

    batches.push({
      batch_id: bId,
      batch_code: bCode,
      source_id: 'SRC-DS-01-001',
      category_id: 'PLS',
      schedule_id: 'SCH-001',
      vehicle_plate: 'W-8821-UP',
      source_weight_kg: netW + 2,
      verified_net_weight_kg: netW,
      grade_code: 'GRADE_A',
      status: isClaimed ? 'CLAIMED' : 'TERJUAL_PENGEPUL',
      client_sync_uuid: `seed-batch-${i}`,
      created_by: 'USR-KADER-01',
      created_at: iso(-24 * 3600 * 1000),
    });
    weighings.push({
      weighing_id: `WGH-${String(i).padStart(3, '0')}`,
      batch_id: bId,
      tps3r_id: 'TPS-01',
      gross_weight_kg: netW + 2,
      contamination_pct: 4,
      net_weight_kg: netW,
      operator_id: 'USR-TPS-01',
      verified_at: iso(-20 * 3600 * 1000),
    });
    transactions.push({
      transaction_id: `TRX-10${i - 10}`,
      batch_id: bId,
      batch_code: bCode,
      collector_id: colId,
      category_id: 'PLS',
      sold_weight_kg: netW,
      unit_price_idr: price,
      total_amount_idr: price * netW,
      transacted_at: iso(-18 * 3600 * 1000),
    });
    if (isClaimed) {
      ledgers.push({
        ledger_id: `LDG-${String(i).padStart(3, '0')}`,
        batch_id: bId,
        source_id: 'SRC-DS-01-001',
        points_awarded: netW * 50,
        claim_status: 'CLAIMED',
        approved_by: 'USR-DLH-01',
        claimed_at: iso(-12 * 3600 * 1000),
      });
    }
  }

  const audits = [
    {
      log_id: 'LOG-INIT-001',
      actor_user_id: 'USR-DLH-01',
      action_type: 'SYSTEM_SEEDED',
      target_entity_id: 'SYSTEM',
      details_json: JSON.stringify({ message: 'Initial 14-table seed completed' }),
      created_at: iso(0),
    },
  ];

  return { users, sources, categories, grades, batches, weighings, transactions, ledgers, audits };
}

function loadDb() {
  const raw = localStorage.getItem(DB_KEY);
  if (raw) return JSON.parse(raw);
  const fresh = createInitialDb();
  localStorage.setItem(DB_KEY, JSON.stringify(fresh));
  return fresh;
}

function saveDb(db: any) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

export function resetStandaloneDb() {
  const fresh = createInitialDb();
  saveDb(fresh);
  return fresh;
}

function serializeBatch(db: any, b: any) {
  const src = db.sources.find((s: any) => s.source_id === b.source_id);
  const cat = db.categories.find((c: any) => c.category_id === b.category_id);
  const wgh = db.weighings.find((w: any) => w.batch_id === b.batch_id);
  const trx = db.transactions.find((t: any) => t.batch_id === b.batch_id);
  const ldg = db.ledgers.find((l: any) => l.batch_id === b.batch_id);
  return {
    ...b,
    desa_code: src?.desa_code || null,
    kk_number: src?.kk_number || null,
    head_of_family: src?.head_of_family || null,
    category_name: cat?.category_name || null,
    timeline: {
      registered_at: b.created_at || null,
      verified_at: wgh?.verified_at || null,
      sold_at: trx?.transacted_at || null,
      claimed_at: ldg?.claimed_at || null,
    },
  };
}

function formatAudit(db: any, a: any) {
  const actor = db.users.find((u: any) => u.user_id === a.actor_user_id);
  const batch = db.batches.find((b: any) => b.batch_id === a.target_entity_id);
  let d: any = {};
  try {
    d = a.details_json ? JSON.parse(a.details_json) : {};
  } catch {}

  const role = actor?.role || 'SYSTEM';
  const username = actor?.username || a.actor_user_id;
  const entityRef = actor?.entity_ref_id || null;
  const bCode = d.batch_code || batch?.batch_code || String(a.target_entity_id).slice(0, 12);
  const catId = d.category_id || batch?.category_id || '';
  const fmtRp = (n: number) => Math.round(n).toLocaleString('id-ID');

  let summary = `Sistem (${username}) • ${a.action_type} • ${bCode}`;
  if (a.action_type === 'REGISTER_BATCH') {
    const kkPart = d.kk_number ? ` • KK ${d.kk_number}` : '';
    summary = `Kader Desa (${entityRef || username}) • ${bCode} (${catId} • ${d.source_weight_kg} kg${kkPart})`;
  } else if (a.action_type === 'VERIFY_BATCH') {
    const cPart = d.contamination_pct !== undefined ? ` • Kontam ${d.contamination_pct}%` : '';
    summary = `Unit TPS3R (${entityRef || username}) • ${bCode} (${catId}) • Bersih ${d.net_weight_kg} kg${cPart} • Klasifikasi ${d.grade} (${d.new_status})`;
  } else if (a.action_type === 'COLLECT_TRANSACTION') {
    const col = d.collector_id || entityRef || username;
    const pPart = d.unit_price_idr != null ? ` @ Rp${fmtRp(d.unit_price_idr)}/kg (Total Rp${fmtRp(d.total_amount_idr)})` : '';
    summary = `Pengepul ${col} • ${bCode} (${catId} • ${d.sold_weight_kg} kg)${pPart}`;
  } else if (a.action_type === 'CLAIM_INCENTIVE') {
    summary = `Admin DLH (${username}) • Klaim ${bCode} • Cair ${d.points_awarded} poin`;
  } else if (a.action_type === 'CONFLICT_DETECTED') {
    summary = `Proteksi Sistem (${username}) • Tolak proses ganda ${bCode} (${d.attempted_status || ''})`;
  }

  return {
    log_id: a.log_id,
    action_type: a.action_type,
    actor_role: role,
    actor_username: username,
    actor_entity_ref: entityRef,
    batch_code: bCode,
    target_entity_id: a.target_entity_id,
    summary,
    details_json: a.details_json,
    created_at: a.created_at,
  };
}

function createBatchRecord(db: any, user: AuthSession, payload: any) {
  const dup = db.batches.find((b: any) => b.client_sync_uuid === payload.client_sync_uuid);
  if (dup) return { batch: dup, deduplicated: true };

  const src = db.sources.find((s: any) => s.source_id === payload.source_id);
  if (!src) throw new Error('Sumber KK tidak ditemukan');
  if (user.entity_ref_id && src.desa_code !== user.entity_ref_id) {
    throw new Error('Sumber KK bukan milik wilayah desa Anda');
  }

  const randHex = Math.random().toString(16).slice(2, 8).toUpperCase();
  const batchCode = `BATCH-${src.desa_code.replace('-', '')}-${randHex}`;
  const nowIso = new Date().toISOString();
  const newBatch = {
    batch_id: `BAT-${Date.now()}-${randHex}`,
    batch_code: batchCode,
    source_id: src.source_id,
    category_id: payload.category_id,
    schedule_id: src.desa_code === 'DS-01' ? 'SCH-001' : 'SCH-004',
    vehicle_plate: src.desa_code === 'DS-01' ? 'W-8821-UP' : 'W-8824-UP',
    source_weight_kg: Number(payload.source_weight_kg),
    verified_net_weight_kg: null,
    grade_code: null,
    status: 'TERDAFTAR_SUMBER',
    client_sync_uuid: payload.client_sync_uuid || `uuid-${Date.now()}-${randHex}`,
    created_by: user.user_id,
    created_at: nowIso,
  };

  db.batches.unshift(newBatch);
  db.audits.unshift({
    log_id: `LOG-${Date.now()}-${randHex}`,
    actor_user_id: user.user_id,
    action_type: 'REGISTER_BATCH',
    target_entity_id: newBatch.batch_id,
    details_json: JSON.stringify({
      batch_code: newBatch.batch_code,
      category_id: newBatch.category_id,
      source_weight_kg: newBatch.source_weight_kg,
      desa_code: src.desa_code,
      kk_number: src.kk_number,
    }),
    created_at: nowIso,
  });
  return { batch: newBatch, deduplicated: false };
}

async function handleStandaloneRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const db = loadDb();
  const user = getSession();
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const url = new URL(path, 'http://local.app');
  const pathname = url.pathname;

  if (pathname === '/api/v1/auth/login' && method === 'POST') {
    const found = db.users.find((u: any) => u.username === body.username);
    if (!found || body.password !== 'password123') {
      throw new Error('Username atau password salah (gunakan password123)');
    }
    return {
      access_token: `standalone-jwt-${found.user_id}`,
      user_id: found.user_id,
      username: found.username,
      full_name: found.full_name,
      role: found.role,
      entity_ref_id: found.entity_ref_id,
    } as T;
  }

  if (!user) throw new Error('Sesi tidak ditemukan, silakan login ulang.');

  if (pathname === '/api/v1/sources' && method === 'GET') {
    let list = [...db.sources];
    const desaFilter = url.searchParams.get('desa_code');
    if (user.role === 'KADER_DESA' && user.entity_ref_id) {
      list = list.filter((s: any) => s.desa_code === user.entity_ref_id);
    } else if (desaFilter) {
      list = list.filter((s: any) => s.desa_code === desaFilter);
    }
    return { status: 'success', total: list.length, sources: list } as T;
  }

  if (pathname === '/api/v1/sources' && method === 'POST') {
    if (db.sources.some((s: any) => s.kk_number === body.kk_number)) {
      throw new Error(`Nomor KK ${body.kk_number} sudah terdaftar.`);
    }
    const newSrc = {
      source_id: `SRC-${body.desa_code}-${Math.random().toString(16).slice(2, 8).toUpperCase()}`,
      desa_code: body.desa_code,
      desa_name: body.desa_name,
      kk_number: body.kk_number,
      head_of_family: body.head_of_family,
      status_aktif: true,
    };
    db.sources.push(newSrc);
    saveDb(db);
    return { status: 'success', data: { source_id: newSrc.source_id, kk_number: newSrc.kk_number } } as T;
  }

  if (pathname === '/api/v1/batches' && method === 'GET') {
    let list = db.batches.map((b: any) => serializeBatch(db, b));
    const desaFilter = url.searchParams.get('desa_code');
    const statusFilter = url.searchParams.get('status');
    const catFilter = url.searchParams.get('category_id');
    const approxW = url.searchParams.get('approx_weight_kg');

    if (user.role === 'KADER_DESA' && user.entity_ref_id) {
      list = list.filter((b: any) => b.desa_code === user.entity_ref_id);
    } else if (desaFilter) {
      list = list.filter((b: any) => b.desa_code === desaFilter);
    }
    if (statusFilter) list = list.filter((b: any) => b.status === statusFilter);
    if (catFilter) list = list.filter((b: any) => b.category_id === catFilter);
    if (approxW) {
      const w = Number(approxW);
      list = list.filter((b: any) => b.source_weight_kg >= w * 0.85 && b.source_weight_kg <= w * 1.15);
    }
    list.sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at)));
    return { status: 'success', total_records: list.length, batches: list } as T;
  }

  if (pathname === '/api/v1/batches' && method === 'POST') {
    const { batch, deduplicated } = createBatchRecord(db, user, body);
    saveDb(db);
    const serialized = serializeBatch(db, batch);
    return {
      status: 'success',
      message: deduplicated ? 'Idempotent sync' : 'Setoran berhasil dicatat',
      data: {
        ...serialized,
        qr_payload: `TRASHNUSANTARA:${batch.batch_code}:${batch.category_id}:${Number(batch.source_weight_kg).toFixed(2)}`,
      },
    } as T;
  }

  if (pathname === '/api/v1/sync/push' && method === 'POST') {
    const items = Array.isArray(body) ? body : body.items || body.queue || body.actions || [];
    const results = items.map((item: any) => {
      const p = item.payload || item;
      const { deduplicated } = createBatchRecord(db, user, {
        ...p,
        client_sync_uuid: item.client_sync_uuid || p.client_sync_uuid,
      });
      return {
        client_sync_uuid: item.client_sync_uuid || p.client_sync_uuid,
        status: deduplicated ? 'DUPLICATE_IGNORED' : 'SYNCED',
      };
    });
    saveDb(db);
    return { status: 'success', results } as T;
  }

  if (pathname === '/api/v1/weighings/verify' && method === 'POST') {
    const batch = db.batches.find((b: any) => b.batch_code === body.batch_code);
    if (!batch) throw new Error(`Batch ${body.batch_code} tidak ditemukan`);

    const existingWgh = db.weighings.find((w: any) => w.batch_id === batch.batch_id);
    if (existingWgh || batch.status !== 'TERDAFTAR_SUMBER') {
      db.audits.unshift({
        log_id: `LOG-${Date.now()}`,
        actor_user_id: user.user_id,
        action_type: 'CONFLICT_DETECTED',
        target_entity_id: batch.batch_id,
        details_json: JSON.stringify({ batch_code: batch.batch_code, attempted_status: batch.status }),
        created_at: new Date().toISOString(),
      });
      saveDb(db);
      throw new Error(`ID Batch ${batch.batch_code} sudah diverifikasi (status: ${batch.status}) dan tidak dapat diproses ulang.`);
    }

    const grade = db.grades[body.grade_code];
    const cat = db.categories.find((c: any) => c.category_id === batch.category_id);
    if (!grade || !cat) throw new Error('Grade mutu atau kategori material tidak valid');

    const grossW = Number(body.gross_weight_kg);
    const contam = Number(body.contamination_pct);
    const netWeight = Math.round(grossW * (1 - contam / 100) * 100) / 100;
    const variance = Math.round((grossW - batch.source_weight_kg) * 100) / 100;
    const prevStatus = batch.status;
    const newStatus = body.grade_code === 'GRADE_C' ? 'RESIDU_TPA' : 'TERVERIFIKASI_TPS3R';
    const nowIso = new Date().toISOString();

    batch.verified_net_weight_kg = netWeight;
    batch.grade_code = body.grade_code;
    batch.status = newStatus;

    db.weighings.unshift({
      weighing_id: `WGH-${Date.now()}`,
      batch_id: batch.batch_id,
      tps3r_id: body.tps3r_id || user.entity_ref_id || 'TPS-01',
      gross_weight_kg: grossW,
      contamination_pct: contam,
      net_weight_kg: netWeight,
      weight_variance_kg: variance,
      operator_id: user.user_id,
      verified_at: nowIso,
    });
    db.audits.unshift({
      log_id: `LOG-${Date.now()}-V`,
      actor_user_id: user.user_id,
      action_type: 'VERIFY_BATCH',
      target_entity_id: batch.batch_id,
      details_json: JSON.stringify({
        batch_code: batch.batch_code,
        category_id: batch.category_id,
        gross_weight_kg: grossW,
        contamination_pct: contam,
        net_weight_kg: netWeight,
        grade: body.grade_code,
        new_status: newStatus,
      }),
      created_at: nowIso,
    });
    saveDb(db);

    const estPoints = Math.round(netWeight * cat.base_incentive_points_per_kg * grade.incentive_multiplier * 100) / 100;
    return {
      status: 'success',
      message: 'Batch berhasil diverifikasi di TPS3R',
      data: {
        batch_code: batch.batch_code,
        previous_status: prevStatus,
        current_status: newStatus,
        verified_net_weight_kg: netWeight,
        weight_variance_kg: variance,
        grade_code: body.grade_code,
        estimated_incentive_points: estPoints,
      },
    } as T;
  }

  if (pathname === '/api/v1/transactions/reference-prices' && method === 'GET') {
    return { status: 'success', categories: db.categories } as T;
  }

  if (pathname === '/api/v1/transactions' && method === 'GET') {
    const items = db.transactions.map((trx: any) => {
      const isOwner = user.role === 'PENGEPUL' && user.entity_ref_id === trx.collector_id;
      return {
        transaction_id: trx.transaction_id,
        batch_code: trx.batch_code,
        collector_id: trx.collector_id,
        category_id: trx.category_id,
        sold_weight_kg: trx.sold_weight_kg,
        unit_price_idr: isOwner ? trx.unit_price_idr : null,
        total_amount_idr: isOwner ? trx.total_amount_idr : null,
        privacy_state: isOwner ? 'DECRYPTED_OWNER' : 'ENCRYPTED_RESTRICTED',
        transacted_at: trx.transacted_at,
      };
    });
    return {
      status: 'success',
      viewer_role: user.role,
      viewer_collector_id: user.entity_ref_id,
      transactions: items,
    } as T;
  }

  if (pathname === '/api/v1/transactions/collect' && method === 'POST') {
    const collectorId = user.entity_ref_id || body.collector_id;
    const batch = db.batches.find((b: any) => b.batch_code === body.batch_code);
    if (!batch) throw new Error(`Batch ${body.batch_code} tidak ditemukan`);
    if (batch.status !== 'TERVERIFIKASI_TPS3R') {
      throw new Error(`Batch ${batch.batch_code} berstatus ${batch.status} dan tidak tersedia untuk serah-terima.`);
    }

    const soldW = Number(body.sold_weight_kg);
    const unitPrice = Number(body.unit_price_idr);
    const totalAmount = Math.round(soldW * unitPrice * 100) / 100;
    const nowIso = new Date().toISOString();
    const trxId = `TRX-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;

    batch.status = 'TERJUAL_PENGEPUL';
    db.transactions.unshift({
      transaction_id: trxId,
      batch_id: batch.batch_id,
      batch_code: batch.batch_code,
      collector_id: collectorId,
      category_id: batch.category_id,
      sold_weight_kg: soldW,
      unit_price_idr: unitPrice,
      total_amount_idr: totalAmount,
      transacted_at: nowIso,
    });
    db.audits.unshift({
      log_id: `LOG-${Date.now()}-C`,
      actor_user_id: user.user_id,
      action_type: 'COLLECT_TRANSACTION',
      target_entity_id: batch.batch_id,
      details_json: JSON.stringify({
        batch_code: batch.batch_code,
        collector_id: collectorId,
        category_id: batch.category_id,
        sold_weight_kg: soldW,
        unit_price_idr: unitPrice,
        total_amount_idr: totalAmount,
      }),
      created_at: nowIso,
    });
    saveDb(db);

    return {
      status: 'success',
      message: 'Serah-terima material berhasil diverifikasi dan harga diamankan',
      data: {
        transaction_id: trxId,
        batch_code: batch.batch_code,
        collector_id: collectorId,
        sold_weight_kg: soldW,
        total_amount_idr: totalAmount,
        privacy_state: 'ENCRYPTED_AT_REST',
        new_batch_status: batch.status,
        transacted_at: nowIso,
      },
    } as T;
  }

  if (pathname === '/api/v1/incentives' && method === 'GET') {
    const totalPoints = db.ledgers.reduce((acc: number, r: any) => acc + Number(r.points_awarded || 0), 0);
    return { status: 'success', total_points: totalPoints, ledgers: db.ledgers } as T;
  }

  if (pathname === '/api/v1/incentives/claim' && method === 'POST') {
    const batch = db.batches.find((b: any) => b.batch_code === body.batch_code);
    if (!batch) throw new Error(`Batch ${body.batch_code} tidak ditemukan`);
    if (db.ledgers.some((l: any) => l.batch_id === batch.batch_id) || batch.status === 'CLAIMED') {
      throw new Error(`Klaim ganda ditolak: Batch ${batch.batch_code} sudah diklaim sebelumnya.`);
    }
    if (batch.status !== 'TERVERIFIKASI_TPS3R' && batch.status !== 'TERJUAL_PENGEPUL') {
      throw new Error(`Batch ${batch.batch_code} masih berstatus ${batch.status} dan belum lolos verifikasi TPS3R/Pengepul.`);
    }

    const cat = db.categories.find((c: any) => c.category_id === batch.category_id);
    const grade = db.grades[batch.grade_code] || { incentive_multiplier: 0 };
    const netW = Number(batch.verified_net_weight_kg || 0);
    const points = Math.round(netW * (cat?.base_incentive_points_per_kg || 0) * grade.incentive_multiplier * 100) / 100;
    const nowIso = new Date().toISOString();
    const ledger = {
      ledger_id: `LDG-${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
      batch_id: batch.batch_id,
      source_id: batch.source_id,
      points_awarded: points,
      claim_status: 'CLAIMED',
      approved_by: user.user_id,
      claimed_at: nowIso,
    };

    batch.status = 'CLAIMED';
    db.ledgers.unshift(ledger);
    db.audits.unshift({
      log_id: `LOG-${Date.now()}-L`,
      actor_user_id: user.user_id,
      action_type: 'CLAIM_INCENTIVE',
      target_entity_id: batch.batch_id,
      details_json: JSON.stringify({ batch_code: batch.batch_code, points_awarded: points, notes: body.notes }),
      created_at: nowIso,
    });
    saveDb(db);

    return {
      status: 'success',
      message: 'Insentif berhasil dihitung dan dikunci pada buku besar',
      data: {
        ...ledger,
        batch_code: batch.batch_code,
        verified_net_weight_kg: netW,
        quality_multiplier: grade.incentive_multiplier,
      },
    } as T;
  }

  if (pathname === '/api/v1/dashboard/residue' && method === 'GET') {
    const avgContam =
      db.weighings.length > 0
        ? Math.round((db.weighings.reduce((s: number, w: any) => s + Number(w.contamination_pct || 0), 0) / db.weighings.length) * 10) / 10
        : 0;
    const activeSources = db.sources.filter((s: any) => s.status_aktif).length;
    const activeHhPct = db.sources.length > 0 ? Math.round((activeSources / db.sources.length) * 1000) / 10 : 0;
    const verifiedBatches = db.batches.filter((b: any) => b.status !== 'TERDAFTAR_SUMBER').length;
    const massAcc = db.batches.length > 0 ? Math.round((verifiedBatches / db.batches.length) * 1000) / 10 : 91;

    return {
      status: 'success',
      period: '2026-12',
      kpi_comparison: {
        tpa_waste_ton_month: { baseline: 900, actual: 760, target_mov: 720 },
        contamination_pct: { baseline: 28, actual: avgContam, target_mov: 15 },
        net_cost_idr_per_ton: { baseline: 420000, actual: 380000, target_mov: 357000 },
        mass_balance_accuracy_pct: { baseline: 75, actual: massAcc, target_mov: 92 },
        active_households_pct: { baseline: 30, actual: activeHhPct, target_mov: 60 },
      },
      recent_audit_logs: db.audits.slice(0, 25).map((a: any) => formatAudit(db, a)),
    } as T;
  }

  throw new Error(`Endpoint tidak dikenali: ${method} ${pathname}`);
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  if (STANDALONE_MODE) {
    return handleStandaloneRequest<T>(path, options);
  }

  const session = getSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data?.detail === 'string'
        ? data.detail
        : data?.detail?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}
