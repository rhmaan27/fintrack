
BEGIN;

SELECT plan(12);

-- DB-26: Update Profile Settings User Isolation Test

-- ID pengguna dan request khusus DB-26.
-- Seluruh perubahan dibatalkan melalui ROLLBACK.

-- 1. Membuat dua pengguna pengujian.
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
VALUES
(
    '00000000-0000-0000-0000-000000000000',
    '26100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'db26.user.a@example.test',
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
    '26100000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'db26.user.b@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);

-- 2. Menyiapkan kedua profil yang dibuat oleh trigger.
SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    display_name = 'Nama Awal A',
    opening_balance = 0,
    tracking_start_date = CURRENT_DATE - 30,
    onboarded_at = now()
WHERE user_id = '26100000-0000-4000-8000-000000000001';

UPDATE public.profiles
SET
    display_name = 'Nama Awal B',
    opening_balance = 0,
    tracking_start_date = CURRENT_DATE - 30,
    onboarded_at = now()
WHERE user_id = '26100000-0000-4000-8000-000000000002';

-- 3. User A menggunakan request ID bersama.
SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '26100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"26100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);

SELECT is(
    (
        SELECT (
            public.update_profile_settings(
                '26100000-0000-4000-8000-000000000201',
                '{"display_name":"Nama Pertama A"}'::jsonb
            )->>'replayed'
        )
    ),
    'false',
    'User A membuat request baru menggunakan request ID bersama'
);

SELECT is(
    (
        SELECT public.update_profile_settings(
            '26100000-0000-4000-8000-000000000202',
            '{"display_name":"Nama Kedua A"}'::jsonb
        )->'data'->>'display_name'
    ),
    'Nama Kedua A',
    'User A hanya memperbarui profil miliknya'
);

-- 4. User B menggunakan request ID yang sama dengan User A.
SELECT set_config(
    'request.jwt.claim.sub',
    '26100000-0000-4000-8000-000000000002',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"26100000-0000-4000-8000-000000000002","role":"authenticated"}',
    true
);

SELECT is(
    (
        SELECT (
            public.update_profile_settings(
                '26100000-0000-4000-8000-000000000201',
                '{"display_name":"Nama Pertama B"}'::jsonb
            )->>'replayed'
        )
    ),
    'false',
    'User B dapat menggunakan request ID yang sama tanpa me-replay request User A'
);

SELECT is(
    (
        SELECT public.update_profile_settings(
            '26100000-0000-4000-8000-000000000202',
            '{"display_name":"Nama Kedua B"}'::jsonb
        )->'data'->>'display_name'
    ),
    'Nama Kedua B',
    'User B hanya memperbarui profil miliknya'
);

-- 5. Memastikan kedua pengguna memiliki catatan idempotency terpisah.
RESET ROLE;

SELECT is(
    (
        SELECT count(*)::integer
        FROM private.idempotency_requests
        WHERE request_id = '26100000-0000-4000-8000-000000000201'
          AND operation = 'update_profile_settings'
    ),
    2,
    'Request ID yang sama menghasilkan dua catatan untuk dua pengguna berbeda'
);

-- 6. Mengubah kembali profil kedua pengguna menggunakan request baru.
SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '26100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"26100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);

SELECT is(
    (
        SELECT public.update_profile_settings(
            '26100000-0000-4000-8000-000000000203',
            '{"display_name":"Nama Terbaru A"}'::jsonb
        )->'data'->>'display_name'
    ),
    'Nama Terbaru A',
    'User A dapat membuat perubahan baru setelah request pertamanya'
);

SELECT set_config(
    'request.jwt.claim.sub',
    '26100000-0000-4000-8000-000000000002',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"26100000-0000-4000-8000-000000000002","role":"authenticated"}',
    true
);

SELECT is(
    (
        SELECT public.update_profile_settings(
            '26100000-0000-4000-8000-000000000203',
            '{"display_name":"Nama Terbaru B"}'::jsonb
        )->'data'->>'display_name'
    ),
    'Nama Terbaru B',
    'User B dapat membuat perubahan baru setelah request pertamanya'
);

-- Kembalikan konteks autentikasi ke User A.
SELECT set_config(
    'request.jwt.claim.sub',
    '26100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"26100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);

-- 7. Replay request pertama milik User A.
-- Hasil harus berupa snapshot historis User A.
SELECT is(
    (
        SELECT (
            public.update_profile_settings(
                '26100000-0000-4000-8000-000000000201',
                '{"display_name":"Nama Pertama A"}'::jsonb
            )->>'replayed'
        )
    ),
    'true',
    'User A mendapatkan replay dari request miliknya sendiri'
);

SELECT is(
    (
        SELECT public.update_profile_settings(
            '26100000-0000-4000-8000-000000000201',
            '{"display_name":"Nama Pertama A"}'::jsonb
        )->'data'->>'display_name'
    ),
    'Nama Pertama A',
    'Replay User A mengembalikan snapshot historis User A'
);

-- 8. Replay request pertama milik User B.
SELECT set_config(
    'request.jwt.claim.sub',
    '26100000-0000-4000-8000-000000000002',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"26100000-0000-4000-8000-000000000002","role":"authenticated"}',
    true
);

SELECT is(
    (
        SELECT (
            public.update_profile_settings(
                '26100000-0000-4000-8000-000000000201',
                '{"display_name":"Nama Pertama B"}'::jsonb
            )->>'replayed'
        )
    ),
    'true',
    'User B mendapatkan replay dari request miliknya sendiri'
);

SELECT is(
    (
        SELECT public.update_profile_settings(
            '26100000-0000-4000-8000-000000000201',
            '{"display_name":"Nama Pertama B"}'::jsonb
        )->'data'->>'display_name'
    ),
    'Nama Pertama B',
    'Replay User B mengembalikan snapshot historis User B'
);

-- 9. Memastikan keadaan akhir kedua profil tetap terisolasi.
RESET ROLE;

SELECT is(
    (
        SELECT jsonb_object_agg(
            CASE
                WHEN user_id = '26100000-0000-4000-8000-000000000001'
                THEN 'user_a'
                ELSE 'user_b'
            END,
            display_name
        )
        FROM public.profiles
        WHERE user_id IN (
            '26100000-0000-4000-8000-000000000001',
            '26100000-0000-4000-8000-000000000002'
        )
    ),
    '{"user_a":"Nama Terbaru A","user_b":"Nama Terbaru B"}'::jsonb,
    'Perubahan akhir User A dan User B tetap terpisah'
);

SELECT * FROM finish();

ROLLBACK;
