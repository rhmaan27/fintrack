# BL-01 — Kontrak Draft Transaksi dan Aturan Domain Fintrack

| Item | Nilai |
|---|---|
| Task ID | BL-01 (Phase 3–4) |
| Penyusun | Agriana Hermana — Anggota 2, OOP & Business Logic Developer |
| Acuan utama | PRD Fintrack v1.6 — §5, §5.1, §7.2–7.5, §8, §10, §11.2–11.3, §16.9, §21 |
| Status | **v1.0 — disepakati tim** |
| Versi dokumen 1.1 (30-12-2026); sebelumnya 1.0 (2026-12-26).
| Wajib ditinjau | Anggota 1 (Frontend), Anggota 3 (Database), Integration Lead |

## 0. Cara membaca dokumen ini

Setiap aturan diberi label sumber:

- **[PRD §x]** — sudah ditetapkan PRD. Tidak perlu persetujuan ulang. Mengubahnya berarti merevisi PRD.
- **[TURUNAN]** — konsekuensi logis dari PRD, tidak membuat keputusan baru. Reviewer cukup memeriksa kebenarannya.
- **[DISEPAKATI KEP-nn]** — keputusan untuk hal yang belum diatur PRD; semula usulan Anggota 2 dan telah disetujui tim pada versi 1.0 (daftar lengkap di §11).
| 1.1 | (30-12-2026) | Menambah kode `group_invalid` dan `profile_invalid` untuk payload grup dan profil yang tidak valid. |

Aturan **[PRD]**, **[TURUNAN]**, dan **[DISEPAKATI]** mengikat. Mengubah aturan **[DISEPAKATI]** memerlukan persetujuan ulang pemilik terkait.

**Batasan penyusunan.** Dokumen ini disusun hanya dari PRD v1.6. Repository GitHub belum dapat diperiksa saat penyusunan (akses otomatis ke GitHub tidak tersedia), sehingga struktur folder, file domain, dan branch anggota lain **belum diverifikasi**. Sebelum dipakai sebagai acuan implementasi, pemilik dokumen perlu memeriksa repository dan mencocokkannya dengan §9 dan §11.

---

## 1. Struktur transaction draft

### 1.1 Prinsip

1. `SmartInputStrategy` dan `ManualInputStrategy` menghasilkan **draft dengan struktur identik** dan melewati **satu validator** serta **satu jalur simpan**. [PRD §5 Metode input; MF-4; SI-14]
2. Draft adalah **data polos** (plain object yang dapat di-serialize ke JSON), bukan instance class. [TURUNAN dari PRD §16.9A]
3. Draft **boleh tidak valid**. Contohnya, total rincian melebihi nominal utama tetap menghasilkan draft, lalu `TransactionValidator` menandainya `INVALID` dan menampilkan selisih di preview. Hanya kegagalan sintaks input (misalnya format nominal tidak dikenal) yang menghalangi terbentuknya draft. [PRD §7.3; skenario 3]
4. Draft **tidak berisi** hal-hal yang diputuskan server: `user_id`, `display_no`/display ID, `created_at`, `updated_at`, `deleted_at`. [PRD §16.9A]
5. `request_id` adalah UUID operasi dan **terpisah** dari UUID grup dan item. Ia tidak menjadi bagian draft; ia menempel pada operasi simpan (lihat §1.4). [PRD §5 Idempotensi; §16.9A]

### 1.2 Bentuk draft

```js
{
  id: "UUID-grup-dari-client",      // [DISEPAKATI KEP-09] — lihat catatan di bawah
  type: "income" | "expense",
  totalAmount: 300000,
  transactionDate: "YYYY-MM-DD",
  title: "Pengeluaran",
  notes: null,
  items: [
    {
      id: "UUID-item-dari-client",
      description: "Bensin",
      amount: 150000,
      category: "Transportasi"
    }
  ]
}
```

Selain `id` tingkat grup, bentuk ini sama dengan PRD §16.9A.

**Catatan celah PRD (KEP-09).** PRD §11.3 butir 22 menyatakan UUID *grup* dan *item* dibuat client dan dipertahankan saat retry. Contoh draft di §16.9A hanya memuat `id` pada item. Agar UUID grup stabil saat retry dan ikut dalam hash payload, diusulkan menambahkan `id` di tingkat grup. Ini penambahan yang tidak merusak bentuk PRD, tetapi tetap perubahan kontrak dan memerlukan persetujuan Anggota 1 dan 3.

### 1.3 Tidak boleh ada di draft

`userId` / `user_id`, `displayNo`, `displayId`, `requestId`, `createdAt`, `updatedAt`, `deletedAt`, `unallocatedAmount`, status validasi, dan nomor sementara untuk preview. Nomor sementara (SI-10) hanyalah indeks tampilan milik UI dan tidak masuk draft. [PRD §16.9A; SI-10]

### 1.4 Amplop operasi simpan

```js
{
  requestId: "UUID-operasi",   // dibuat client satu kali per tindakan logis
  draft: { ...draft }
}
```

- `requestId` dibuat satu kali per tindakan logis dan dipertahankan sampai hasil operasi diketahui. [PRD §11.3 butir 22]
- Nama parameter RPC final (`p_*`) dan bentuk payload JSONB ditetapkan Anggota 3. Dokumen ini hanya menetapkan **isi** payload, bukan nama parameternya. [DISEPAKATI KEP-10]

### 1.5 Kontrak Strategy

`TransactionInputStrategy.createDraft(input)` adalah satu-satunya kontrak polimorfik. Kelas dasar melempar error jika belum diimplementasikan. [PRD §11.2]

| Strategi | Bentuk `input` | Catatan |
|---|---|---|
| `SmartInputStrategy` | `{ text: string, today?: "YYYY-MM-DD" }` | `today` opsional untuk pengujian; default tanggal Asia/Jakarta dari `shared/utils/date.js`. [DISEPAKATI KEP-03] |
| `ManualInputStrategy` | `{ type, totalAmount, transactionDate, title, notes?, category?, details?: [{ description, amount, category }] }` | `category` hanya dipakai bila `details` kosong (MF-2). Format nilai nominal dari form (angka atau string) belum ditetapkan. [DISEPAKATI KEP-02] |

Hasil `createDraft`:

```js
{ ok: true,  draft: { ... } }
{ ok: false, errors: [ { code, field, ... } ] }
```

