# BL-01 — Database Review & Integration Decisions

| Item | Nilai |
|---|---|
| Dokumen acuan | BL-01 — Kontrak Draft Transaksi dan Aturan Domain Fintrack |
| Acuan utama | PRD Fintrack v1.6 |
| Penyusun | Anggota 3 — Database & Supabase Developer / Integration Lead |
| Versi review | 1.0 |
| Status | FINAL REVIEW — keputusan kontrak disepakati; realisasi implementasi diaudit terpisah |
| Tanggal | 2 Januari 2027 |

**Catatan versi 1.0:** review diselaraskan dengan BL-01 Transaction Contract v1.0. Pengujian SQL DB-08 lulus pada 2 Januari 2027; verifikasi pemetaan error melalui PostgREST/Supabase masih menjadi tindak lanjut.

## 1. Tujuan dan kedudukan dokumen

Dokumen ini berisi review teknis Anggota 3 terhadap BL-01, terutama bagian yang berdampak pada struktur database, fungsi inti, RPC, keamanan, dan integrasi frontend.

Tujuannya:

1. Menjelaskan keputusan teknis yang akan menjadi acuan implementasi database.
2. Menetapkan rancangan kontrak komunikasi JavaScript dan PostgreSQL.
3. Menentukan prinsip parameter, payload, respons, identitas pengguna, dan idempotency RPC.
4. Menjadi acuan pengerjaan DB-06 dan DB-07 serta proses integrasi anggota.

Dokumen ini tidak menggantikan BL-01 dan tidak boleh mengubah aturan bisnis yang sudah ditetapkan PRD Fintrack v1.6. Label keputusan di sini berarti rekomendasi atau keputusan teknis dari Anggota 3, bukan klaim bahwa Anggota 1 dan Anggota 2 telah menyetujuinya.

**Urutan otoritas:** PRD v1.6 menjadi acuan aturan produk; keputusan teknis dalam dokumen ini mengatur cara implementasinya selama tidak bertentangan dengan PRD. Jika suatu keputusan ternyata mengubah aturan PRD, perubahan harus dibahas dan dicatat sebagai revisi PRD terlebih dahulu.

## 2. Prinsip integrasi

1. PRD Fintrack v1.6 menjadi sumber utama aturan bisnis.
2. Database menjadi otoritas akhir untuk integritas dan validasi data yang dapat dilanggar oleh client.
3. Client tidak boleh menentukan `user_id`, `display_no`, atau timestamp sistem.
4. Mutasi tabel inti dilakukan melalui public RPC wrappers; client tidak memperoleh hak tulis langsung ke tabel inti.
5. Core functions berada di schema `private` dan dimiliki `fintrack_core_owner`.
6. Public RPC wrappers dimiliki `fintrack_api_owner` dan hanya diberi `EXECUTE` pada core functions yang diperlukan.
7. Kedua lapisan fungsi menggunakan `SECURITY DEFINER` hanya jika diperlukan, `SET search_path = ''`, dan referensi objek yang sepenuhnya dikualifikasi.
8. Pemetaan camelCase JavaScript ke snake_case database, dan sebaliknya, dilakukan di `SupabaseService`.
9. Operasi yang melibatkan beberapa perubahan data harus atomik dan aman terhadap konkurensi.
10. Karena pemilik tabel adalah `fintrack_core_owner`, setiap core function wajib memfilter data dengan `user_id` yang berasal dari konteks autentikasi tepercaya. Jangan mengandalkan RLS saja: pemilik tabel secara default dapat melewati RLS kecuali tabel diberi `FORCE ROW LEVEL SECURITY`.
11. Setiap migration diuji pada local stack sebelum di-commit. Jangan menggunakan `db reset` jika ada data lokal yang harus dipertahankan.

## 3. Review KEP-09 sampai KEP-18

### KEP-09 — UUID grup pada draft

**Rekomendasi Anggota 3: SETUJU.**

- UUID grup disimpan pada properti `id` di draft.
- UUID item disimpan pada properti `items[].id`.
- UUID dibuat client satu kali dan tidak berubah saat draft diedit atau request diulang.
- Database memvalidasi format dan keunikan UUID.
- `display_no` tetap dibuat dan dikelola database.

Alasan: sesuai kebutuhan retry pada PRD §11.3 butir 22 dan menghindari pembuatan identitas baru pada pengulangan request.

