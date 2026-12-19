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
│   │   │   ├── variables.css
│   │   │   ├── base.css
│   │   │   ├── layout.css
│   │   │   ├── components.css
│   │   │   ├── pages.css
│   │   │   └── style.css
│   │   ├── images/
│   │   └── js/
│   │       ├── config/
│   │       │   ├── appConfig.js
│   │       │   └── supabaseClient.js
│   │       ├── controllers/
│   │       │   ├── AuthController.js
│   │       │   ├── DashboardController.js
│   │       │   ├── TransactionController.js
│   │       │   ├── ReportController.js
│   │       │   └── SettingsController.js
│   │       ├── services/
│   │       │   └── SupabaseService.js
│   │       ├── ui/
│   │       │   ├── DOMHelper.js
│   │       │   ├── Notification.js
│   │       │   ├── Modal.js
│   │       │   ├── TransactionPreview.js
│   │       │   └── ChartRenderer.js
│   │       ├── dev/
│   │       │   └── MockDataService.js
│   │       └── main.js
│   ├── shared/
│   │   ├── models/
│   │   │   ├── TransactionGroup.js
│   │   │   ├── TransactionItem.js
│   │   │   └── UserProfile.js
│   │   ├── strategies/
│   │   │   ├── TransactionInputStrategy.js
│   │   │   ├── SmartInputStrategy.js
│   │   │   └── ManualInputStrategy.js
│   │   ├── services/
│   │   │   ├── TransactionParser.js
│   │   │   ├── TransactionValidator.js
│   │   │   ├── FinancialCalculator.js
│   │   │   └── SpendingAnalyzer.js
│   │   └── utils/
│   │       ├── currency.js
│   │       ├── date.js
│   │       └── textNormalizer.js
│   ├── supabase/
│   │   ├── config.jsonc
│   │   ├── migrations/
│   │   ├── seed.sql
│   │   ├── tests/
│   │   │   └── database/
│   │   └── functions/
│   │       ├── _shared/
│   │       └── telegram-webhook/
│   │           └── index.js
│   ├── tests/
│   │   ├── fixtures/
│   │   ├── unit/
│   │   ├── integration/
│   │   └── acceptance/
│   ├── package.json
│   └── package-lock.json
├── dokumentasi/
│   ├── tahap-1/
│   │   ├── Dokumentasi Tahap 1_Agriana Hermana_25312080.pdf
│   │   ├── Dokumentasi Tahap 1_Ahnaf Ghifari Alfarisi_25312005.pdf
│   │   ├── Dokumentasi Tahap 1_Rahman Wara Ramadhan_25312094.pdf
│   │   └── laporan-aktivitas.md
│   ├── tahap-2/
│   │   └── laporan-aktivitas.md
│   ├── tahap-3/
│   │   └── laporan-aktivitas.md
│   └── referensi/
│       ├── prd/
│       ├── kontrak/
│       │   ├── BL-01-database-review.md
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
| `program/` | Menyimpan source code aplikasi Fintrack dan seluruh kebutuhan pengembangannya. |
| `program/assets/` | Menyimpan aset frontend seperti stylesheet, gambar, dan JavaScript aplikasi. |
| `program/assets/css/` | Menyimpan stylesheet untuk variabel desain, tampilan dasar, layout, komponen, dan halaman aplikasi. |
| `program/assets/images/` | Menyimpan gambar dan aset visual yang digunakan pada antarmuka aplikasi. |
| `program/assets/js/config/` | Menyimpan konfigurasi aplikasi dan inisialisasi Supabase Client. |
| `program/assets/js/controllers/` | Menangani interaksi pengguna, navigasi, dan koordinasi proses pada halaman aplikasi. |
| `program/assets/js/services/` | Menyimpan service untuk komunikasi dan operasi data dengan Supabase. |
| `program/assets/js/ui/` | Menyimpan komponen dan helper antarmuka seperti DOMHelper, Notification, Modal, TransactionPreview, dan ChartRenderer. |
| `program/assets/js/dev/` | Menyimpan kebutuhan pengembangan seperti MockDataService yang digunakan selama proses development. |
| `program/shared/` | Menyimpan komponen bersama dan logika bisnis yang dapat digunakan oleh berbagai bagian aplikasi serta tidak bergantung pada DOM atau Supabase Client. |
| `program/shared/models/` | Menyimpan representasi objek bisnis seperti TransactionGroup, TransactionItem, dan UserProfile. |
| `program/shared/strategies/` | Menyimpan implementasi Strategy Pattern untuk berbagai metode input transaksi, seperti SmartInputStrategy dan ManualInputStrategy. |
| `program/shared/services/` | Menyimpan logika bisnis seperti parsing transaksi, validasi, perhitungan keuangan, dan analisis pengeluaran. |
| `program/shared/utils/` | Menyimpan fungsi utilitas umum yang dapat digunakan kembali oleh berbagai modul aplikasi. |
| `program/supabase/` | Menyimpan konfigurasi dan kebutuhan pengelolaan database Supabase. |
| `program/supabase/migrations/` | Menyimpan file migrasi SQL untuk mencatat dan mengelola perubahan struktur serta konfigurasi database secara terurut. |
| `program/supabase/seed.sql` | Menyimpan data awal yang diperlukan untuk pengembangan atau pengujian database. |
| `program/supabase/tests/database/` | Menyimpan pengujian untuk memeriksa integritas, keamanan, dan perilaku database. |
| `program/supabase/functions/` | Menyimpan Supabase Edge Functions untuk kebutuhan backend tambahan, termasuk integrasi Telegram pada Phase 8. |
| `program/tests/` | Menyimpan pengujian aplikasi yang mencakup unit, integration, dan acceptance testing. |
| `dokumentasi/tahap-1/` sampai `tahap-3/` | Menyimpan dokumentasi hasil pekerjaan, laporan aktivitas, dan dokumen pendukung setiap tahap pengembangan. |
| `dokumentasi/referensi/prd/` | Menyimpan dokumen Product Requirements Document (PRD) sebagai pedoman kebutuhan sistem. |
| `dokumentasi/referensi/kontrak/` | Menyimpan kontrak teknis dan kesepakatan integrasi antaranggota tim. |
| `dokumentasi/referensi/diagram/` | Menyimpan diagram pendukung perancangan dan dokumentasi sistem. |
| `.github/` | Menyimpan template dan konfigurasi pendukung kolaborasi GitHub, termasuk Pull Request Template. |

