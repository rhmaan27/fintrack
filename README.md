# Fintrack - Smart Personal Finance Management System

**Simple to Input, Accurate to Calculate, Smart to Analyze.**

Fintrack adalah aplikasi web pengelolaan keuangan pribadi yang dirancang untuk membantu pengguna mencatat pemasukan dan pengeluaran, memantau saldo, melihat riwayat transaksi, serta menganalisis kebiasaan pengeluaran.

Fintrack dikembangkan sebagai project kelompok untuk mata kuliah **Pemrograman Berorientasi Objek (PBO)** dengan menerapkan konsep Object-Oriented Programming (OOP), kolaborasi GitHub, dan integrasi database menggunakan Supabase.

**Status Project:** In Development

---

## 1. Fitur Utama

Fitur yang direncanakan dalam Fintrack meliputi:

- **Smart Transaction Input:** Mencatat transaksi beserta beberapa rincian melalui satu kolom teks.
- **Manual Transaction Form:** Mencatat pemasukan dan pengeluaran melalui formulir manual.
- **Transaction Management:** Melihat, mengubah, dan menghapus rincian transaksi.
- **Dashboard:** Memantau saldo, total pemasukan, pengeluaran, dan ringkasan keuangan.
- **Financial Reports:** Melihat laporan keuangan berdasarkan periode harian, mingguan, dan bulanan.
- **Adaptive Spending Analyzer:** Menganalisis pola pengeluaran dan memperkirakan ketahanan saldo.
- **Authentication & Onboarding:** Mengelola akun pengguna serta pengaturan saldo awal dan tanggal mulai pencatatan.

### Smart Transaction Input

Salah satu fitur utama Fintrack adalah pencatatan transaksi menggunakan format teks sederhana.

Contoh input:

```text
pengeluaran 300k;
150k bensin;
100k makan;
50k nonton
```

Sistem akan memproses input menjadi satu transaksi utama dengan beberapa rincian pengeluaran.

**Aturan penting:** Nominal transaksi utama menjadi sumber perhitungan keuangan. Rincian hanya berfungsi sebagai pembagian nominal dan tidak boleh dihitung kembali sebagai transaksi tambahan. Selisih yang belum dirinci ditampilkan sebagai *Unallocated Amount*.

---

## 2. Teknologi yang Digunakan

| Bagian | Teknologi |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| JavaScript Architecture | ES Modules dan OOP |
| Backend | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Database Security | Row Level Security (RLS) |
| Database Operations | PostgreSQL Functions dan RPC |
| Database Development | Supabase CLI dan Migrations |
| Charts | Native CSS dan SVG |
| Version Control | Git dan GitHub |

Fintrack tidak menggunakan framework frontend seperti React, Vue, Angular, Bootstrap, atau Tailwind.

---

## 3. Struktur Repository

Struktur repository mengikuti PRD Fintrack v1.6 — Team Collaboration Edition.

```text
fintrack/
├── program/
│   ├── index.html
│   ├── login.html
│   ├── assets/
│   │   ├── css/
│   │   ├── images/
│   │   └── js/
│   ├── shared/
│   │   ├── models/
│   │   ├── strategies/
│   │   ├── services/
│   │   └── utils/
│   ├── supabase/
│   │   ├── config.jsonc
│   │   ├── migrations/
│   │   ├── seed.sql
│   │   ├── tests/
│   │   └── functions/
│   ├── tests/
│   │   ├── fixtures/
│   │   ├── unit/
│   │   ├── integration/
│   │   └── acceptance/
│   ├── package.json
│   └── package-lock.json
├── dokumentasi/
│   ├── tahap-1/
│   │   └── laporan-aktivitas.md
│   ├── tahap-2/
│   │   └── laporan-aktivitas.md
│   ├── tahap-3/
│   │   └── laporan-aktivitas.md
│   └── referensi/
│       ├── prd/
│       ├── kontrak/
│       │   └── BL-01-transaction-contract.md
│       └── diagram/
├── .github/
│   └── PULL_REQUEST_TEMPLATE.md
├── README.md
├── CONTRIBUTING.md
├── .gitignore
└── .env.example
```

### Keterangan Folder

| Folder | Fungsi |
|---|---|
| `program/` | Menyimpan seluruh source code dan kebutuhan pengembangan aplikasi. |
| `program/assets/` | Menyimpan aset frontend seperti CSS, gambar, dan JavaScript. |
| `program/shared/` | Menyimpan model, strategi, service, dan utility yang digunakan bersama serta logika bisnis yang tidak bergantung pada DOM atau Supabase Client. |
| `program/supabase/` | Menyimpan konfigurasi Supabase, database migrations, seed, pengujian database, dan Edge Functions jika diperlukan. |
| `program/tests/` | Menyimpan pengujian aplikasi, termasuk unit, integration, dan acceptance testing. |
| `dokumentasi/tahap-1/` sampai `tahap-3/` | Menyimpan laporan aktivitas dan perkembangan pekerjaan setiap tahap. |
| `dokumentasi/referensi/prd/` | Menyimpan dokumen Product Requirements Document (PRD). |
| `dokumentasi/referensi/kontrak/` | Menyimpan kontrak teknis antaranggota. |
| `dokumentasi/referensi/diagram/` | Menyimpan diagram pendukung perancangan sistem. |
| `.github/` | Menyimpan template dan konfigurasi kolaborasi GitHub. |

Folder `program/supabase/functions/` digunakan pada Phase 8 apabila integrasi Telegram dilaksanakan.

---

## 4. Menjalankan Project Secara Lokal

### Persyaratan

Pastikan perangkat sudah memiliki:

- Git
- Node.js
- npm

### Langkah Menjalankan