Catatan: penambahan `id` tingkat grup merupakan usulan KEP-09 dalam BL-01 karena ada perbedaan antara contoh draft §16.9A dan ketentuan UUID grup pada §11.3. Tandai sebagai keputusan kontrak setelah dicatat pada BL-01.

### KEP-10 — Parameter RPC dan payload JSONB

**Rekomendasi Anggota 3: gunakan pola parameter yang konsisten.**

Untuk RPC mutasi yang menggunakan idempotency:

- `p_request_id UUID`
- `p_payload JSONB`

Contoh nama fungsi:

`save_transaction_group(p_request_id, p_payload)`

Contoh payload setelah dipetakan oleh `SupabaseService`:

```json
{
  "id": "UUID-grup",
  "type": "expense",
  "total_amount": 300000,
  "transaction_date": "2026-12-17",
  "title": "Pengeluaran",
  "notes": null,
  "items": [
    {
      "id": "UUID-item",
      "description": "Bensin",
      "amount": 150000,
      "category": "Transportasi"
    }
  ]
}
```

Aturan payload:

- `request_id` berada di luar payload dan terpisah dari UUID grup maupun item.
- `user_id` tidak diterima dari client dan tidak boleh ada di payload.
- `display_no`, `created_at`, `updated_at`, dan `deleted_at` tidak diterima dari client.
- Timestamp sistem dan nomor tampilan ditentukan database.
- Payload divalidasi secara ketat per operasi; field yang tidak dikenal atau terlarang ditolak sesuai kontrak validasi.
- Urutan array `items` dipertahankan karena menentukan urutan alokasi `display_no`.
- `SupabaseService` bertanggung jawab memetakan camelCase ke snake_case sebelum RPC dan memetakan respons kembali ke camelCase.

**Cakupan idempotency:** BL-01 secara eksplisit menyebut idempotency untuk `save_transaction_group` dan `add_item`. Rekomendasi teknis Anggota 3 adalah menggunakan `request_id` pada seluruh RPC mutasi, agar retry setelah timeout atau koneksi terputus tidak mengulang efek operasi. Ini merupakan penguatan teknis di atas contoh eksplisit BL-01, bukan klaim bahwa PRD sudah menyebut satu per satu seluruh operasi. Karena itu, implementasikan kebijakan universal ini sebagai keputusan integrasi yang terdokumentasi. Setiap tindakan logis membuat satu `request_id` dan mempertahankannya sampai hasil operasi diketahui; tindakan baru harus memakai ID baru.

### KEP-11 — Bentuk respons RPC dan kode error

**Rekomendasi Anggota 3: gunakan envelope respons sukses yang konsisten.**

Contoh respons sukses:

```json
{
  "ok": true,
  "operation": "save_transaction_group",
  "replayed": false,
  "data": {
    "id": "UUID-grup",
    "display_no": 14,
    "type": "expense",
    "total_amount": 300000,
    "transaction_date": "2026-12-17",
    "title": "Pengeluaran",
    "notes": null,
    "items": []
  }
}
```

Ketentuan:

- Respons database menggunakan snake_case.
- `SupabaseService` memetakan seluruh properti, termasuk properti di dalam `items`, ke camelCase.
- `data` berisi snapshot hasil operasi.
- `replayed` bernilai `false` pada eksekusi pertama dan `true` ketika hasil operasi yang sama dikembalikan dari catatan idempotency.
- Snapshot replay merupakan hasil historis operasi tersebut, bukan jaminan bahwa data masih sama dengan keadaan terkini.
- Untuk menjaga snapshot tetap stabil, simpan hasil data operasi; bentuk envelope `replayed` pada saat respons dikirim.

**Kontrak error:** fungsi RPC yang mengalami kegagalan validasi melempar exception dengan SQLSTATE dan pesan domain yang stabil. PostgREST/Supabase mengembalikan error melalui properti `error`, bukan melalui envelope sukses `data`. `SupabaseService` bertugas memetakan SQLSTATE dan kode pesan menjadi error domain yang dipahami aplikasi. Jangan mengembalikan `{ ok: true }` untuk operasi yang gagal.

Kode PRD yang harus dipertahankan makna dan ejaannya:

- `amount_out_of_range`
- `idempotency_conflict`
- `id_conflict`
- `opening_balance_confirmation_required`
- `deleted`
- `already_deleted`
- `not_found`

Perlakukan `deleted` sesuai makna hasil operasi pada PRD/BL-01; jangan otomatis menganggap seluruh token di atas sebagai kegagalan. Kode tambahan pada BL-01, seperti `amount_invalid`, `category_invalid`, `items_exceed_total`, dan kode validasi teks/tanggal, dapat dipakai setelah dipetakan secara konsisten.

### KEP-12 — Normalisasi teks

**Rekomendasi Anggota 3: ikuti urutan BL-01 §7.1 dan tetapkan definisi karakter kontrol secara eksplisit.**

Urutan normalisasi:

1. Unicode NFC normalization.
2. Trim hanya spasi U+0020 pada kedua tepi.
3. Ubah rangkaian spasi U+0020 menjadi satu spasi.
4. Tolak karakter kontrol.
5. Hitung panjang dalam Unicode code point.
6. Validasi rentang panjang field.

Batas:

- `title`: 1–100 code point.
- `description`: 1–100 code point.
- `notes`: `null` atau 1–500 code point.
- `display_name`: `null` atau 1–50 code point.

Untuk menyamakan perilaku JavaScript dan PostgreSQL, definisi karakter kontrol yang direkomendasikan adalah rentang C0 dan C1: U+0000–U+001F serta U+007F–U+009F. PostgreSQL tidak dapat menyimpan U+0000 dalam `text`; tetap pastikan karakter kontrol lainnya ditangani dengan aturan dan fixture yang sama. Jangan mengandalkan asumsi bahwa fungsi trim atau regex JavaScript dan PostgreSQL otomatis identik.

Spasi Unicode selain U+0020 tidak otomatis di-trim atau di-collapse. Paritas harus dibuktikan melalui fixture bersama, bukan hanya diasumsikan dari nama fungsi normalisasi.

### KEP-13 — Read model dan urutan item

**Rekomendasi Anggota 3: SETUJU dengan BL-01 §3.3.**

- Hanya grup aktif yang boleh muncul pada read model.
- Hanya item aktif dari grup aktif yang boleh muncul.
- Grup terhapus tidak ditampilkan.
- Item terhapus tidak ditampilkan.
- Item dalam koleksi grup diurutkan berdasarkan `display_no ASC`.
- Read model grup menyediakan koleksi item aktif.
- Replay idempotency mengembalikan snapshot historis operasi, bukan pembacaan ulang keadaan terkini.

Penting: urutan item dalam agregasi JSON harus dinyatakan eksplisit dengan `ORDER BY display_no`; urutan baris tanpa `ORDER BY` tidak dijamin PostgreSQL.

### KEP-14 — Kategori dan kamus kata kunci

**Rekomendasi Anggota 3: database menjadi sumber kategori resmi.**

- `public.categories` menjadi sumber kategori resmi.
- Database memvalidasi keberadaan kategori dan kesesuaian jenis grup.
- Pencocokan nama kategori bersifat persis.
- Kamus kata kunci Smart Input berada di JavaScript dan hanya membantu parsing/pemilihan kategori.
- Hasil parsing tetap harus lolos validasi database.
- Daftar kategori di JavaScript adalah salinan untuk kebutuhan UI dan harus disinkronkan dengan database.

Kategori fallback:

- Expense: `Belum Dikategorikan`.
- Income: `Lainnya`.

### KEP-15 — Lokasi dokumentasi dan daftar kategori

**Rekomendasi Anggota 3: pertahankan lokasi dokumentasi yang sudah ada.**

Dokumen kontrak tetap berada di `dokumentasi/referensi/kontrak/`. Tidak perlu memindahkannya ke `docs/contracts/`.

Lokasi final daftar kategori dan kamus kata kunci JavaScript mengikuti struktur project yang ditetapkan PRD dan struktur repository aktual. Jangan membuat folder baru sebelum memeriksa struktur yang sudah ada.

### KEP-16 — Batas jumlah item

**Rekomendasi Anggota 3: tidak menambahkan batas bisnis jumlah item pada v1 tanpa dasar PRD.**

- Jangan menetapkan batas bisnis jumlah item secara sepihak.
- Validasi nominal, konsistensi grup-item, dan integritas data tetap wajib.
- Performa dan ukuran request perlu diuji.
- Batas teknis infrastruktur atau ukuran request, bila diperlukan, harus dibedakan dari aturan bisnis jumlah item dan didokumentasikan secara terpisah.