Kegagalan input pengguna adalah kejadian normal, bukan exception. Exception dipakai untuk pelanggaran kontrak pemrograman (misalnya method abstrak belum diimplementasikan). [DISEPAKATI KEP-01]

**Pembuatan UUID.** ID dibuat melalui generator yang dapat diinjeksi (default `crypto.randomUUID`) agar unit test deterministik dan modul tetap bebas DOM. ID yang sudah dibuat tidak diganti saat draft diedit, sehingga retry tetap stabil. [DISEPAKATI KEP-09]

---

## 2. Nama property dan tipe data

### 2.1 Draft (grup)

| Property | Tipe JS | Wajib | Aturan |
|---|---|---|---|
| `id` | `string` (UUID) | ya | [DISEPAKATI KEP-09] |
| `type` | `"income"` \| `"expense"` | ya | Tidak dapat diubah setelah dibuat. [PRD TX-10] |
| `totalAmount` | `number` (safe integer) | ya | 1 .. `Number.MAX_SAFE_INTEGER`. [PRD §11.3 butir 7] |
| `transactionDate` | `string` `YYYY-MM-DD` | ya | Lihat §6. |
| `title` | `string` | ya | Ternormalisasi, 1–100 code point. |
| `notes` | `string` \| `null` | ya (nilai boleh `null`) | `null` atau 1–500 code point; whitespace-only menjadi `null`. |
| `items` | `Array<DraftItem>` | ya (boleh `[]`) | Urutan array dipertahankan karena memengaruhi urutan alokasi `display_no`. [PRD §11.3 butir 21] |

### 2.2 DraftItem

| Property | Tipe JS | Wajib | Aturan |
|---|---|---|---|
| `id` | `string` (UUID) | ya | Dibuat client; unik dalam draft. |
| `description` | `string` | ya | Ternormalisasi, 1–100 code point. |
| `amount` | `number` (safe integer) | ya | 1 .. `Number.MAX_SAFE_INTEGER`. |
| `category` | `string` | ya | Anggota daftar kategori sesuai `type` grup. |

### 2.3 Konvensi penamaan

- Seluruh kode JavaScript dan draft memakai **camelCase**. Database memakai **snake_case**. Pemetaan dilakukan **hanya** di `SupabaseService` (milik Anggota 3). Modul `shared/` tidak pernah melihat snake_case. [TURUNAN dari PRD §11.1 dan §16.9C; detail pemetaan di §9]
- Nilai enum `type` memakai bahasa Inggris (`income`/`expense`) sesuai database. Label tampilan "Pemasukan"/"Pengeluaran" adalah urusan UI. [PRD §11.3 butir 7]

---

## 3. Struktur transaction group dan transaction items

### 3.1 Dua konsep yang dibedakan

| Konsep | Wujud | Boleh tidak valid? | Dipakai untuk |
|---|---|---|---|
| **Draft** | Data polos (§1–2) | Ya | Input, preview, edit sebelum simpan |
| **Domain object** (`TransactionGroup`, `TransactionItem`) | Instance class dengan field privat `#` | **Tidak** — invarian selalu terjaga | Data yang sudah tersimpan, dan operasi sesudah simpan |

Draft menjadi `TransactionGroup` hanya jika lolos validator. Sebaliknya, `TransactionGroup` dapat diubah menjadi draft kembali. [DISEPAKATI KEP-05]

### 3.2 Composition

`TransactionGroup` **memiliki** koleksi `TransactionItem` dan menjadi satu-satunya pengendali penambahan, perubahan, dan penghapusan item. Kode luar tidak dapat mengubah koleksi itu secara langsung. [PRD §11.2 Encapsulation, Composition]

### 3.3 Read model (data dari database)

Dipakai untuk membuat `TransactionGroup` dari hasil baca Supabase. Bentuk ini sudah camelCase karena pemetaan dilakukan `SupabaseService`.

| Property | Tipe | Keterangan |
|---|---|---|
| `id` | `string` (UUID) | Primary key. |
| `displayNo` | `number` (integer > 0) | Dari database; tidak pernah dibuat JavaScript. Format tampilan `TRX-001`, `id_001`. [PRD §5 ID tampilan] |
| `type`, `totalAmount`, `transactionDate`, `title`, `notes` | seperti draft | |
| `createdAt`, `updatedAt` | `string` (ISO timestamp) | Hanya untuk tampilan; tidak dipakai dalam aturan bisnis. |
| `items[]` | `Array` | Hanya **item aktif**. Tiap item: `id`, `displayNo`, `description`, `amount`, `category`, `createdAt`, `updatedAt`. |

Catatan penting: kebijakan RLS hanya mengizinkan client membaca grup aktif dan item aktif pada grup aktif. [PRD §11.3 butir 30] Akibatnya, **model domain di frontend tidak pernah memegang data terhapus**, dan `deletedAt` tidak dimodelkan pada v1.0. Snapshot hasil replay idempotensi adalah **gambar historis**, bukan keadaan terkini. [PRD §11.3 butir 25] Persetujuan Anggota 3 diperlukan atas bentuk read model dan urutan item (usulan: `displayNo` naik). [DISEPAKATI KEP-13]

### 3.4 Invarian `TransactionGroup`

| ID | Invarian | Sumber |
|---|---|---|
| I-1 | `totalAmount` safe integer pada 1..MAX | PRD |
| I-2 | Σ `amount` item aktif ≤ `totalAmount` | PRD §7.3 |
| I-3 | `type` tidak berubah setelah dibuat | PRD TX-10 |
| I-4 | Setiap `category` item ∈ kategori untuk `type` grup | PRD §8 |
| I-5 | `id` item unik dalam grup | TURUNAN |
| I-6 | Grup boleh memiliki nol item aktif | PRD TX-4, SI-7 |
| I-7 | `displayNo` dan `id` tidak berubah setelah dibuat | PRD TX-8 |

### 3.5 Nilai turunan (dihitung, tidak disimpan)

- `unallocatedAmount = totalAmount − Σ item aktif`. [PRD §5 Unallocated Amount]
- `displayId`: `"TRX-" + displayNo` (grup) dan `"id_" + displayNo` (item), minimal 3 digit; padding hanya untuk tampilan. Input `id_5`, `id_005`, `ID_5` dibaca sebagai nomor 5. [PRD §11.3, Format ID tampilan]

---

## 4. Aturan nominal dan total transaksi

