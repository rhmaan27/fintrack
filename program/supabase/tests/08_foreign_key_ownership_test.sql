
BEGIN;

SET LOCAL ROLE fintrack_core_owner;

SELECT plan(8);

-- ID khusus untuk data pengujian
-- Seluruh perubahan akan dibatalkan melalui ROLLBACK.

-- 1. Menguji foreign key profiles.user_id.
-- Tidak menggunakan user_id yang terdaftar di auth.users.
SELECT throws_ok(
    $$
    INSERT INTO public.profiles (
        user_id,
        tracking_start_date
    )
    VALUES (
        '08100000-0000-0000-0000-000000000099',
        CURRENT_DATE
    )
    $$,
    '23503',
    NULL,
    'Foreign key profil menolak user_id yang tidak terdaftar'
);

-- Membuat pengguna pengujian sementara.
-- Role postgres diperlukan untuk mengakses auth.users.
SET LOCAL ROLE postgres;

INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    is_anonymous
)
VALUES (
    '00000000-0000-0000-0000-000000000000',
    '08100000-0000-0000-0000-000000000002',
    'authenticated',
    'authenticated',
    'fintrack-test-ownership@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);

SET LOCAL ROLE fintrack_core_owner;

-- 2. Memastikan profil dibuat otomatis oleh trigger auth.users.
SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE user_id = '08100000-0000-0000-0000-000000000002'
    ),
    'Profil pengguna kedua dibuat otomatis'
);

-- Menyiapkan status onboarding agar grup dapat dibuat.
SELECT lives_ok(
    $$
    UPDATE public.profiles
    SET onboarded_at = now()
    WHERE user_id = '08100000-0000-0000-0000-000000000002'
    $$,
    'Profil pengguna kedua berhasil disiapkan untuk transaksi'
);

-- Membuat grup transaksi milik pengguna kedua.
SELECT lives_ok(
    $$
    INSERT INTO public.transaction_groups (
        id,
        user_id,
        display_no,
        type,
        total_amount,
        transaction_date,
        title
    )
    VALUES (
        '08100000-0000-0000-0000-000000000003',
        '08100000-0000-0000-0000-000000000002',
        940002,
        'expense',
        100000,
        CURRENT_DATE,
        'Grup Pengujian Kepemilikan'
    )
    $$,
    'Grup transaksi pengguna kedua berhasil dibuat'
);

-- 3. Menguji foreign key komposit secara langsung.
-- Trigger pengguna dinonaktifkan sementara agar validasi
-- foreign key tidak didahului validasi kategori.
-- Internal trigger foreign key PostgreSQL tetap aktif.

ALTER TABLE public.transaction_items
DISABLE TRIGGER USER;

SELECT throws_ok(
    $$
    INSERT INTO public.transaction_items (
        id,
        group_id,
        user_id,
        display_no,
        description,
        amount,
        category
    )
    VALUES (
        '08100000-0000-0000-0000-000000000004',
        '08100000-0000-0000-0000-000000000003',
        '78c15290-0053-48de-87d0-91ec18fb5b7a',
        940001,
        'Pemilik Grup Tidak Sesuai',
        50000,
        'Belum Dikategorikan'
    )
    $$,
    '23503',
    NULL,
    'Foreign key komposit menolak item dengan pemilik grup berbeda'
);

-- Mengaktifkan kembali trigger pengguna.
ALTER TABLE public.transaction_items
ENABLE TRIGGER USER;

-- Membuat item valid milik pengguna kedua.
SELECT lives_ok(
    $$
    INSERT INTO public.transaction_items (
        id,
        group_id,
        user_id,
        display_no,
        description,
        amount,
        category
    )
    VALUES (
        '08100000-0000-0000-0000-000000000005',
        '08100000-0000-0000-0000-000000000003',
        '08100000-0000-0000-0000-000000000002',
        940003,
        'Item Pengujian Cascade',
        50000,
        'Belum Dikategorikan'
    )
    $$,
    'Item valid berhasil dibuat untuk pengguna kedua'
);

-- 4. Menghapus pengguna kedua dari auth.users.
-- Cascade akan dijalankan oleh foreign key PostgreSQL.
SET LOCAL ROLE postgres;

SELECT lives_ok(
    $$
    DELETE FROM auth.users
    WHERE id = '08100000-0000-0000-0000-000000000002'
    $$,
    'Pengguna kedua berhasil dihapus'
);

SET LOCAL ROLE fintrack_core_owner;

-- 5. Memastikan seluruh data terkait ikut terhapus.
SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE user_id = '08100000-0000-0000-0000-000000000002'
    )
    AND NOT EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE user_id = '08100000-0000-0000-0000-000000000002'
    )
    AND NOT EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE user_id = '08100000-0000-0000-0000-000000000002'
    ),
    'Cascade menghapus profil, grup, dan item milik pengguna'
);

SELECT * FROM finish(true);

ROLLBACK;
