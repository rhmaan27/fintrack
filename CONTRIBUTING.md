# Contributing to Fintrack

Terima kasih telah berkontribusi dalam pengembangan **Fintrack — Smart Personal Finance Management System**.

Dokumen ini berisi panduan kolaborasi, pembagian tanggung jawab, standar penulisan commit, serta prosedur pengajuan perubahan melalui GitHub.

Seluruh anggota wajib mengikuti panduan ini dan menggunakan **PRD Fintrack v1.6 — Team Collaboration Edition** sebagai sumber spesifikasi utama.

---

## 1. Development Team

Fintrack dikembangkan oleh tiga anggota dalam satu repository GitHub.

| Anggota | Peran | Tanggung Jawab |
|---|---|---|
| Ahnaf | Frontend Developer | HTML, CSS, UI/UX, routing, controller, dan komponen UI. |
| Agri | OOP & Business Logic Developer | Model, Strategy Pattern, parser, validator, kalkulator, analyzer, dan unit testing. |
| Rahman Wara Ramadhan | Database & Supabase Integration Developer | Supabase, PostgreSQL, migrations, RLS, RPC, database testing, dan integrasi data. |

**Integration Lead / Repository Maintainer:** Rahman Wara Ramadhan.

Integration Lead merupakan tanggung jawab koordinasi tambahan yang dipegang oleh salah satu dari tiga anggota, bukan anggota keempat.

---

## 2. Development Environment

### 2.1 Requirements

Pastikan perangkat pengembangan telah memiliki:

- Git.
- Node.js dan npm.
- Docker Desktop dengan WSL2 untuk pengembangan database lokal pada Phase 5.
- Browser modern.

Docker Desktop diperlukan ketika menjalankan Supabase Local Development Stack. Docker tidak diperlukan hanya untuk menjalankan frontend statis.

### 2.2 Clone Repository

Clone repository dan masuk ke direktori project:

```bash
git clone https://github.com/rhmaan27/fintrack.git
cd fintrack
```

### 2.3 Install Dependencies

Masuk ke direktori `program/`:

```bash
cd program
npm ci
```

Gunakan `npm ci` agar instalasi dependency mengikuti versi yang tercatat di `package-lock.json`.

### 2.4 Run Development Server

Pastikan terminal berada di direktori `program/`, kemudian jalankan:

```bash
npx --yes serve -l 3000
```

Buka aplikasi melalui browser:

```text
http://127.0.0.1:3000
```

Fintrack menggunakan JavaScript ES Modules sehingga aplikasi harus dijalankan melalui HTTP server, bukan dengan membuka file HTML secara langsung.

### 2.5 Supabase Local Development

Supabase Local Development Stack digunakan sesuai kebutuhan pada Phase 5.

Pastikan Docker Desktop sudah berjalan sebelum menjalankan perintah berikut.

Dari direktori `program/`, jalankan:

```bash
npx supabase status
```

Untuk memulai Supabase Local Development Stack:

```bash
npx supabase start
```

Untuk menghentikannya:

```bash
npx supabase stop
```

Supabase Local Development Stack bukan persyaratan untuk menjalankan frontend statis pada tahap pengembangan UI.

---

## 3. Branching Strategy

Seluruh anggota wajib menggunakan branch kerja masing-masing. Hindari mengerjakan fitur secara langsung pada branch `main`.

Gunakan format penamaan branch:

```text
feature/<role>/<task-id>-<slug>
```

Contoh:

```text
feature/frontend/FE-02-design-tokens
feature/logic/BL-04-transaction-parser
feature/database/DB-03-core-tables
```

### 3.1 Branch Workflow

1. Ambil informasi terbaru dari repository.
2. Buat atau pindah ke branch task yang sesuai.
3. Kerjakan tugas pada branch tersebut.
4. Commit dan push setiap file yang telah selesai.
5. Ajukan Pull Request setelah task siap direview.

Contoh membuat branch baru berdasarkan `origin/main`:

```bash
git fetch origin
git switch -c feature/frontend/FE-02-design-tokens --no-track origin/main
```