| ID | Aturan | Sumber |
|---|---|---|
| N-1 | Nominal grup dan item: Rupiah integer, `typeof === "number"`, `Number.isSafeInteger()`, rentang **1 .. `Number.MAX_SAFE_INTEGER`** (9.007.199.254.740.991). Saldo awal: 0 .. MAX. | PRD §5, §5.1, §11.3 butir 7 |
| N-2 | Tidak ada string, desimal, `NaN`, `Infinity`, atau `BigInt`. `Number` dan `BigInt` tidak dicampur. | PRD §5, §5.1 |
| N-3 | **Nominal grup adalah satu-satunya nilai** untuk saldo, dashboard, dan laporan. Item hanya rincian dan tidak dijumlahkan lagi ke saldo. | PRD §10, §7.7 |
| N-4 | Σ nominal item aktif ≤ nominal grup. Selisihnya adalah Unallocated Amount dan tidak boleh negatif. | PRD §7.3 |
| N-5 | Penghapusan item mengembalikan nominalnya ke Unallocated; **nominal grup tidak berubah**. | PRD TX-3 |
| N-6 | Menambah atau mengubah item **tidak mengubah** nominal grup. | PRD TX-7, TX-8 |
| N-7 | Mengubah nominal grup ditolak jika lebih kecil daripada Σ item aktif. | PRD TX-5 |
| N-8 | Pelanggaran batas aman, termasuk agregat (total pemasukan aktif, total pengeluaran aktif, |saldo aktual|), dihentikan dengan `amount_out_of_range`. Tidak ada pembulatan diam-diam. | PRD §10.1 |
| N-9 | Hasil parser harus integer persis. Hasil non-integer atau di atas MAX ditolak **sebelum** konversi yang tidak aman. | PRD SI-6, skenario 96 |
| N-10 | **Tanpa double counting:** untuk setiap rekap kategori, Σ (item per kategori + Unallocated pada kategori fallback) harus sama dengan Σ `totalAmount` grup aktif. Ini menjadi invarian uji untuk `FinancialCalculator`. | PRD §7.7, skenario 22 |
| N-11 | Parser nominal hanya mengenali awalan `Rp` dan satuan `k`, `rb`, `ribu`, `jt`, `juta` (tanpa `m` atau `miliar`). Titik bersama satuan (`2.500k`, `1.5jt`), angka berawalan nol (`Rp0300`, `007k`), spasi di dalam token, dan pecahan Rupiah ditolak sebagai ambigu atau tidak valid. | PRD SI-4, SI-7 |

**Cara menghitung tanpa overflow (N-4).** Jumlah item tidak dijumlahkan langsung, karena beberapa nilai safe integer dapat menghasilkan hasil tidak aman. Gunakan sisa yang berkurang:

```text
remaining = totalAmount          // safe, ≥ 1
untuk setiap item aktif:
    jika item.amount > remaining → melebihi (hitung selisih tanpa menjumlah ulang)
    remaining = remaining − item.amount     // selalu safe dan ≥ 0
unallocatedAmount = remaining
```

Jika selisih kelebihan (`excessAmount`) sendiri tidak aman, perhitungan berhenti dengan `amount_out_of_range`. [TURUNAN dari PRD §10.1]

**Perhitungan saldo.** Mengikuti PRD §10.1 langkah 1–5 apa adanya (pemeriksaan overflow sebelum penjumlahan). Detail implementasi ada di BL-06.

---

## 5. Aturan kategori dan tipe transaksi

| ID | Aturan | Sumber |
|---|---|---|
| K-1 | `type` hanya `income` atau `expense`. | PRD §16.9D |
| K-2 | Kategori **expense** (8): Makanan, Transportasi, Hiburan, Kebutuhan Pribadi, Pendidikan, Kesehatan, Tagihan, Belum Dikategorikan. Kategori **income** (6): Gaji, Bonus, Hadiah, Bisnis, Investasi, Lainnya. | PRD §8 |
| K-3 | Kategori item harus anggota daftar untuk `type` grupnya. Pencocokan **persis** (string sama, termasuk huruf besar-kecil). Tidak ada pencocokan longgar. | PRD §8; TURUNAN untuk "persis" |
| K-4 | Fallback Smart Input: expense → `Belum Dikategorikan`; income → `Lainnya`. | PRD SI-9 |
| K-5 | Pencarian kategori lewat kamus kata kunci **sadar jenis**: hasil kamus dipakai hanya jika kategorinya berlaku untuk `type` grup; jika tidak, pakai fallback. Contoh: `pengeluaran 100k gaji` tidak boleh menghasilkan kategori `Gaji` pada grup expense. | [DISEPAKATI KEP-14] |
| K-6 | Sisa yang belum dirinci masuk laporan sebagai `Belum Dikategorikan` (expense) atau `Lainnya` (income). Sisa ini **bukan item**. | PRD §7.7 |
| K-7 | Grup tidak memiliki kategori sendiri. Field "kategori" pada Manual Form hanya menentukan kategori item otomatis ketika tidak ada rincian. | PRD MF-1, MF-2, §16.9A |
| K-8 | Pilihan kategori di UI dibatasi sesuai jenis transaksi. | PRD MF-5 |
| K-9 | Daftar kategori dan kamus kata kunci bersifat modular dan dapat diperluas tanpa mengubah mekanisme `TransactionParser`. Lokasi file belum ada di struktur PRD §11.4. | PRD §8; lokasi [DISEPAKATI KEP-15] |

Database adalah otoritas akhir kategori melalui tabel `categories` dan trigger. Daftar di `shared/` adalah salinan untuk umpan balik cepat, sehingga **perubahan kategori harus dilakukan di kedua tempat** dan diuji dengan fixture bersama (§9.3).

---

## 6. Aturan tanggal transaksi