---


## 4. Menjalankan Project Secara Lokal

### Persyaratan

Pastikan perangkat sudah memiliki:

- Git
- Node.js versi 20 atau lebih baru
- npm
- Docker Desktop atau container runtime yang kompatibel (diperlukan untuk menjalankan Supabase secara lokal).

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

### Menjalankan Supabase Secara Lokal

Supabase lokal digunakan untuk menjalankan dan menguji database serta layanan backend melalui lingkungan development.

Pastikan Docker Desktop sudah berjalan, kemudian buka terminal dari folder `fintrack/program`.

**1. Jalankan Supabase lokal**

```bash
npx supabase start
```

Pada penggunaan pertama, Supabase CLI akan mengunduh Docker images yang diperlukan.

**2. Periksa status layanan Supabase**

```bash
npx supabase status
```

Perintah ini menampilkan informasi layanan lokal seperti URL dan kredensial development.

**3. Hentikan layanan Supabase**

```bash
npx supabase stop
```

**Catatan:**

- Aplikasi menggunakan ES Modules sehingga harus dijalankan melalui HTTP server, bukan dibuka langsung menggunakan `file://`.
- HTTP server frontend dan Supabase lokal merupakan dua layanan terpisah. Supabase lokal hanya perlu dijalankan ketika melakukan pengembangan atau pengujian backend.
- Jalankan perintah Supabase CLI dari folder `program/` karena konfigurasi Supabase berada di `program/supabase/`.
- Jangan membagikan kredensial lokal maupun secret Supabase ke repository publik.