### KEP-17 — Fixture pengujian bersama

**Rekomendasi Anggota 3: SETUJU dengan fixture bersama.**

- Anggota 2 menyiapkan fixture domain bersama sesuai tanggung jawabnya.
- Anggota 3 menggunakan fixture tersebut untuk pengujian database.
- Satu fixture harus dapat dipakai oleh pengujian JavaScript dan database.
- JSON standar tidak mendukung nilai `NaN` dan `Infinity`. Untuk kasus tersebut gunakan deskripsi kasus bertanda/tagged case dan adapter pengujian agar sisi JavaScript benar-benar menguji nilai non-finite, sedangkan representasi fixture tetap JSON-valid.
- Fixture mencakup nominal, agregat item, tanggal, teks, kategori, UUID, dan kasus field terlarang.

### KEP-18 — Sumber agregasi dashboard dan laporan

**Rekomendasi Anggota 3: utamakan agregasi di database, dengan kontrak read RPC yang jelas.**

Alasan:

- Mengurangi jumlah transaksi mentah yang dikirim ke browser.
- Menjaga konsistensi penghitungan saldo dan laporan.
- Memungkinkan agregasi nominal menggunakan `NUMERIC` sebelum pemeriksaan batas aman dan konversi ke nilai yang dapat diterima JavaScript.

Ketentuan:

- Nominal grup menjadi sumber total pemasukan, pengeluaran, dan saldo.
- Item tidak dijumlahkan kembali sebagai transaksi utama.
- Rekap kategori harus memasukkan Unallocated Amount ke kategori fallback agar tidak terjadi double counting atau kehilangan nominal.
- Perhitungan saldo mengikuti urutan pemeriksaan overflow pada PRD §10.1.
- JavaScript tetap memeriksa `Number.isSafeInteger()` pada nilai yang diterima.

Keputusan ini merupakan rekomendasi desain untuk dipastikan sebelum Phase 5; detail query, rentang waktu, dan bentuk respons agregasi ditentukan saat kontrak dashboard/report disusun.

## 4. Identitas pengguna dan keamanan fungsi

### 4.1 Identitas pengguna tidak berasal dari payload

`user_id` tidak boleh diterima dari parameter atau JSON payload client. Identitas harus berasal dari konteks JWT yang diverifikasi Supabase. Public RPC wrapper harus menolak request jika identitas pengguna tidak tersedia; jangan pernah mengganti identitas yang tidak tersedia dengan UUID dari payload.

#### Fakta privilege yang telah diverifikasi pada local stack

Pemeriksaan katalog database pada 17 Desember 2026 menghasilkan kondisi berikut:

- `auth.uid()` tersedia; pemilik fungsi adalah `supabase_auth_admin`.
- `postgres` memiliki `USAGE` pada schema `auth` dan `EXECUTE` pada `auth.uid()`.
- `postgres` memiliki `USAGE` pada schema `private`, tetapi tidak memiliki `CREATE` permanen.
- `postgres` merupakan anggota `fintrack_core_owner` dan dapat melakukan `SET ROLE` ke role tersebut.
- `fintrack_core_owner` memiliki `USAGE` dan `CREATE` pada schema `private`, tetapi tidak memiliki `USAGE` pada schema `auth`.
- `fintrack_api_owner` memiliki `USAGE` pada schema `private`, tidak memiliki `CREATE` pada schema tersebut, dan tidak memiliki `USAGE` pada schema `auth`.
- `anon`, `authenticated`, dan `service_role` tidak memiliki `USAGE` pada schema `private`.

Catatan: `has_function_privilege(..., 'auth.uid()', 'EXECUTE') = true` saja tidak membuktikan bahwa role dapat memanggil fungsi tersebut. Akses fungsi juga membutuhkan `USAGE` pada schema `auth`. Karena `fintrack_api_owner` tidak memiliki `USAGE` pada schema `auth`, wrapper tidak boleh memanggil `auth.uid()` secara langsung.

#### Rancangan helper identitas

Rekomendasi Anggota 3 adalah membuat helper internal `private.current_user_id()` dengan ketentuan:

1. Fungsi dimiliki `postgres`, karena hasil pemeriksaan menunjukkan role tersebut memiliki `USAGE` pada schema `auth` dan `EXECUTE` pada `auth.uid()`.
2. Fungsi menggunakan `SECURITY DEFINER`, `STABLE`, dan `SET search_path = ''`.
3. Body fungsi hanya mengembalikan `auth.uid()` dengan nama schema yang dikualifikasi penuh. Fungsi tidak menerima parameter, tidak menggunakan dynamic SQL, dan tidak membaca `user_id` dari payload.
4. Fungsi mengembalikan `NULL` jika konteks request tidak memiliki identitas pengguna. Public wrapper wajib menolak kondisi tersebut dengan error autentikasi yang stabil sebelum memanggil core function.
5. `EXECUTE` dicabut dari `PUBLIC`, `anon`, `authenticated`, `service_role`, dan `fintrack_core_owner`; `EXECUTE` hanya diberikan kepada `fintrack_api_owner`.
6. Helper bukan public RPC dan schema `private` tidak boleh diekspos sebagai schema RPC untuk client.
7. Public wrapper milik `fintrack_api_owner` memanggil helper, kemudian meneruskan UUID yang dikembalikan ke core function. Core function tetap memfilter setiap query dengan UUID tersebut.

#### Cara membuat helper tanpa memberikan CREATE permanen kepada postgres

Karena `postgres` belum memiliki `CREATE` pada schema `private`, migration dapat memberikan privilege tersebut sementara melalui pemilik schema. Pola implementasi yang direkomendasikan dalam satu transaksi:

```sql
BEGIN;

-- postgres telah diverifikasi dapat SET ROLE ke fintrack_core_owner.
SET LOCAL ROLE fintrack_core_owner;
GRANT CREATE ON SCHEMA private TO postgres;
RESET ROLE;

-- Pastikan helper dibuat oleh role postgres.
DO $guard$
BEGIN
    IF current_user <> 'postgres' THEN
        RAISE EXCEPTION
            'unexpected_helper_function_owner: %',
            current_user;
    END IF;
END;
$guard$;

-- Fungsi dibuat oleh postgres sehingga owner-nya postgres.
CREATE FUNCTION private.current_user_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT auth.uid()
$function$;

REVOKE ALL ON FUNCTION private.current_user_id()
    FROM PUBLIC, anon, authenticated, service_role, fintrack_core_owner;

GRANT EXECUTE ON FUNCTION private.current_user_id()
    TO fintrack_api_owner;

-- Pencabutan harus dilakukan oleh grantor (pemilik schema).
SET LOCAL ROLE fintrack_core_owner;
REVOKE CREATE ON SCHEMA private FROM postgres;
RESET ROLE;

COMMIT;
```

Pola di atas adalah rancangan migration, bukan perintah yang sudah diterapkan. Migration harus memastikan `current_user` setelah `RESET ROLE` pertama adalah `postgres`; jika tidak, migration harus gagal dan tidak boleh membuat helper dengan owner yang tidak direncanakan. Pemberian dan pencabutan privilege `CREATE` dilakukan saat `SET ROLE fintrack_core_owner`, karena role tersebut adalah pemilik schema sekaligus grantor. Jika fungsi sudah pernah dibuat, gunakan migration koreksi yang memeriksa ownership dan ACL secara eksplisit, bukan mengulang `CREATE FUNCTION` secara buta.

`postgres` memiliki `BYPASSRLS` pada local stack, sehingga helper harus tetap sangat sempit: hanya membaca `auth.uid()`, tanpa query tabel, dynamic SQL, parameter, atau efek samping. Jangan menggunakan helper ini untuk membaca atau mengubah data aplikasi.

#### Pengujian wajib sebelum DB-07

Privilege katalog yang telah diperiksa membuktikan prasyarat akses, tetapi belum membuktikan perilaku runtime helper. Sebelum wrapper dipakai, verifikasi:

1. Owner helper adalah `postgres`; `prosecdef` bernilai `true`; `proconfig` memuat `search_path=""`.
2. `fintrack_api_owner` memiliki `USAGE` pada `private` dan `EXECUTE` pada helper.
3. `anon`, `authenticated`, `service_role`, dan `fintrack_core_owner` tidak memiliki `EXECUTE` pada helper; role client juga tidak memiliki `USAGE` pada schema `private`.
4. Pemanggilan helper sebagai `fintrack_api_owner` di bawah konteks JWT uji mengembalikan UUID dari claim `sub` yang diharapkan.
5. Pemanggilan melalui public RPC dengan JWT pengguna nyata menghasilkan identitas pengguna yang sama; request tanpa identitas ditolak.
6. Uji isolasi memastikan satu pengguna tidak dapat membaca atau memutasi data pengguna lain.

Pengujian melalui SQL dengan `SET ROLE` dan claim konfigurasi lokal hanya merupakan uji unit helper. Pengujian end-to-end melalui PostgREST dengan JWT harus tetap dilakukan karena konteks request Supabase yang sesungguhnya perlu diverifikasi.

### 4.2 Pembagian akses

- `fintrack_core_owner` memiliki tabel inti dan core functions di schema `private`.
- `fintrack_api_owner` memiliki public RPC wrappers, memiliki `USAGE` pada schema `private`, dan hanya memperoleh `EXECUTE` pada core functions yang diperlukan.
- `anon`, `authenticated`, dan `service_role` tidak memperoleh hak tulis langsung ke tabel inti.
- Semua fungsi `SECURITY DEFINER` harus menggunakan `SET search_path = ''` dan nama objek yang dikualifikasi penuh.
- Core functions wajib memfilter setiap operasi berdasarkan `user_id` hasil konteks autentikasi tepercaya. Jangan mempercayai `user_id` yang berasal dari payload.
- RLS tetap diterapkan sesuai kebutuhan read access, tetapi bukan satu-satunya perlindungan isolasi data untuk fungsi yang berjalan sebagai pemilik tabel.

## 5. Standar idempotency

Rekomendasi kebijakan teknis Anggota 3 adalah menggunakan idempotency pada seluruh RPC mutasi, meskipun BL-01 secara eksplisit mencontohkan `save_transaction_group` dan `add_item`. Tujuannya agar request yang timeout atau kehilangan respons tidak menggandakan efek operasi.

Ketentuan:

1. Satu tindakan logis memiliki satu `request_id` UUID.
2. Retry untuk tindakan yang sama menggunakan `request_id` yang sama.
3. Tindakan baru menggunakan `request_id` baru.
4. Database menghitung hash dari payload kanonis yang telah dinormalisasi dan divalidasi.
5. Hash mencakup identitas operasi serta seluruh input bisnis yang memengaruhi hasil; hash tidak mencakup `request_id`, `user_id` dari konteks autentikasi, `display_no`, atau timestamp yang dibuat database.
6. Urutan array item dipertahankan dalam payload kanonis.
7. Request ID yang sama untuk pengguna yang sama tetapi operasi atau payload berbeda ditolak dengan `idempotency_conflict`.
8. Hasil sukses operasi disimpan sebagai snapshot. Respons replay mengembalikan snapshot tersebut dan menandai `replayed: true`.
9. Penyimpanan request, perubahan data, dan penyimpanan snapshot hasil harus berada dalam transaksi yang sama.
10. Pemeriksaan request bersamaan harus aman terhadap race condition berdasarkan unique constraint `(user_id, request_id)` dan mekanisme locking yang tepat.
11. Kegagalan operasi tidak boleh meninggalkan catatan sukses parsial. Perilaku untuk error yang dapat diulang harus konsisten dan diuji.

**Catatan terhadap schema saat ini:** tabel `private.idempotency_requests` sudah memiliki kolom `operation`, `request_hash`, `response_payload`, `created_at`, dan `completed_at`, serta unique constraint `(user_id, request_id)`. Constraint hash saat ini baru memeriksa panjang 64 karakter. Sebelum helper diimplementasikan, tetapkan algoritma hash (rekomendasi SHA-256 hex lowercase), pastikan fungsi/extension hash tersedia dan dapat dieksekusi oleh role yang tepat, serta pertimbangkan constraint format hexadecimal melalui migration tambahan. Jangan menganggap panjang 64 karakter saja membuktikan hash valid.

Untuk kebijakan universal, setiap wrapper mutasi harus menerima `p_request_id` dan payload operasi. Bila suatu mutasi dikecualikan dari idempotency, pengecualian harus didokumentasikan beserta alasan dan perilaku retry-nya.

## 6. Standar atomicity dan concurrency