| ID | Aturan | Sumber |
|---|---|---|
| D-1 | Di batas UI dan service, tanggal berupa string `YYYY-MM-DD`; di PostgreSQL bertipe `DATE`. | PRD §16.9D |
| D-2 | Harus tanggal kalender nyata (`2026-02-30` ditolak). Pemeriksaan dilakukan pada komponen tahun-bulan-hari, bukan lewat pembulatan otomatis `Date`. Tahun minimum `0001`: tahun `0000` ditolak karena PostgreSQL tidak menerimanya, dan hasil operasi tanggal di luar `0001`–`9999` ditolak. | TURUNAN |
| D-3 | Tanggal default Smart Input = hari ini menurut **Asia/Jakarta**, bukan UTC dan bukan zona waktu perangkat. | PRD SI-8, §5 |
| D-4 | `transactionDate ≤ hari ini (Asia/Jakarta)`; masa depan ditolak. | PRD §5, SET-9, skenario 87 |
| D-5 | `transactionDate ≥ trackingStartDate` milik pengguna; sebelumnya ditolak. | PRD §5, SET-9, skenario 88 |
| D-6 | Validator tidak membaca jam sendiri. Konteks diberikan pemanggil: `{ today, trackingStartDate }`. Ini membuat validator murni dan mudah diuji. | [DISEPAKATI KEP-03] |
| D-7 | Perbandingan tanggal memakai perbandingan string ISO (`"2026-12-14" <= "2026-12-14"`), bukan `new Date("YYYY-MM-DD")`, yang rawan bergeser karena zona waktu. | TURUNAN |
| D-8 | **Database adalah otoritas.** Pemeriksaan di JavaScript hanya untuk umpan balik cepat; jam perangkat dapat berbeda dari jam server. Jika keduanya berbeda, hasil database yang berlaku. | PRD §11.3 butir 11 |
| D-9 | Setelah simpan, tanggal grup tidak berubah (lihat O-8). | [DISEPAKATI KEP-06] |

`tracking_start_date` dan `opening_balance` diatur oleh `update_profile_settings` (SET-1..SET-10). `UserProfile` (BL-02) hanya menyimpan dan menyajikan nilai itu; aturan perubahannya tetap di database.

---

## 7. Aturan validasi

### 7.1 Normalisasi teks

Urutan **wajib** (sama di JavaScript dan PostgreSQL): [PRD §5 Validasi teks; §11.3 butir 8]

1. Normalisasi Unicode **NFC**.
2. Buang spasi U+0020 di tepi.
3. Lipat spasi U+0020 berurutan menjadi satu.
4. Tolak karakter kontrol.
5. Hitung panjang dengan **code point**: `Array.from(text).length`.
6. Tolak jika kosong atau hanya berisi spasi (teks wajib). Untuk `notes`, teks kosong/whitespace-only menjadi `null`. [PRD skenario 102]

| Field | Batas |
|---|---|
| `title`, `description` | 1–100 code point |
| `notes` | `null` atau 1–500 code point |
| `displayName` | `null` atau 1–50 code point |

Contoh: `"Makan   siang"` → `"Makan siang"`. [PRD skenario 99]

Dua hal yang belum dijelaskan PRD dan memengaruhi paritas dengan database: (a) definisi tepat "karakter kontrak" (disepakati: Unicode kategori `Cc`, yaitu U+0000–U+001F dan U+007F–U+009F, sehingga tab dan baris baru pada `notes` ikut ditolak), dan (b) apakah spasi Unicode lain seperti NBSP ikut di-trim. Keputusan: ikuti PRD secara harfiah, yaitu hanya U+0020 yang dibuang dan dilipat. [DISEPAKATI KEP-12, KEP-07]

### 7.2 Hasil validasi

`TransactionValidator.validate(draft, context)` mengembalikan:

```js
{
  status: "VALID" | "VALID_WITH_REMAINDER" | "INVALID",
  totalAmount: 300000,
  itemsTotal: 250000,
  unallocatedAmount: 50000,   // null bila tidak dapat dihitung / melebihi
  excessAmount: 0,            // > 0 hanya bila Σ item melebihi nominal grup
  errors: [ { code, field, ... } ],
  normalizedDraft: { ... }    // salinan draft yang sudah dinormalisasi
}
```

| Status | Kondisi | Boleh disimpan |
|---|---|---|
| `VALID` | Σ item aktif = nominal grup | ya |
| `VALID_WITH_REMAINDER` | Σ item aktif < nominal grup | ya; sisa ditampilkan |
| `INVALID` | Σ item aktif > nominal grup, atau pelanggaran aturan lain | **tidak** |

Status dan perilakunya bersumber dari PRD §7.3. Nama enum, `normalizedDraft`, dan field hasil adalah **keputusan bersama** [DISEPAKATI KEP-04]. Hanya `normalizedDraft` yang boleh dikirim ke simpan, agar yang divalidasi sama dengan yang disimpan.

### 7.3 Aturan validasi

| ID | Aturan | Sumber |
|---|---|---|
| V-1 | Satu validator dipakai oleh Smart Input dan Manual Form. | PRD MF-4 |
| V-2 | Aturan yang sama divalidasi ulang di database; validasi JavaScript **tidak boleh lebih longgar** dari database. | PRD §7.3 butir 6 |
| V-3 | `items` boleh kosong. | PRD SI-2, §7.3 |
| V-4 | ID grup dan item berformat UUID; ID item unik dalam draft. | TURUNAN |
| V-5 | Draft yang memuat `userId`, `displayNo`, atau `requestId` ditolak (`forbidden_field`), agar tidak ada yang menyusupkan identitas atau nomor dari browser. | [DISEPAKATI KEP-04] |
| V-6 | Validator murni: tanpa DOM, tanpa jam internal, tanpa akses Supabase. | PRD §11.1 |
| V-7 | Batas jumlah item per grup tidak disebut PRD. Sampai diputuskan, domain **tidak** memberlakukan batas. | [DISEPAKATI KEP-16] |

### 7.4 Kode error

Kode di bawah dibagi dua. Tanda **PRD** berarti sudah tercantum di PRD §21 butir 14; lainnya telah disepakati bersama kode error database (kode yang ditambahkan pada v1.0 dicatat di §12).