Nama branch harus mengikuti peran dan Task ID yang tercantum dalam PRD.

---

## 4. One File, One Commit

Fintrack menerapkan aturan **satu file dalam satu commit**.

Aturan ini bertujuan menjaga riwayat perubahan tetap terstruktur, mudah diperiksa, dan mudah ditelusuri.

### 4.1 Commit Workflow

1. Kerjakan satu file dalam satu langkah.
2. Periksa isi file setelah selesai.
3. Jalankan pemeriksaan atau test yang relevan.
4. Stage hanya file yang sudah selesai.
5. Pastikan staged file hanya berisi satu path.
6. Buat satu commit khusus untuk file tersebut.
7. Push branch setelah commit berhasil.
8. Lanjutkan ke file berikutnya setelah proses sebelumnya selesai.

### 4.2 Git Commands

Periksa perubahan:

```bash
git status --short
git diff --check
```

Stage satu file:

```bash
git add <path-file>
```

Pastikan hanya satu file yang masuk staging:

```bash
git diff --cached --name-only
```

Commit perubahan:

```bash
git commit -m "docs(repo): add contribution guidelines"
```

Push branch:

```bash
git push
```

Untuk push pertama pada branch baru, gunakan:

```bash
git push -u origin <nama-branch>
```

**Ketentuan tambahan:**

- Jangan menggunakan `git add .` atau `git add -A` untuk commit rutin karena dapat memasukkan file lain yang belum diperiksa.
- Jika file yang sama perlu diperbaiki lagi, buat commit baru.
- Jangan mengubah riwayat commit yang sudah di-push menggunakan amend atau force push tanpa koordinasi dan persetujuan tim.

---

## 5. Commit Message Convention

Gunakan format pesan commit berikut:

```text
<type>(<scope>): <ringkasan perubahan>
```

Jenis commit yang digunakan:

| Type | Penggunaan |
|---|---|
| `chore` | Konfigurasi dan persiapan project. |
| `feat` | Penambahan fitur baru. |
| `fix` | Perbaikan bug. |
| `style` | Perubahan tampilan atau formatting. |
| `refactor` | Perapian kode tanpa mengubah perilaku. |
| `test` | Penambahan atau perbaikan pengujian. |
| `docs` | Perubahan dokumentasi. |
| `db` | Perubahan database dan migration. |

Contoh:

```text
chore(repo): add gitignore
docs(repo): add project readme
feat(ui): add dashboard layout
feat(core): add TransactionGroup model
fix(core): correct transaction validation
test(core): add parser unit tests
db(migration): add profiles table migration
```

Hindari pesan commit yang terlalu umum seperti:

```text
update
fix
final
perbaikan
```

Setiap pesan commit harus menjelaskan perubahan yang dilakukan secara singkat dan jelas.

---

## 6. Code Quality and Security

Sebelum melakukan commit dan push, setiap anggota wajib:

- Memeriksa perubahan menggunakan `git diff`.
- Menjalankan pemeriksaan atau pengujian yang relevan.
- Memastikan perubahan sesuai dengan tanggung jawab dan Task ID.
- Tidak mengubah kontrak antar-modul tanpa koordinasi.
- Tidak menambahkan file kosong atau placeholder tanpa fungsi yang jelas.

### 6.1 Security Rules

Jangan pernah memasukkan informasi berikut ke repository:

- File `.env`.
- Password dan database credentials.
- Access token dan private key.
- Supabase Service Role Key.
- Telegram Bot Token.
- Data keuangan pribadi atau informasi sensitif.

File `.env.example` hanya boleh berisi nama variabel dan placeholder, bukan credential yang sebenarnya.

Jika secret terlanjur di-push, segera lakukan rotasi atau pencabutan credential tersebut. Menghapusnya pada commit berikutnya tidak menghilangkan secret dari riwayat Git.

---

## 7. Pull Request and Code Review

Setiap perubahan yang akan masuk ke branch `main` harus melalui Pull Request dan proses review.

### 7.1 Pull Request Workflow

