
BEGIN;

SELECT plan(5);


-- DB-25: Update Profile Settings Atomicity Test


-- 1. Membuat pengguna pengujian.
-- Trigger auth.users otomatis membuat profil.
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
    '25100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'db25.atomicity@example.com',
    NULL,
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);

-- 2. Mengatur profil yang sudah dibuat oleh trigger.
SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    display_name = 'Nama Sebelum',
    opening_balance = 1,
    tracking_start_date = CURRENT_DATE - 30,
    onboarded_at = now()
WHERE user_id = '25100000-0000-4000-8000-000000000001';

-- 3. Membuat transaksi pemasukan sebesar batas maksimum
--    safe integer. Saldo awal + pemasukan akan overflow.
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
VALUES (
    '25100000-0000-4000-8000-000000000101',
    '25100000-0000-4000-8000-000000000001',
    1,
    'income',
    9007199254740991,
    CURRENT_DATE - 10,
    'Pendapatan Pengujian Overflow',
    NULL
);

-- 4. Menyimpan snapshot seluruh kolom profil sebelum RPC.
CREATE TEMP TABLE db25_profile_before AS
SELECT to_jsonb(p) AS profile_snapshot
FROM public.profiles AS p
WHERE p.user_id = '25100000-0000-4000-8000-000000000001';


-- 5. Memanggil RPC sebagai authenticated.


SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '25100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"25100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);

-- Request harus gagal karena saldo melampaui safe integer.
SELECT throws_ok(
    $$
        SELECT public.update_profile_settings(
            '25100000-0000-4000-8000-000000000201',
            '{"display_name":"Nama Setelah"}'::jsonb
        );
    $$,
    '22003',
    'amount_out_of_range',
    'Update profil gagal ketika kalkulasi saldo mengalami overflow'
);


-- 6. Memastikan seluruh profil tetap utuh.


RESET ROLE;

SELECT is(
    (
        SELECT to_jsonb(p)
        FROM public.profiles AS p
        WHERE p.user_id = '25100000-0000-4000-8000-000000000001'
    ),
    (
        SELECT profile_snapshot
        FROM db25_profile_before
    ),
    'Seluruh kolom profil tetap sama setelah RPC gagal, termasuk updated_at'
);


-- 7. Memastikan tidak ada idempotency record yang tersimpan.


SELECT is(
    (
        SELECT count(*)::integer
        FROM private.idempotency_requests
        WHERE user_id = '25100000-0000-4000-8000-000000000001'
          AND request_id = '25100000-0000-4000-8000-000000000201'
    ),
    0,
    'Request yang gagal tidak menyimpan idempotency record'
);


-- 8. Menghilangkan penyebab overflow dengan soft delete.


SET LOCAL ROLE fintrack_core_owner;

UPDATE public.transaction_groups
SET deleted_at = now()
WHERE id = '25100000-0000-4000-8000-000000000101'
  AND user_id = '25100000-0000-4000-8000-000000000001';


-- 9. Retry menggunakan request ID yang sama.


SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '25100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"25100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);

SELECT is(
    (
        SELECT public.update_profile_settings(
            '25100000-0000-4000-8000-000000000201',
            '{"display_name":"Nama Setelah"}'::jsonb
        )->'data'->>'display_name'
    ),
    'Nama Setelah',
    'Request ID yang sama dapat digunakan kembali setelah kegagalan'
);


-- 10. Memastikan retry berhasil dicatat.


RESET ROLE;

SELECT is(
    (
        SELECT count(*)::integer
        FROM private.idempotency_requests
        WHERE user_id = '25100000-0000-4000-8000-000000000001'
          AND request_id = '25100000-0000-4000-8000-000000000201'
    ),
    1,
    'Retry yang berhasil menyimpan tepat satu idempotency record'
);

SELECT * FROM finish();

ROLLBACK;