| Kode | Kondisi | Status |
|---|---|---|
| `amount_out_of_range` | Nominal/agregat bukan safe integer atau lebih dari MAX | PRD |
| `idempotency_conflict`, `id_conflict` | Konflik idempotensi / UUID (database) | PRD |
| `opening_balance_confirmation_required` | Tanggal mulai dimundurkan tanpa konfirmasi (database) | PRD |
| `deleted`, `already_deleted`, `not_found` | Status hasil penghapusan (database) | PRD |
| `amount_invalid` | Bukan number, bukan integer, atau < 1 | DISEPAKATI |
| `type_invalid` | `type` bukan `income`/`expense` | DISEPAKATI |
| `category_invalid` | Kategori tidak ada pada daftar jenis grup | DISEPAKATI |
| `date_invalid` | Format salah atau bukan tanggal nyata | DISEPAKATI |
| `date_in_future` | Tanggal setelah hari ini | DISEPAKATI |
| `date_before_tracking_start` | Tanggal sebelum tanggal mulai pencatatan | DISEPAKATI |
| `text_empty` | Teks wajib kosong, hanya spasi, `null`, atau bukan string | DISEPAKATI |
| `text_too_long` | Melebihi batas code point | DISEPAKATI |
| `text_control_character` | Mengandung karakter kontrol | DISEPAKATI |
| `items_exceed_total` | Σ item aktif melebihi nominal grup; membawa `excessAmount` | DISEPAKATI |
| `duplicate_item_id`, `id_invalid` | UUID duplikat/salah format | DISEPAKATI |
| `forbidden_field` | Draft memuat field terlarang | DISEPAKATI |
| `item_invalid` | Payload item bukan objek | DISEPAKATI |
| `display_no_invalid` | `displayNo` bukan safe integer positif | DISEPAKATI |
| `timestamp_invalid` | `createdAt` atau `updatedAt` kosong atau bukan string | DISEPAKATI |
| `group_invalid` | Payload grup bukan objek, atau `items` bukan array | DISEPAKATI |
| `profile_invalid` | Payload profil bukan objek | DISEPAKATI |

Bentuk entri: `{ code: string, field: string, ... }`, dengan `field` berupa jalur seperti `"items[2].amount"`. Validator hanya menghasilkan **kode dan parameter**; teks pesan berbahasa Indonesia dipetakan oleh frontend. [DISEPAKATI KEP-04] Entri boleh memuat `reason` (petunjuk teks singkat, opsional) selain parameter seperti `maxLength` dan `actualLength`; frontend boleh mengabaikan `reason` dan tetap memetakan pesan dari `code`.

---

## 8. Aturan penambahan, pengubahan, dan penghapusan item

Aturan berlaku pada dua konteks yang berbeda. Perbedaannya penting untuk UI.

### 8.1 Pada draft (sebelum simpan, hanya di memori client)

| ID | Aturan |
|---|---|
| O-1 | Pengguna boleh mengedit judul, deskripsi, nominal, dan kategori di preview sebelum konfirmasi. [PRD §7.3] |
| O-2 | Draft boleh sementara `INVALID` selama diedit. Setiap perubahan memicu validasi ulang; tombol simpan terblokir selama `INVALID`. |
| O-3 | Menghapus item dari draft berarti **membuang baris dari array** (belum ada yang tersimpan, jadi tidak ada soft delete). Unallocated dihitung ulang oleh validator. |
| O-4 | Angka turunan (Σ item, Unallocated, selisih) **selalu diambil dari hasil validator**, tidak dihitung ulang di controller atau UI. [PRD §16.9B] |

Penempatan fungsi bantu edit draft (tambah/ubah/buang item) belum diputuskan. [DISEPAKATI KEP-05]

### 8.2 Pada data tersimpan (melalui RPC)

Operasi ditolak jika melanggar aturan; tidak ada keadaan "sementara invalid".

| ID | Operasi (wrapper PRD §11.5) | Aturan | Hasil bila gagal |
|---|---|---|---|
| O-5 | Tambah item — `add_item` | Grup harus aktif. `amount ≤ unallocatedAmount`. Kategori sesuai `type` grup. UUID item dibuat client. `displayNo` dari database. Idempoten dengan `requestId`. [PRD TX-7, TX-11] | Ditolak; grup terhapus ditolak |
| O-6 | Ubah item — `update_item` | Item dan grup harus aktif. Boleh mengubah `description`, `amount`, `category`. Nominal baru memenuhi: `Σ item lain + nominal baru ≤ totalAmount`. UUID dan `displayNo` tidak berubah; nominal grup tidak berubah. [PRD TX-2, TX-8] | Ditolak jika melebihi atau kategori tidak cocok |
| O-7 | Hapus item — `delete_item` | Soft delete; `deleted_at` terisi. Nominal grup tetap; Unallocated bertambah. Menghapus semua item tidak menghapus grup. [PRD TX-3, TX-4] | `deleted` / `already_deleted` / `not_found` [PRD TX-12] |
| O-8 | Ubah nominal grup — `update_group_total` | `totalAmount baru ≥ Σ item aktif`; masih dalam batas aman termasuk agregat. [PRD TX-5] | Ditolak; `amount_out_of_range` bila melampaui batas |
| O-9 | Hapus grup — `delete_group` | Grup dan seluruh item aktif ditandai terhapus secara atomik; tidak ada restore. [PRD TX-6] | `deleted` / `already_deleted` / `not_found` |
| O-10 | Simpan grup — `save_transaction_group` | Grup dan seluruh item disimpan atomik; tidak ada data parsial. Idempoten dengan `requestId`. [PRD §5 Konsistensi, TX-11] | `idempotency_conflict`, `id_conflict`, `amount_out_of_range`, pelanggaran aturan |

Aturan umum untuk semua operasi tersimpan:

- Objek terhapus tidak dapat diedit dan tidak dapat ditambah itemnya. [PRD TX-13, skenario 56]
- ID yang tidak ada atau milik pengguna lain menghasilkan `not_found` tanpa membocorkan keberadaannya. [PRD TX-12, skenario 35]
- `display_no` tidak berubah dan tidak dipakai ulang. [PRD TX-8]

**Hal yang diturunkan dari daftar RPC (perlu konfirmasi).** PRD hanya menyediakan `update_group_total` untuk mengubah grup tersimpan, dan TX-* hanya membahas edit item dan nominal grup. Karena itu, **judul, catatan, dan tanggal grup tidak dapat diubah setelah disimpan pada v1.0**. Salah jenis diperbaiki dengan menghapus dan membuat ulang grup. Ini perlu dikonfirmasi karena memengaruhi layar edit Anggota 1. [DISEPAKATI KEP-06]

**Manual Form tanpa rincian.** Sistem membuat satu item dengan `description` dari judul, `amount` = nominal grup, dan `category` pilihan pengguna. Pada Smart Input header saja (misalnya `pemasukan 5jt`), `items` **kosong** dan seluruh nominal menjadi Unallocated. Perbedaan perilaku ini bersumber dari PRD §5 (Item transaksi) dan SI-2/SI-12. [PRD]

---

## 9. Hubungan model domain dan database

### 9.1 Pemetaan nama