**1. Clone repository**

```bash
git clone https://github.com/rhmaan27/fintrack.git
```

**2. Masuk ke folder aplikasi**

```bash
cd fintrack/program
```

**3. Install dependencies**

```bash
npm ci
```

**4. Jalankan HTTP server**

```bash
npx --yes serve -l 3000
```

**5. Buka aplikasi melalui browser**

```text
http://127.0.0.1:3000
```

Untuk menghentikan HTTP server, tekan `Ctrl + C` pada terminal.

**Catatan:** Aplikasi menggunakan ES Modules sehingga harus dijalankan melalui HTTP server, bukan dibuka langsung menggunakan `file://`.

Perintah pengembangan Supabase seperti `npx supabase start`, `npx supabase status`, dan `npx supabase migration` juga dijalankan dari folder `program/`.

---

## 5. Pembagian Tugas Anggota

Project Fintrack dikerjakan oleh tiga anggota dalam satu repository GitHub.

| Anggota | Peran | Tanggung Jawab |
|---|---|---|
| Ahnaf | Frontend Developer | HTML, CSS, UI/UX, routing, controller, dan komponen UI. |
| Agri | OOP & Business Logic Developer | Model, Strategy Pattern, parser, validator, kalkulator, analyzer, dan unit testing. |
| Rahman Wara Ramadhan | Database & Supabase Integration Developer | Supabase, PostgreSQL, migrations, RLS, RPC, database testing, dan integrasi data. |

**Integration Lead / Repository Maintainer:** Rahman Wara Ramadhan.

Integration Lead merupakan tanggung jawab koordinasi tambahan yang dipegang salah satu dari tiga anggota, bukan posisi anggota keempat.

### Username GitHub

| Anggota | Username GitHub |
|---|---|
| Ahnaf | Belum dilengkapi |
| Agri | Belum dilengkapi |
| Rahman Wara Ramadhan | `rhmaan27` |

---

## 6. GitHub Collaboration Workflow

Pengembangan Fintrack menggunakan Git dan GitHub untuk mengelola perubahan kode serta kolaborasi antaranggota.

Alur kerja yang digunakan:

1. Setiap anggota mengerjakan tugas melalui branch masing-masing.
2. Membuat atau mengubah satu file dalam satu langkah kerja.
3. Setiap file yang selesai diperiksa dan dibuatkan commit tersendiri.
4. Setiap commit langsung di-push ke branch masing-masing.
5. Perubahan diajukan melalui Pull Request.
6. Anggota lain melakukan code review.
7. Perubahan yang telah disetujui dapat di-merge ke branch `main`.

### Branch Naming Convention

Format branch:

```text
feature/<role>/<task-id>-<slug>
```

Contoh:

```text
feature/frontend/FE-02-design-tokens
feature/logic/BL-04-transaction-parser
feature/database/DB-03-core-tables
```

### Commit Convention

Commit harus menggunakan pesan yang menjelaskan perubahan.

Contoh:

```text
docs(repo): add project readme
feat(ui): add responsive application shell
feat(core): add TransactionGroup model
db(migration): add profiles table migration
```

**Aturan utama:** Satu commit hanya boleh berisi satu file. Hindari menggabungkan beberapa file ke dalam satu commit.

Branch `main` digunakan sebagai branch utama dan tidak digunakan untuk pengembangan fitur secara langsung.

---

## 7. Development Phases

Pengembangan Fintrack mengikuti urutan pengerjaan frontend-first berdasarkan PRD v1.6.

| Phase | Fokus Pengembangan |
|---|---|
| Phase 0 | Repository dan project skeleton |
| Phase 1 | Fondasi frontend dan design system |
| Phase 2 | Halaman frontend dengan mock data |
| Phase 3 | Interaksi frontend dan UI states |
| Phase 4 | Logika bisnis murni dan OOP |
| Phase 5 | Database Supabase melalui migrations |
| Phase 6 | Integrasi Supabase dan transaksi inti |
| Phase 7 | Laporan, Analyzer, testing, dan rilis website v1.0 |
| Phase 8 | Integrasi Telegram (opsional) |

Phase 8 hanya dikerjakan setelah seluruh fitur inti website selesai dan memenuhi persyaratan pengujian.

---

## 8. Security Guidelines

Untuk menjaga keamanan dan integritas data:

- Jangan memasukkan password, token, atau secret ke repository.
- Jangan melakukan commit terhadap file `.env`.
- Jangan mengekspos Supabase Service Role Key pada frontend.
- Gunakan Row Level Security (RLS) untuk membatasi akses data pengguna.
- Seluruh operasi penulisan data aplikasi dilakukan melalui RPC.
- Jangan melakukan perubahan database remote secara manual tanpa migration yang sesuai.

---

## 9. Project Documentation

Dokumentasi pengembangan dan keputusan teknis mengacu pada:

- **PRD Fintrack v1.6 — Team Collaboration Edition:** Pedoman utama kebutuhan dan pengembangan sistem.
- `dokumentasi/referensi/prd/`: Tempat penyimpanan dokumen PRD.
- `dokumentasi/referensi/kontrak/`: Kontrak teknis antaranggota.
- `dokumentasi/referensi/diagram/`: Diagram perancangan sistem.
- `dokumentasi/tahap-1/`, `dokumentasi/tahap-2/`, dan `dokumentasi/tahap-3/`: Laporan aktivitas setiap tahap.
- `CONTRIBUTING.md`: Panduan kontribusi dan pengembangan project.
- `.github/PULL_REQUEST_TEMPLATE.md`: Template pengajuan Pull Request.

---

**Fintrack — Simple to Input, Accurate to Calculate, Smart to Analyze.**