Operasi berikut harus atomik:

- Menyimpan grup beserta seluruh item.
- Menambah item.
- Mengubah item.
- Menghapus item.
- Mengubah nominal grup.
- Menghapus grup beserta seluruh item aktif.

Ketentuan:

- Gunakan row locking pada baris grup/profil yang tepat sebelum memeriksa atau mengubah total dan counter.
- Dua request bersamaan tidak boleh memperoleh `display_no` yang sama.
- Penjumlahan item dilakukan dengan strategi yang mencegah overflow; jangan mengandalkan penjumlahan `BIGINT` biasa untuk agregat yang dapat melampaui batas aman.
- Item aktif tidak boleh melebihi nominal grup.
- Penghapusan item tidak mengubah nominal grup; nominal item yang dihapus kembali menjadi Unallocated Amount.
- Penghapusan grup dan item aktifnya dilakukan dalam satu transaksi.
- Kegagalan salah satu langkah harus membatalkan seluruh perubahan operasi.
- Trigger yang sudah ada tetap menjadi lapisan perlindungan tambahan; core functions tetap harus mengunci baris dengan urutan yang konsisten agar race condition tidak membuka celah.

## 7. Riwayat tahapan implementasi database

### DB-06 — Core Private Functions (selesai)

1. Idempotency helper dan helper pembentukan hash kanonis.
2. Helper validasi payload, nominal, tanggal, kategori, dan normalisasi teks.
3. Core penyimpanan transaction group beserta items.
4. Core add item.
5. Core update item.
6. Core delete item.
7. Core update group total.
8. Core delete group.

Seluruh fungsi inti berada di schema `private`, dimiliki `fintrack_core_owner`, dan tidak diekspos langsung kepada role client.

### DB-07 — Public RPC dan security (selesai)

1. Public RPC wrappers dimiliki `fintrack_api_owner`.
2. Penetapan dan pengujian jalur identitas pengguna dari JWT.
3. Pemberian `EXECUTE` terbatas dari `fintrack_api_owner` ke core functions.
4. RLS untuk kebutuhan read access.
5. REVOKE dan GRANT eksplisit untuk tabel, schema, dan fungsi.
6. Verifikasi ownership, `search_path`, dan privilege seluruh fungsi.

### DB-08 - Database testing (34 file / 651 test SQL lulus; verifikasi PostgREST tersisa)

1. Pengujian aturan bisnis dan validasi.
2. Pengujian idempotency serta replay.
3. Pengujian request bersamaan dan counter.
4. Pengujian isolasi data antar-user.
5. Pengujian RLS dan privilege.
6. Pengujian atomicity dan rollback.
7. Verifikasi pemetaan error melalui PostgREST/Supabase (belum diverifikasi melalui suite SQL).

Nama dan pembagian file migration dapat ditentukan berdasarkan satu tanggung jawab per migration. Perubahan nama parameter atau bentuk respons RPC setelah kontrak dipakai frontend harus diperlakukan sebagai perubahan kontrak dan dikoordinasikan.

## 8. Aturan integrasi antaranggota

Anggota 1 dan Anggota 2 mengerjakan bagian masing-masing sesuai PRD. Mereka tidak harus mengambil keputusan internal PostgreSQL, tetapi hasil pekerjaannya harus memenuhi kontrak integrasi yang ditetapkan.

Anggota 3 / Integration Lead bertanggung jawab untuk:

- Meninjau kesesuaian hasil pekerjaan anggota dengan PRD dan kontrak integrasi.
- Menentukan interface database dan RPC untuk hal teknis yang belum ditetapkan PRD.
- Memastikan frontend, domain, SupabaseService, dan database menggunakan nama serta bentuk data yang konsisten.
- Memperbaiki adapter/pemetaan database bila perbedaannya hanya pada batas camelCase dan snake_case.
- Meminta perbaikan dari pemilik modul bila implementasi bertentangan dengan PRD atau kontrak yang telah ditetapkan.
- Mendokumentasikan keputusan integrasi dan perubahan kontrak.

Database tidak diubah hanya untuk menyesuaikan implementasi yang menyimpang dari PRD. Jika suatu kebutuhan belum diatur PRD, tetapkan keputusan teknis dan catat sebelum implementasi permanen. Jika keputusan mengubah perilaku produk, ajukan revisi PRD.