| Domain / draft (camelCase) | Database (snake_case) | Catatan |
|---|---|---|
| `id` (grup) | `transaction_groups.id` | [DISEPAKATI KEP-09] |
| `type` | `type` | `income`/`expense` |
| `totalAmount` | `total_amount` | BIGINT |
| `transactionDate` | `transaction_date` | DATE |
| `title`, `notes` | `title`, `notes` | `notes` boleh NULL |
| `items[].id` | `transaction_items.id` | UUID dari client |
| `items[].description`, `amount`, `category` | `description`, `amount`, `category` | |
| `requestId` | `request_id` | Hanya di idempotensi |
| `displayNo` | `display_no` | **Hanya dibaca**, tidak pernah dikirim |
| — | `user_id` | **Tidak pernah dikirim**; dari `auth.uid()` |
| `createdAt`, `updatedAt` | `created_at`, `updated_at` | Hanya dibaca |

Pemetaan dilakukan oleh `SupabaseService`. Nama parameter RPC dan bentuk respons ditetapkan Anggota 3. [DISEPAKATI KEP-10, KEP-11]

### 9.2 Pembagian tanggung jawab

| Aturan | JavaScript (`shared/`) | Database |
|---|---|---|
| Format nominal, batas aman | umpan balik cepat | **otoritas** (CHECK, `numeric`) |
| Normalisasi dan panjang teks | umpan balik cepat | **otoritas** |
| Kategori cocok jenis | umpan balik cepat | **otoritas** (trigger) |
| Tanggal dalam rentang | umpan balik cepat | **otoritas** (fungsi inti) |
| Σ item ≤ nominal grup | umpan balik cepat | **otoritas** (dengan penguncian) |
| Parsing teks Smart Input, saran kategori, preview | **hanya JS** | — |
| `display_no`, counter, soft delete, idempotensi, hash payload, RLS | — | **hanya database** |
| Agregat seluruh data (pemasukan, pengeluaran, saldo) | memeriksa nilai yang diterima dengan `Number.isSafeInteger()` | **otoritas** (`numeric`) |

Prinsip: tidak boleh ada aturan bisnis yang hanya ada di satu sisi bila sisi lain juga dapat melanggarnya. JavaScript tidak mengandalkan hasil validasinya sendiri sebagai jaminan integritas. [PRD §13, §16.9D]

### 9.3 Paritas JavaScript dan database

- Nilai BIGINT dari Supabase diterima sebagai `number`. Setiap nilai diperiksa `Number.isSafeInteger()`; jika gagal, perhitungan berhenti dengan `amount_out_of_range`. [PRD §5.1]
- Tanggal tetap string dari dan ke database; JavaScript tidak mengubahnya menjadi `Date` untuk disimpan.
- Hash idempotensi dihitung database dari payload kanonis (tanpa `display_no` dan timestamp). JavaScript hanya wajib mengirim **teks ternormalisasi** dan **urutan item yang tetap**. [PRD §11.3 butir 21; skenario 49]
- Fixture batas bersama (Lampiran B) dipakai oleh unit test JavaScript dan pengujian database agar hasil kedua sisi dapat dibandingkan. [DISEPAKATI KEP-17]
- Sumber agregat untuk dashboard dan laporan (dihitung database atau dijumlahkan JavaScript dari data yang dibaca) memengaruhi bentuk input `FinancialCalculator` (BL-06) dan perlu diputuskan sebelum Phase 5. [DISEPAKATI KEP-18]

---

## 10. Contoh payload

UUID pada contoh hanya ilustrasi.

### 10.1 Smart Input, rincian pas (VALID)

Input: `pengeluaran 300k; 150k bensin; 100k makan; 50k nonton`

```json
{
  "id": "b2f4a6c8-1e3d-4b5f-8a7c-9d0e1f2a3b4c",
  "type": "expense",
  "totalAmount": 300000,
  "transactionDate": "2026-12-14",
  "title": "Pengeluaran",
  "notes": null,
  "items": [
    { "id": "a7d2e4b0-5c1f-4e88-8b3a-6f9d1c2e7a40", "description": "bensin", "amount": 150000, "category": "Transportasi" },
    { "id": "c91b6f3e-2d0a-4a57-b4e8-13f5a8d0c6b2", "description": "makan", "amount": 100000, "category": "Makanan" },
    { "id": "5e08d7a1-9b34-4f26-a1c7-d82e40b9f3c5", "description": "nonton", "amount": 50000, "category": "Hiburan" }
  ]
}
```

Hasil validasi:

```json
{
  "status": "VALID",
  "totalAmount": 300000,
  "itemsTotal": 300000,
  "unallocatedAmount": 0,
  "excessAmount": 0,
  "errors": []
}
```

Kapitalisasi `description` ("bensin" atau "Bensin") belum diputuskan. [DISEPAKATI KEP-19]

### 10.2 Rincian kurang (VALID_WITH_REMAINDER)

Input: `pengeluaran 300k; 150k bensin; 100k makan`

```json
{
  "status": "VALID_WITH_REMAINDER",
  "totalAmount": 300000,
  "itemsTotal": 250000,
  "unallocatedAmount": 50000,
  "excessAmount": 0,
  "errors": []
}
```

### 10.3 Rincian berlebih (INVALID)

Input: `pengeluaran 300k; 150k bensin; 100k makan; 100k nonton`

```json
{
  "status": "INVALID",
  "totalAmount": 300000,
  "itemsTotal": 350000,
  "unallocatedAmount": null,
  "excessAmount": 50000,
  "errors": [
    { "code": "items_exceed_total", "field": "items", "excessAmount": 50000 }
  ]
}
```

### 10.4 Format satu baris dan header saja

`pengeluaran 25k makan siang` → satu grup, satu item bernominal sama, judul dari deskripsi item:

```json
{
  "id": "b2f4a6c8-1e3d-4b5f-8a7c-9d0e1f2a3b4c",
  "type": "expense",
  "totalAmount": 25000,
  "transactionDate": "2026-12-14",
  "title": "Makan siang",
  "notes": null,
  "items": [
    { "id": "a7d2e4b0-5c1f-4e88-8b3a-6f9d1c2e7a40", "description": "makan siang", "amount": 25000, "category": "Makanan" }
  ]
}
```

`pemasukan 5jt` → judul `Pemasukan`, `items` kosong, seluruhnya Unallocated (dilaporkan pada kategori `Lainnya`):

