# Ringkasan Arsitektur & Aturan Bisnis TrashNusantara

- **14 Tabel SQLite/SQLAlchemy:** `users`, `waste_sources`, `tps3r_units`, `collectors`, `material_categories`, `quality_grades`, `organization_baselines`, `waste_batches`, `weighing_logs`, `material_transactions`, `incentive_ledgers`, `pickup_schedules`, `tpa_tickets`, `audit_logs`.
- **4 Peran RBAC:** `KADER_DESA`, `OPERATOR_TPS3R`, `PENGEPUL`, `ADMIN_DLH_KOPERASI`.
- **Proteksi Kunci:**
  1. Idempotensi offline sync via `client_sync_uuid` (UUID v4).
  2. Anti-double counting & anti-double claim (`HTTP 409 Conflict`).
  3. Field-level encryption (AES-256) untuk harga transaksi pengepul (`unit_price_encrypted`, `total_amount_encrypted`).
  4. Mitigasi lapangan: *Blind Courier*, triangulasi karung tanpa label, *Shared Device Login* (`DS-06`), dan buku besar insentif non-*payment gateway*.
