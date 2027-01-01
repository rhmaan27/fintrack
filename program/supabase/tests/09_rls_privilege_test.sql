
BEGIN;

-- Fixture dibuat oleh role yang memiliki hak akses database.
SET LOCAL ROLE postgres;

SELECT plan(11);

-- ID khusus untuk dua pengguna pengujian.
-- Semua perubahan dibatalkan melalui ROLLBACK.

-- 1. Membuat dua pengguna pengujian.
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
VALUES
(
    '00000000-0000-0000-0000-000000000000',
    '09100000-0000-0000-0000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-rls-user-a@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
),
(
    '00000000-0000-0000-0000-000000000000',
    '09100000-0000-0000-0000-000000000002',
    'authenticated',
    'authenticated',
    'fintrack-rls-user-b@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);

-- Menyiapkan profil agar kedua pengguna dapat membuat transaksi.
SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET onboarded_at = now()
WHERE user_id IN (
    '09100000-0000-0000-0000-000000000001',
    '09100000-0000-0000-0000-000000000002'
);

-- 2. Membuat grup transaksi milik masing-masing pengguna.
INSERT INTO public.transaction_groups (
    id,
    user_id,
    display_no,
    type,
    total_amount,
    transaction_date,
    title,
    deleted_at
)
VALUES
(
    '09100000-0000-0000-0000-000000000011',
    '09100000-0000-0000-0000-000000000001',
    950001,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Aktif User A',
    NULL
),
(
    '09100000-0000-0000-0000-000000000012',
    '09100000-0000-0000-0000-000000000002',
    950002,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Aktif User B',
    NULL
),
(
    '09100000-0000-0000-0000-000000000013',
    '09100000-0000-0000-0000-000000000001',
    950003,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Terhapus User A',
    now()
);

-- 3. Membuat item transaksi untuk menguji isolasi dan soft delete.
INSERT INTO public.transaction_items (
    id,
    group_id,
    user_id,
    display_no,
    description,
    amount,
    category,
    deleted_at
)
VALUES
(
    '09100000-0000-0000-0000-000000000021',
    '09100000-0000-0000-0000-000000000011',
    '09100000-0000-0000-0000-000000000001',
    960001,
    'Item Aktif User A',
    20000,
    'Belum Dikategorikan',
    NULL
),
(
    '09100000-0000-0000-0000-000000000022',
    '09100000-0000-0000-0000-000000000012',
    '09100000-0000-0000-0000-000000000002',
    960002,
    'Item Aktif User B',
    30000,
    'Belum Dikategorikan',
    NULL
),
(
    '09100000-0000-0000-0000-000000000024',
    '09100000-0000-0000-0000-000000000011',
    '09100000-0000-0000-0000-000000000001',
    960004,
    'Item Soft Deleted',
    10000,
    'Belum Dikategorikan',
    now()
);

-- 4. Menguji RLS sebagai User A.
SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '09100000-0000-0000-0000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"09100000-0000-0000-0000-000000000001","role":"authenticated"}',
    true
);

-- Profil.
SELECT is(
    (
        SELECT count(*)::integer
        FROM public.profiles
    ),
    1,
    'User A hanya dapat membaca profil miliknya'
);

SELECT is(
    (
        SELECT count(*)::integer
        FROM public.profiles
        WHERE user_id = '09100000-0000-0000-0000-000000000002'
    ),
    0,
    'User A tidak dapat membaca profil User B'
);

-- Grup transaksi.
SELECT is(
    (
        SELECT count(*)::integer
        FROM public.transaction_groups
    ),
    1,
    'User A hanya dapat membaca grup aktif miliknya'
);

SELECT is(
    (
        SELECT count(*)::integer
        FROM public.transaction_groups
        WHERE user_id = '09100000-0000-0000-0000-000000000002'
    ),
    0,
    'User A tidak dapat membaca grup User B'
);

SELECT is(
    (
        SELECT count(*)::integer
        FROM public.transaction_groups
        WHERE id = '09100000-0000-0000-0000-000000000013'
    ),
    0,
    'Grup soft deleted tidak dapat dibaca'
);

-- Item transaksi.
SELECT is(
    (
        SELECT count(*)::integer
        FROM public.transaction_items
    ),
    1,
    'User A hanya dapat membaca item aktif miliknya'
);

SELECT is(
    (
        SELECT count(*)::integer
        FROM public.transaction_items
        WHERE user_id = '09100000-0000-0000-0000-000000000002'
    ),
    0,
    'User A tidak dapat membaca item User B'
);

SELECT is(
    (
        SELECT count(*)::integer
        FROM public.transaction_items
        WHERE id = '09100000-0000-0000-0000-000000000024'
    ),
    0,
    'Item soft deleted tidak dapat dibaca'
);

-- Kategori bersifat global untuk pengguna terautentikasi.
SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.categories
    ),
    'User A dapat membaca kategori global'
);

-- 5. Menguji akses tanpa autentikasi.
SET LOCAL ROLE anon;

SELECT set_config(
    'request.jwt.claim.sub',
    '',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{}',
    true
);

SELECT throws_ok(
    $$
    SELECT * FROM public.profiles
    $$,
    '42501',
    NULL,
    'Pengguna anon tidak dapat membaca profil'
);

-- 6. Menguji larangan penulisan langsung.
SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '09100000-0000-0000-0000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"09100000-0000-0000-0000-000000000001","role":"authenticated"}',
    true
);

SELECT throws_ok(
    $$
    INSERT INTO public.profiles (
        user_id,
        tracking_start_date
    )
    VALUES (
        '09100000-0000-0000-0000-000000000001',
        CURRENT_DATE
    )
    $$,
    '42501',
    NULL,
    'Authenticated tidak dapat menulis profil secara langsung'
);

-- Menyelesaikan pengujian dengan role postgres.
SET LOCAL ROLE postgres;

SELECT * FROM finish(true);

ROLLBACK;