```json
{
  "id": "b2f4a6c8-1e3d-4b5f-8a7c-9d0e1f2a3b4c",
  "type": "income",
  "totalAmount": 5000000,
  "transactionDate": "2026-12-14",
  "title": "Pemasukan",
  "notes": null,
  "items": []
}
```

### 10.5 Manual Form tanpa rincian

Hasil `ManualInputStrategy` untuk jenis pengeluaran, Rp75.000, judul "Isi pulsa", kategori Tagihan, tanpa rincian:

```json
{
  "id": "b2f4a6c8-1e3d-4b5f-8a7c-9d0e1f2a3b4c",
  "type": "expense",
  "totalAmount": 75000,
  "transactionDate": "2026-12-14",
  "title": "Isi pulsa",
  "notes": null,
  "items": [
    { "id": "a7d2e4b0-5c1f-4e88-8b3a-6f9d1c2e7a40", "description": "Isi pulsa", "amount": 75000, "category": "Tagihan" }
  ]
}
```

### 10.6 Amplop operasi simpan

```json
{
  "requestId": "0d9c8b7a-6f5e-4d3c-a2b1-0f9e8d7c6b5a",
  "draft": {
    "id": "b2f4a6c8-1e3d-4b5f-8a7c-9d0e1f2a3b4c",
    "type": "expense",
    "totalAmount": 300000,
    "transactionDate": "2026-12-14",
    "title": "Pengeluaran",
    "notes": null,
    "items": [
      { "id": "a7d2e4b0-5c1f-4e88-8b3a-6f9d1c2e7a40", "description": "bensin", "amount": 150000, "category": "Transportasi" },
      { "id": "c91b6f3e-2d0a-4a57-b4e8-13f5a8d0c6b2", "description": "makan", "amount": 100000, "category": "Makanan" },
      { "id": "5e08d7a1-9b34-4f26-a1c7-d82e40b9f3c5", "description": "nonton", "amount": 50000, "category": "Hiburan" }
    ]
  }
}
```

### 10.7 Respons simpan (usulan bentuk; ditetapkan Anggota 3)

PRD §16.9D hanya menyatakan respons memuat UUID, display ID, dan snapshot hasil operasi. Bentuk di bawah adalah usulan agar domain dapat langsung membentuk `TransactionGroup`. [DISEPAKATI KEP-11]

```json
{
  "id": "b2f4a6c8-1e3d-4b5f-8a7c-9d0e1f2a3b4c",
  "displayNo": 14,
  "type": "expense",
  "totalAmount": 300000,
  "transactionDate": "2026-12-14",
  "title": "Pengeluaran",
  "notes": null,
  "items": [
    { "id": "a7d2e4b0-5c1f-4e88-8b3a-6f9d1c2e7a40", "displayNo": 41, "description": "bensin", "amount": 150000, "category": "Transportasi" },
    { "id": "c91b6f3e-2d0a-4a57-b4e8-13f5a8d0c6b2", "displayNo": 42, "description": "makan", "amount": 100000, "category": "Makanan" },
    { "id": "5e08d7a1-9b34-4f26-a1c7-d82e40b9f3c5", "displayNo": 43, "description": "nonton", "amount": 50000, "category": "Hiburan" }
  ]
}
```

Tampilan: grup `TRX-014`, item `id_041`, `id_042`, `id_043`. [PRD §7.2]

### 10.8 Keadaan setelah item "bensin" dihapus

Hasil baca berikutnya hanya memuat item aktif. Nominal grup tetap; Unallocated dihitung = 300.000 − 150.000 = **150.000**. [PRD §7.5 Contoh]

```json
{
  "id": "b2f4a6c8-1e3d-4b5f-8a7c-9d0e1f2a3b4c",
  "displayNo": 14,
  "type": "expense",
  "totalAmount": 300000,
  "transactionDate": "2026-12-14",
  "title": "Pengeluaran",
  "notes": null,
  "items": [
    { "id": "c91b6f3e-2d0a-4a57-b4e8-13f5a8d0c6b2", "displayNo": 42, "description": "makan", "amount": 100000, "category": "Makanan" },
    { "id": "5e08d7a1-9b34-4f26-a1c7-d82e40b9f3c5", "displayNo": 43, "description": "nonton", "amount": 50000, "category": "Hiburan" }
  ]
}
```

### 10.9 Contoh input yang ditolak saat membentuk draft

| Input | Alasan | Sumber |
|---|---|---|
| `pengeluaran 300` | Angka tanpa satuan dan tanpa `Rp` | PRD SI-5 |
| `pengeluaran abc` | Nominal tidak valid | PRD skenario 7 |
| `pengeluaran 300k; pemasukan 100k` | Dua header | PRD SI-7 |
| `pengeluaran 100k bensin; 50k makan` | Header berdeskripsi disertai rincian lain (ambigu) | PRD SI-12 |
| `pengeluaran 300k; bensin` | Segmen rincian tanpa nominal | PRD SI-3 |
| `pengeluaran 99999999999999999999k` | Di luar batas aman; ditolak sebelum konversi | PRD skenario 96 |
| `pengeluaran 2.500k` | Titik bersama satuan ambigu (2,5 juta atau 2.500) | PRD SI-7 |
| `pengeluaran 5m` | Satuan tidak didukung | PRD SI-4 |

Kode error parser difinalkan pada BL-04.

---

## 11. Hal yang memerlukan persetujuan anggota lain

Seluruh butir di bawah telah disetujui sesuai rekomendasi Anggota 2 pada versi 1.0 (lihat §11.4). Perubahan berikutnya memerlukan persetujuan ulang pemilik terkait dan dicatat pada Issue/PR/README sesuai PRD §24.4.

### 11.1 Anggota 1 — Frontend

