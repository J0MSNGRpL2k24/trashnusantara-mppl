# TrashNusantara Management (MPPL)

Ekosistem Pengelolaan Sampah Sirkular Terintegrasi berbasis **Offline-First Mobile App** dan **RESTful API Backend**.

## Struktur Repositori
```text
trashnusantara-mppl/
├── backend/                  # FastAPI + SQLite (14 Tabel) + PyTest
│   ├── app/
│   │   ├── routers/          # Endpoint REST API per modul (auth, batches, weighings, sync, dll.)
│   │   ├── config.py         # Konfigurasi environment & kunci enkripsi
│   │   ├── database.py       # Koneksi & session SQLAlchemy
│   │   ├── models.py         # Definisi 14 tabel relasional
│   │   ├── schemas.py        # Validasi payload JSON (Pydantic)
│   │   ├── security.py       # JWT, RBAC scoping, & AES-256 field encryption
│   │   ├── seed.py           # Inisialisasi data master, baseline MOV, & transaksi awal
│   │   └── main.py           # Entrypoint aplikasi FastAPI
│   ├── tests/                # Skenario uji otomatis TC-01 s.d. TC-10 (PyTest)
│   ├── .env.example
│   └── requirements.txt
├── mobile-app/               # React + Vite + Capacitor (Multi-Role Offline-First)
│   └── src/
│       ├── api/              # HTTP client dengan JWT interceptor
│       ├── context/          # State autentikasi & peran pengguna
│       ├── offline/          # Antrean penyimpanan lokal & background sync UUID
│       └── pages/            # Antarmuka 4 peran (Kader Desa, TPS3R, Pengepul, Admin DLH)
└── docs/
    └── ARCHITECTURE.md       # Ringkasan skema & aturan bisnis sistem