---

## 5. Pembagian Tugas Anggota

Project Fintrack dikembangkan oleh tiga anggota dalam satu repository GitHub.

| Nama Lengkap | NPM | Peran | GitHub |
|---|---|---|---|
| Ahnaf Ghifari Alfarisi | 25312005 | Frontend Developer | [@ahnafghifari05](https://github.com/ahnafghifari05) |
| Agriana Hermana | 25312080 | OOP & Business Logic Developer | [@agri-hrmn](https://github.com/agri-hrmn) |
| Rahman Wara Ramadhan | 25312094 | Database & Supabase Integration Developer | [@rhmaan27](https://github.com/rhmaan27) |

### Tanggung Jawab Anggota

- **Frontend Developer:** Mengembangkan HTML, CSS, UI/UX, routing, controller, dan komponen UI.
- **OOP & Business Logic Developer:** Mengembangkan model, Strategy Pattern, parser, validator, kalkulator, analyzer, dan unit testing.
- **Database & Supabase Integration Developer:** Mengelola Supabase, PostgreSQL, migrations, RLS, RPC, database testing, dan integrasi data.

**Integration Lead / Repository Maintainer:** Rahman Wara Ramadhan.

Integration Lead merupakan tanggung jawab koordinasi tambahan yang dipegang salah satu anggota tim, bukan posisi anggota keempat.



## 6. GitHub Collaboration Workflow

Pengembangan Fintrack menggunakan Git dan GitHub untuk mengelola perubahan kode, menjaga riwayat pengembangan, serta mendukung kolaborasi antaranggota tim.

### Alur Kerja

1. Setiap anggota mengerjakan tugas melalui branch masing-masing sesuai pembagian tanggung jawab.
2. Setiap perubahan dibuat dan diperiksa sebelum dimasukkan ke dalam commit.
3. Commit dibuat menggunakan pesan yang menjelaskan tujuan perubahan.
4. Setiap commit yang berhasil dibuat langsung di-push ke branch masing-masing.
5. Setelah pekerjaan dalam suatu task atau phase siap ditinjau, anggota mengajukan Pull Request ke branch `main`.
6. Anggota lain melakukan code review terhadap perubahan yang diajukan.
7. Perubahan yang telah diperiksa dan disetujui dapat di-merge ke branch `main`.

### Branch Naming Convention

Format nama branch:

`feature/<role>/<task-id>-<slug>`

Contoh:

`feature/frontend/FE-02-design-tokens`

`feature/logic/BL-04-transaction-parser`

`feature/database/DB-03-core-tables`

Branch digunakan untuk memisahkan pekerjaan masing-masing anggota berdasarkan peran dan task yang dikerjakan.

### Commit Convention

Pesan commit menggunakan format:

`<type>(<scope>): <ringkasan perubahan>`

Jenis commit yang digunakan:

| Type | Penggunaan |
|---|---|
| `feat` | Menambahkan fitur atau kemampuan baru. |
| `fix` | Memperbaiki kesalahan atau bug. |
| `docs` | Menambahkan atau memperbarui dokumentasi. |
| `style` | Mengubah formatting atau tampilan tanpa mengubah logika. |
| `refactor` | Merapikan struktur kode tanpa mengubah perilaku. |
| `test` | Menambahkan atau memperbaiki pengujian. |
| `chore` | Mengelola konfigurasi dan kebutuhan proyek. |
| `db` | Mengelola perubahan database dan migration. |

Contoh commit:

`docs(repo): add project readme`

`feat(ui): add responsive application shell`

`feat(core): add TransactionGroup model`

`db(migration): add profiles table migration`

`fix(auth): correct login validation`

### Pull Request

Setiap pekerjaan yang akan digabungkan ke branch `main` diajukan melalui Pull Request.

Ketentuan Pull Request:

- Base branch menggunakan `main`.
- Pull Request menjelaskan tujuan dan ringkasan perubahan.
- File yang diubah harus sesuai dengan task yang dikerjakan.
- Perubahan diperiksa melalui code review sebelum di-merge.
- Pengujian yang relevan harus dilakukan sebelum perubahan digabungkan.
- Hindari menggabungkan perubahan yang belum selesai atau masih memiliki masalah penting.

### Main Branch

Branch `main` merupakan branch utama yang berisi hasil integrasi pekerjaan seluruh anggota.

Pengembangan fitur tidak dilakukan secara langsung pada branch `main`. Setiap anggota bekerja melalui branch masing-masing dan mengajukan Pull Request sebelum perubahan digabungkan.

**Catatan:** Selama Phase 0–7, aturan pembuatan, pemeriksaan, commit, dan push satu file pada satu waktu mengikuti ketentuan GitHub Collaboration dalam PRD Fintrack v1.6.


---

## 7. Development Phases

Pengembangan Fintrack mengikuti pendekatan frontend-first berdasarkan PRD Fintrack v1.6 — Team Collaboration Edition.

| Phase | Prioritas | Fokus Pengembangan | Hasil Utama |
|---|---|---|---|
| Phase 0 | P0 | Repository dan Project Skeleton | Repository GitHub, struktur folder, konfigurasi awal, README, dan lingkungan pengembangan. |
| Phase 1 | P0 | Fondasi Frontend dan Design System | HTML utama, CSS global, layout responsif, navigasi, hash routing, dan kerangka halaman. |
| Phase 2 | P0 | Seluruh Halaman Frontend dengan Mock Data | Dashboard, Transactions, Reports, Settings, Login/Register, dan Onboarding yang dapat didemokan tanpa database. |
| Phase 3 | P0 | Interaksi Frontend dan UI States | Smart Input Preview, Manual Form, modal edit/hapus, filter, notifikasi, loading, empty, success, dan error state. |
| Phase 4 | P0 | Logika Bisnis Murni dan OOP | Model, Strategy Pattern, parser, validator, kalkulator keuangan, normalisasi teks, Spending Analyzer, dan unit testing. |
| Phase 5 | P0 | Database Supabase melalui Migrations | Roles, schema, tabel, constraints, triggers, RLS, idempotensi, soft delete, RPC, privilege audit, dan pengujian database lokal. |
| Phase 6 | P0 | Integrasi Supabase dan Transaksi Inti | Authentication, onboarding, profil, Smart Input, Manual Form, CRUD melalui RPC, riwayat transaksi, saldo, dan Dashboard menggunakan data nyata. |
| Phase 7 | P0 | Laporan, Analyzer, Pengujian, dan Rilis Website v1.0 | Laporan keuangan, Spending Analyzer terintegrasi, 112 skenario penerimaan, pengujian keamanan, optimasi, dokumentasi, dan rilis website. |
| Phase 8 | Opsional, Paling Akhir | Integrasi Telegram Chatbot | Integrasi Telegram melalui Supabase Edge Functions setelah seluruh fitur inti website memenuhi persyaratan penerimaan. |

### Ketentuan Pengembangan

- Phase 0–7 merupakan pengembangan inti Fintrack versi 1.0.
- Phase 0–3 menggunakan pendekatan frontend-first dengan mock data yang terisolasi.
- Phase 4–7 mengembangkan logika bisnis, database, integrasi, pengujian, dan penyelesaian website.
- Phase 8 merupakan pengembangan opsional dan tidak menjadi ketergantungan website utama.
- Setiap phase mengikuti dependensi dan kriteria penyelesaian yang ditentukan dalam PRD.

Integrasi Telegram hanya dapat dimulai setelah Authentication, Dashboard, Smart Input, Manual Form, manajemen transaksi, perhitungan keuangan, laporan, Spending Analyzer, keamanan database, serta seluruh 112 skenario penerimaan fitur inti berhasil diuji.

---

## 8. Security Guidelines

Keamanan Fintrack diterapkan melalui Supabase Auth, Row Level Security (RLS), pembatasan hak akses database, dan pengelolaan secret yang tepat.

Ketentuan keamanan:

- **Credential & Secret:** Jangan memasukkan password, token, database credentials, atau secret ke repository.
- **Environment Variables:** File `.env` dan file yang berisi secret tidak boleh di-commit. Gunakan `.env.example` hanya untuk mencantumkan nama variabel dan placeholder.
- **Supabase Publishable Key:** Boleh digunakan pada frontend dengan konfigurasi RLS dan policy yang benar.
- **Service Role Key & Bot Token:** Hanya boleh disimpan sebagai secret server-side dan tidak boleh diekspos pada frontend.
- **Row Level Security (RLS):** Aktifkan RLS pada tabel database yang menyimpan data Fintrack dan pastikan pengguna hanya dapat mengakses data sesuai haknya.
- **Database Operations:** Seluruh operasi penulisan data aplikasi dilakukan melalui RPC yang memiliki pembatasan hak akses sesuai peran pemanggil. Frontend tidak melakukan penulisan langsung ke tabel.
- **Database Migrations:** Perubahan struktur dan konfigurasi database harus dikelola melalui migration files yang tercatat di Git. Hindari perubahan database remote secara manual tanpa migration yang sesuai.
- **Private Schema:** Fungsi inti dan data internal pada schema `private` tidak boleh diakses langsung oleh frontend. Website menggunakan wrapper RPC yang disediakan untuk pengguna terautentikasi.

Ketentuan ini berlaku pada pengembangan website v1.0. Integrasi Telegram pada Phase 8 harus mengikuti pembatasan keamanan server-side yang ditetapkan dalam PRD.

---

## 9. Project Documentation

Dokumentasi Fintrack digunakan sebagai acuan kebutuhan sistem, keputusan teknis, perkembangan implementasi, dan aktivitas pengembangan setiap tahap.

### Dokumen Utama

- **PRD Fintrack v1.6 — Team Collaboration Edition:** Pedoman utama yang mencakup kebutuhan fungsional, arsitektur sistem, aturan bisnis, pembagian tugas, tahapan pengembangan, dan kriteria penerimaan.
- `dokumentasi/referensi/prd/`: Lokasi penyimpanan dokumen PRD dan revisinya.

### Dokumentasi Tahap Pengembangan

- `dokumentasi/tahap-1/`: Menyimpan dokumentasi hasil pekerjaan masing-masing anggota pada Tahap 1 dalam format PDF.
  - Dokumentasi Tahap 1 — Agriana Hermana (25312080).
  - Dokumentasi Tahap 1 — Ahnaf Ghifari Alfarisi (25312005).
  - Dokumentasi Tahap 1 — Rahman Wara Ramadhan (25312094).
- `dokumentasi/tahap-2/`: Lokasi laporan aktivitas dan dokumentasi pekerjaan Tahap 2.
- `dokumentasi/tahap-3/`: Lokasi laporan aktivitas dan dokumentasi pekerjaan Tahap 3.

### Referensi Teknis

- `dokumentasi/referensi/kontrak/`: Menyimpan kontrak teknis dan kesepakatan integrasi antaranggota, termasuk kontrak database dan transaksi.
- `dokumentasi/referensi/diagram/`: Lokasi diagram pendukung perancangan dan dokumentasi sistem.

### Panduan Pengembangan

- `CONTRIBUTING.md`: Panduan kontribusi, workflow, dan pengembangan proyek.
- `.github/PULL_REQUEST_TEMPLATE.md`: Template pengajuan Pull Request untuk membantu proses pemeriksaan perubahan.

**Catatan:** PRD menjadi sumber acuan utama untuk kebutuhan dan keputusan arsitektur Fintrack. Jika terdapat perbedaan antara implementasi dan PRD, perbedaan tersebut perlu ditinjau dan disepakati sebelum spesifikasi diubah.

---

**Fintrack — Simple to Input, Accurate to Calculate, Smart to Analyze.**