## 9. Status keputusan dan realisasi implementasi

Persetujuan KEP-09 sampai KEP-18 mengikuti BL-01 Transaction Contract v1.0, khususnya §11.4. Tabel berikut memisahkan status kesepakatan dari hasil audit implementasi. Status implementasi bukan status persetujuan ulang.

| KEP | Status kesepakatan | Status implementasi per 2 Januari 2027 | Temuan audit |
|---|---|---|---|
| KEP-09 | Disepakati | Sebagian | Model grup dan item memvalidasi UUID. Generator UUID pada tahap pembuatan draft belum ditemukan di aplikasi. |
| KEP-10 | Disepakati | Sesuai secara struktural | Ketujuh RPC mutasi menggunakan `p_request_id UUID` dan `p_payload JSONB`, serta mekanisme idempotency. |
| KEP-11 | Disepakati | Sesuai secara struktural; adapter frontend belum terintegrasi | Ketujuh RPC menggunakan envelope sukses `ok`, `operation`, `replayed`, dan `data`. Pemetaan error melalui SupabaseService belum terintegrasi dengan frontend. |
| KEP-12 | Disepakati | Sesuai | Normalisasi NFC, spasi U+0020, karakter kontrol C0/C1, dan hitung code point tersedia di `shared/utils/textNormalizer.js`. |
| KEP-13 | Disepakati | Sebagian | RLS membatasi pembacaan pada grup dan item aktif. Read model bersarang dan integrasi pembacaan frontend belum tersedia. |
| KEP-14 | Disepakati | Sesuai | Kategori frontend dan database konsisten, termasuk fallback expense dan income. |
| KEP-15 | Disepakati | Sesuai | Dokumen kontrak berada di `dokumentasi/referensi/kontrak/`; konstanta kategori berada di `shared/constants/`. |
| KEP-16 | Disepakati | Sesuai | Audit tidak menemukan batas bisnis maksimum jumlah item pada model, validasi, maupun fungsi penyimpanan grup. |
| KEP-17 | Disepakati | Sebagian | Unit test model mencakup banyak kasus batas. Fixture JSON bersama belum ditemukan di `tests/`. |
| KEP-18 | Disepakati (wajib diputuskan sebelum Phase 5) | Belum diputuskan dan belum diterapkan | Agregasi database merupakan rekomendasi Anggota 3, bukan keputusan final. Fungsi agregasi belum ditemukan; frontend masih menggunakan MockDataService. |

### 9.1 Ringkasan audit

- Ketujuh public RPC mutasi telah menggunakan pola parameter dan envelope respons yang konsisten.
- Mekanisme idempotency menggunakan identitas pengguna dan request ID, pemeriksaan operasi/hash, serta penyimpanan snapshot hasil.
- Normalisasi teks JavaScript telah mengikuti aturan kontrak yang disepakati.
- RLS mendukung pembacaan data aktif, tetapi belum membuktikan tersedianya read model aplikasi.
- Pengujian SQL database pada 2 Januari 2027 berhasil menjalankan 34 file dengan 651 test. Hasil tersebut tidak dengan sendirinya membuktikan seluruh perilaku integrasi frontend.
- Frontend belum menggunakan Supabase sebagai sumber data aktual dan masih menggunakan MockDataService.

### 9.2 Tindak lanjut integrasi

1. Implementasikan generator UUID pada lapisan pembuatan draft agar ID stabil sejak draft dibuat.
2. Implementasikan SupabaseService, termasuk pemetaan camelCase/snake_case dan error domain.
3. Selesaikan read model grup dengan item aktif terurut `display_no ASC`, lalu integrasikan pembacaan frontend.
4. Tambahkan fixture bersama untuk pengujian JavaScript dan database sesuai Lampiran B BL-01.
5. Putuskan dan implementasikan sumber agregasi dashboard/laporan sebelum Phase 5. Keputusan kontraknya tetap mengikuti KEP-18.
6. Pertahankan kebijakan tanpa batas bisnis jumlah item sampai ada perubahan PRD atau keputusan kontrak baru.
7. Lakukan pengujian PostgREST dan integrasi end-to-end setelah SupabaseService terhubung.

Tindak lanjut tersebut merupakan pekerjaan implementasi, bukan pembukaan kembali persetujuan KEP-09 sampai KEP-18.
