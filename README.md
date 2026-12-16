# TrashNusantara Management (MPPL)

Sistem ketertelusuran (*traceability*) dan tata kelola sampah sirkular terintegrasi berbasis **Offline-First Mobile App** dan **RESTful API Backend** untuk ekosistem **30 Desa Perintis**, **12 Unit TPS3R**, dan **80 Pengepul Mitra**.

## Fitur Utama & Aturan Bisnis
- **Offline-First & Auto-Sync (`UUID v4`):** Pencatatan *batch* sampah oleh Kader Desa tetap berjalan saat jaringan terputus melalui antrean lokal dan otomatis tersinkronisasi tanpa duplikasi ketika koneksi pulih.
- **Verifikasi Timbang & Anti-Double Counting:** Operator TPS3R memvalidasi berat kotor dan persentase kontaminasi; satu kode QR *batch* terkunci permanen setelah diverifikasi (`HTTP 409` jika dipindai ganda).
- **Klasifikasi Mutu Otomatis (`Grade A / B / C`):**
  - `GRADE_A` (Kontaminasi <= 10%): Layak serap, pengali insentif **`1.2x`**.
  - `GRADE_B` (Kontaminasi 11% - 25%): Layak serap, pengali insentif **`1.0x`**.
  - `GRADE_C` (Kontaminasi > 25%): Pengali **`0.0x`**, otomatis dialihkan ke status **`RESIDU_TPA`**.
- **Privasi Harga Antar-Pengepul (`AES-256`):** Harga beli kesepakatan dienkripsi pada tingkat kolom database sehingga hanya dapat dibaca oleh pengepul pemilik transaksi dan Admin DLH.
- **Dasbor KPI MOV & Buku Besar Insentif KK:** Pemantauan *real-time* 5 indikator *Measurable Organizational Value* (`MOV-01` s.d. `MOV-05`) serta pencairan poin insentif berbasis Nomor Kartu Keluarga (KK).

## Struktur Repositori
```text
trashnusantara-mppl/
├── backend/                  # FastAPI + SQLite (14 Tabel) + PyTest
│   ├── app/
│   │   ├── routers/          # Endpoint REST API (auth, batches, weighings, transactions, incentives, dashboard, sync)
│   │   ├── config.py         # Konfigurasi environment & kunci enkripsi
│   │   ├── database.py       # Koneksi & session SQLAlchemy (SQLite)
│   │   ├── models.py         # Definisi 14 tabel relasional
│   │   ├── schemas.py        # Validasi payload JSON (Pydantic)
│   │   ├── security.py       # JWT, RBAC scoping, & AES-256 field encryption
│   │   ├── seed.py           # Inisialisasi data master, baseline MOV, & transaksi awal
│   │   └── main.py           # Entrypoint aplikasi FastAPI
│   ├── tests/                # Skenario uji otomatis (PyTest)
│   ├── .env.example
│   └── requirements.txt
├── mobile-app/               # React + TypeScript + Vite + Capacitor
│   └── src/
│       ├── api/              # HTTP client dengan JWT interceptor
│       ├── components/       # Antarmuka 4 peran (KaderDesaView, OperatorTps3rView, PengepulView, AdminDashboardView)
│       ├── context/          # State autentikasi & peran pengguna
│       └── offline/          # Antrean penyimpanan lokal & background sync UUID
└── docs/
    └── ARCHITECTURE.md       # Ringkasan skema & aturan bisnis sistem
```

## Akun Uji Data Seed Awal
Seluruh akun berikut otomatis dibentuk saat database diinisialisasi dengan kata sandi standar **`password123`**:

| Peran (`Role`) | Username | Nama Tampilan | Entitas Terkait |
| :--- | :--- | :--- | :--- |
| **Kader Desa** | `kader_ds01` | Ibu Siti (Kader DS-01) | Desa `DS-01` |
| **Kader Desa (Shared)** | `kader_ds06` | Petugas Balai Desa DS-06 (Shared) | Desa `DS-06` |
| **Operator TPS3R** | `op_tps01` | Joko Susanto (Operator TPS-01) | Unit `TPS-01` |
| **Pengepul** | `pengepul_01` | CV Plastik Jaya (COL-01) | Pengepul `COL-01` |
| **Pengepul** | `pengepul_02` | UD Sumber Logam & Kertas (COL-02) | Pengepul `COL-02` |
| **Admin DLH & Koperasi** | `admin_dlh` | Admin DLH & Koperasi Kabupaten | Lintas Entitas |

## Cara Menjalankan Proyek

### 1. Menjalankan Backend API (FastAPI)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
Dokumentasi interaktif Swagger UI tersedia di `http://localhost:8000/docs`.

### 2. Menjalankan Pengujian Otomatis Backend
```bash
cd backend
source .venv/bin/activate
pytest -v
```

### 3. Menjalankan Aplikasi Frontend (React + Vite)
```bash
cd mobile-app
npm install
npm run dev
```
Akses antarmuka aplikasi di `http://localhost:5173`.

### 4. Reset Database ke Kondisi Seed Awal
```bash
rm -f backend/trashnusantara.db
# Jalankan ulang uvicorn agar tabel dan data seed dibuat kembali secara otomatis
```