| ID | Butir | Rekomendasi Anggota 2 |
|---|---|---|
| KEP-01 | Bentuk hasil `createDraft`: objek hasil (`ok`/`errors`) atau melempar error | Objek hasil; kegagalan input adalah kejadian normal |
| KEP-02 | Bentuk `input` `ManualInputStrategy` dan format nominal dari form (angka atau string; pemisah ribuan) | Form mengirim string apa adanya; strategi memakai util `currency` yang sama dengan parser |
| KEP-03 | Penyuplai `today` untuk Smart Input dan konteks validator | Opsional pada strategi; wajib pada validator (`{ today, trackingStartDate }`) |
| KEP-04 | Bentuk hasil validator, enum status, kode error, `normalizedDraft`, `forbidden_field`; pemetaan pesan Indonesia ada di frontend | Seperti §7 |
| KEP-05 | Penempatan fungsi bantu edit draft (tambah/ubah/buang item) dan konversi draft ⇄ `TransactionGroup` | Di `shared/` agar controller tidak berisi aturan bisnis |
| KEP-06 | Judul, catatan, dan tanggal grup tidak dapat diubah setelah simpan (hanya item dan nominal grup) | Konfirmasi; UI edit hanya untuk item dan nominal grup |
| KEP-07 | Catatan multi-baris: karakter kontrol ditolak sesuai PRD, sehingga baris baru pada `notes` tidak diterima | Ikuti PRD; UI memakai input satu baris atau menolak Enter |
| KEP-19 | Kapitalisasi `description` item (disimpan apa adanya atau diawali huruf kapital) | Simpan apa adanya; kapitalisasi untuk tampilan oleh UI |

### 11.2 Anggota 3 — Database & Supabase

| ID | Butir | Rekomendasi Anggota 2 |
|---|---|---|
| KEP-09 | `id` UUID tingkat grup pada draft dan payload RPC (celah antara §16.9A dan §11.3 butir 22) | Tambahkan `id` di draft |
| KEP-10 | Nama parameter RPC, bentuk payload JSONB item, dan penempatan `requestId` | Ditentukan Anggota 3; domain mengikuti |
| KEP-11 | Bentuk respons semua RPC; kode error pelanggaran di luar tujuh kode PRD §21; kode untuk edit objek terhapus | Samakan kosakata dengan §7.4 |
| KEP-12 | Paritas normalisasi teks: definisi karakter kontrol, hanya U+0020 yang di-trim dan dilipat, perlakuan spasi Unicode lain | Samakan persis dengan §7.1 |
| KEP-13 | Read model: soft delete tidak terlihat; snapshot replay bersifat historis; urutan item (`displayNo` naik); apakah baca grup menyertakan item bersarang | Seperti §3.3 |
| KEP-14 | Kamus kategori sadar jenis dan lokasi salinan daftar kategori di `shared/` | Daftar kategori di `shared/` hanya salinan; database tetap otoritas |
| KEP-17 | Fixture batas bersama (Lampiran B) untuk pengujian JavaScript dan database | Dimiliki Anggota 2 di `tests/fixtures/`; dibaca oleh pengujian database |
| KEP-18 | Sumber agregat dashboard/laporan (hasil agregasi database atau dihitung JavaScript) | Putuskan sebelum Phase 5 karena memengaruhi BL-06 |

### 11.3 Integration Lead

| ID | Butir | Catatan |
|---|---|---|
| KEP-15 | Lokasi dokumen ini (`dokumentasi/referensi/kontrak/`) dan lokasi daftar kategori/kamus (`shared/constants/`) — keduanya folder baru yang belum ada di PRD §11.4 | PRD §11.4 butir 10 mengizinkan penambahan struktur; perlu dicatat di PRD/README |
| KEP-16 | Batas jumlah item per grup (PRD belum mengatur) | Tanpa batas sampai diputuskan |

### 11.4 Catatan persetujuan

| Pihak | Status | Tanggal | Catatan |
|---|---|---|---|
| Anggota 1 (Frontend) | Setuju | — | Tanggal persetujuan belum dicatat |
| Anggota 3 (Database) | Setuju | — | Tanggal persetujuan belum dicatat |
| Integration Lead | Setuju | — | Tanggal persetujuan belum dicatat |

Persetujuan telah diberikan; dokumen diperbarui ke versi 1.0 dan label **[USULAN]** diubah menjadi **[DISEPAKATI]**.

---

## 12. Riwayat perubahan

| Versi | Tanggal | Perubahan |
|---|---|---|
| 0.1 | 2026-12-14 | Draf awal untuk ditinjau tim. |
| 1.0 | 2026-12-26 | Disepakati tim; label **[USULAN]** menjadi **[DISEPAKATI]**. Penyesuaian dari implementasi BL-02 dan utils: kode `item_invalid`, `display_no_invalid`, `timestamp_invalid` ditambahkan; `text_empty` juga untuk input bukan string; entri error boleh memuat `reason` opsional; D-2 menolak tahun `0000`; aturan baru N-11 untuk parser nominal; lokasi dokumen (KEP-15) menjadi `dokumentasi/referensi/kontrak/`. |

---

## Lampiran A — Skenario penerimaan PRD yang tercakup kontrak ini

Skenario PRD §15 berikut harus tercakup unit test (BL-08) pada sisi JavaScript:

| Area | Nomor skenario |
|---|---|
| Rincian dan Unallocated | 1, 2, 3, 4, 5, 15, 16, 17 |
| Input nominal | 6, 7, 96 |
| Kategori dan jenis | 18, 19 |
| Judul dan kesetaraan Smart vs Manual | 20, 21 |
| Laporan sisa belum dirinci | 22 |
| Tanggal transaksi | 87, 88 |
| Batas nominal | 89, 90, 92, 93, 94, 95 |
| Teks | 97, 98, 99, 100, 101, 102 |
| Idempotensi (sisi normalisasi) | 49 |

Skenario selain di atas (RLS, privilege, locking, counter, soft delete di tingkat tabel, analyzer) bukan lingkup BL-01 dan diuji pada task lain.

## Lampiran B — Nilai batas yang wajib ada di fixture bersama

| Kategori | Nilai |
|---|---|
| Nominal | `0`, `1`, `-1`, `1.5`, `NaN`, `Infinity`, `"300"` (string), `9007199254740991`, `9007199254740992` |
| Σ item | tepat sama dengan total, kurang 1, lebih 1; dua item `MAX` pada grup `MAX` |
| Judul/deskripsi | 0, 1, 100, 101 code point; 100 dan 101 emoji tunggal; spasi saja; `"Makan   siang"`; berisi tab |
| Catatan | `null`, spasi saja (→ `null`), 500 dan 501 code point |
| Tanggal | hari ini, kemarin, besok; sama dengan `trackingStartDate`; sehari sebelum `trackingStartDate`; `2026-02-30`; `2026-2-3` |
| Kategori | cocok, tidak ada di daftar, ada tetapi jenis berlawanan (misalnya `Gaji` pada expense) |
| Draft | `items: []`; field terlarang (`userId`, `displayNo`, `requestId`); UUID item ganda |