1. Pastikan task telah selesai.
2. Pastikan semua file sudah di-commit dan di-push.
3. Buka Pull Request dari branch kerja menuju `main`.
4. Cantumkan Task ID dan ringkasan perubahan.
5. Jelaskan file yang berubah dan hasil pengujian.
6. Sertakan screenshot jika perubahan berhubungan dengan UI.
7. Jelaskan risiko atau dependency yang masih ada.
8. Tunggu review dan perbaiki perubahan apabila diminta.
9. Lakukan merge setelah review dan pemeriksaan selesai.

### 7.2 Review Responsibilities

- **Frontend:** Direview berdasarkan kebutuhan UI dan kontrak data oleh anggota terkait.
- **OOP & Business Logic:** Direview berdasarkan aturan bisnis dan kompatibilitas modul.
- **Database & Supabase:** Direview berdasarkan integritas data, keamanan, dan kesesuaian kontrak.

Integration Lead mengoordinasikan proses review dan merge ke `main`.

Jangan melakukan merge hanya karena kode berhasil dijalankan. Kesesuaian spesifikasi, keamanan, dan dampaknya terhadap modul lain juga harus diperiksa.

---

## 8. Merge Conflict Resolution

Jika terjadi merge conflict:

1. Periksa file yang mengalami conflict.
2. Pahami perubahan dari kedua branch.
3. Koordinasikan penyelesaian dengan pemilik file terkait.
4. Tentukan perubahan yang benar berdasarkan kebutuhan project.
5. Jalankan kembali pemeriksaan atau test.
6. Pastikan hasil penyelesaian tidak menghilangkan pekerjaan anggota lain.

Jangan memilih `Accept Current Change` atau `Accept Incoming Change` secara otomatis tanpa memahami konsekuensinya.

---

## 9. Project Scope and Technical Decisions

Seluruh kontribusi wajib mengikuti PRD Fintrack v1.6.

Beberapa ketentuan utama:

- Frontend menggunakan HTML, CSS, dan Vanilla JavaScript.
- Arsitektur JavaScript menggunakan ES Modules dan OOP.
- `program/shared/` berisi logika bisnis murni tanpa ketergantungan pada DOM atau Supabase Client.
- `SupabaseService` menjadi satu-satunya adapter frontend yang mengakses Supabase Client.
- `program/supabase/` menyimpan konfigurasi Supabase, migrations, seed, database tests, dan Edge Functions jika diperlukan.
- Database menggunakan Supabase PostgreSQL, RLS, RPC, dan migration files.
- Operasi penulisan data dilakukan melalui RPC.
- Smart Input dan Manual Form menggunakan struktur draft serta jalur validasi yang sama.
- Perhitungan keuangan menggunakan nominal utama transaksi tanpa menghitung rincian dua kali.
- Integrasi Telegram merupakan Phase 8 opsional dan hanya dilakukan setelah website inti selesai.

Perubahan arsitektur, aturan bisnis, struktur database, dan kontrak antar-modul harus dikoordinasikan sebelum implementasi.

Untuk memastikan seluruh anggota menggunakan spesifikasi yang sama, perubahan keputusan teknis yang berdampak pada project harus didokumentasikan.

---

## 10. Team Collaboration Principles

Seluruh anggota diharapkan:

- Menjaga komunikasi dan koordinasi antarperan.
- Menghindari perubahan pada file milik anggota lain tanpa persetujuan.
- Menggunakan PRD versi yang sama.
- Melaporkan dependency dan hambatan pekerjaan.
- Melakukan review terhadap pekerjaan anggota lain sesuai kebutuhan.
- Menjaga branch `main` tetap stabil.
- Mendokumentasikan keputusan teknis yang berdampak pada anggota lain.

**Tujuan utama:** memastikan setiap anggota dapat bekerja secara terpisah, tetapi seluruh bagian tetap dapat diintegrasikan menjadi satu aplikasi Fintrack yang konsisten.

---

**Fintrack — Simple to Input, Accurate to Calculate, Smart to Analyze.**