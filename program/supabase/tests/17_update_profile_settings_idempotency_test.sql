
BEGIN;

-- 1. SETUP FIXTURE

SET LOCAL ROLE postgres;

SELECT plan(25);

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
    '17100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-profile-idempotency@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);


-- 2. SETUP PROFILE BELUM ONBOARDED

SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    display_name = NULL,
    opening_balance = 0,
    tracking_start_date = CURRENT_DATE - 10,
    onboarded_at = NULL,
    group_seq = 0,
    item_seq = 0
WHERE user_id = '17100000-0000-4000-8000-000000000001';


-- 3. SETUP JWT USER

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '17100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"17100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 4. REQUEST UPDATE PROFILE PERTAMA
-- Melengkapi onboarding sekaligus menguji normalisasi nama.

SELECT is(
    (
        public.update_profile_settings(
            '17100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'display_name', '  Aman   Fintrack  ',
                'opening_balance', 500000,
                'tracking_start_date', (CURRENT_DATE - 10)::TEXT
            )
        )->>'replayed'
    ),
    'false',
    'Update profile pertama berhasil tanpa replay'
);


-- 5. PERIKSA HASIL UPDATE PROFILE

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT display_name
        FROM public.profiles
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
    ),
    'Aman Fintrack',
    'Display name dinormalisasi dengan trim dan penggabungan spasi'
);

SELECT is(
    (
        SELECT opening_balance
        FROM public.profiles
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
    ),
    500000::BIGINT,
    'Opening balance berhasil diperbarui'
);

SELECT is(
    (
        SELECT tracking_start_date
        FROM public.profiles
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
    ),
    CURRENT_DATE - 10,
    'Tracking start date berhasil diperbarui'
);

SELECT ok(
    (
        SELECT onboarded_at IS NOT NULL
        FROM public.profiles
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
    ),
    'Onboarding berhasil diselesaikan'
);


-- 6. PERIKSA SNAPSHOT OPERASI PERTAMA

SELECT ok(
    (
        SELECT response_payload @> jsonb_build_object(
            'display_name', 'Aman Fintrack',
            'opening_balance', 500000,
            'tracking_start_date', CURRENT_DATE - 10,
            'current_balance', 500000
        )
        FROM private.idempotency_requests
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
          AND request_id = '17100000-0000-4000-8000-000000003001'
    ),
    'Snapshot menyimpan nilai profil dan current balance yang benar'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
          AND request_id = '17100000-0000-4000-8000-000000003001'
          AND operation = 'update_profile_settings'
          AND completed_at IS NOT NULL
          AND response_payload IS NOT NULL
          AND response_payload ? 'onboarded_at'
          AND response_payload ? 'updated_at'
    ),
    'Record idempotency selesai dan snapshot menyimpan timestamp'
);


-- 7. REPLAY DENGAN PAYLOAD YANG SUDAH DINORMALISASI

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_profile_settings(
            '17100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'display_name', 'Aman Fintrack',
                'opening_balance', 500000,
                'tracking_start_date', (CURRENT_DATE - 10)::TEXT
            )
        )->>'replayed'
    ),
    'true',
    'Payload dengan nama yang sudah dinormalisasi menghasilkan replay'
);


-- 8. PERIKSA SNAPSHOT HASIL REPLAY

SELECT is(
    (
        public.update_profile_settings(
            '17100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'display_name', 'Aman Fintrack',
                'opening_balance', 500000,
                'tracking_start_date', (CURRENT_DATE - 10)::TEXT
            )
        )->'data'->>'display_name'
    ),
    'Aman Fintrack',
    'Replay mengembalikan display name dari snapshot historis'
);

SELECT is(
    (
        public.update_profile_settings(
            '17100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'display_name', 'Aman Fintrack',
                'opening_balance', 500000,
                'tracking_start_date', (CURRENT_DATE - 10)::TEXT
            )
        )->'data'->>'opening_balance'
    ),
    '500000',
    'Replay mengembalikan opening balance dari snapshot historis'
);


SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM private.idempotency_requests
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
          AND request_id = '17100000-0000-4000-8000-000000003001'
    ),
    1,
    'Replay tidak membuat record idempotency duplikat'
);


-- 9. UPDATE PROFILE KEDUA DENGAN REQUEST BARU

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_profile_settings(
            '17100000-0000-4000-8000-000000003002',
            jsonb_build_object(
                'display_name', 'Nama Baru'
            )
        )->>'replayed'
    ),
    'false',
    'Request kedua berhasil memperbarui display name'
);


-- 10. PERIKSA PERUBAHAN PROFIL KEDUA

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT display_name
        FROM public.profiles
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
    ),
    'Nama Baru',
    'Profil menyimpan display name dari request kedua'
);


-- 11. REPLAY REQUEST PERTAMA SETELAH PROFIL BERUBAH

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_profile_settings(
            '17100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'display_name', 'Aman Fintrack',
                'opening_balance', 500000,
                'tracking_start_date', (CURRENT_DATE - 10)::TEXT
            )
        )->>'replayed'
    ),
    'true',
    'Request pertama tetap dapat direplay setelah profil berubah'
);

SELECT is(
    (
        public.update_profile_settings(
            '17100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'display_name', 'Aman Fintrack',
                'opening_balance', 500000,
                'tracking_start_date', (CURRENT_DATE - 10)::TEXT
            )
        )->'data'->>'display_name'
    ),
    'Aman Fintrack',
    'Replay tetap mengembalikan snapshot lama bukan profil terbaru'
);


-- 12. REQUEST ID SAMA DENGAN PAYLOAD BERBEDA

SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '17100000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'display_name', 'Nama Konflik',
            'opening_balance', 500000,
            'tracking_start_date', (CURRENT_DATE - 10)::TEXT
        )
    )
    $$,
    'P0001',
    'idempotency_conflict',
    'Request ID sama dengan payload berbeda ditolak'
);


-- 13. PASTIKAN KONFLIK TIDAK MENGUBAH PROFIL

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT display_name
        FROM public.profiles
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
    ),
    'Nama Baru',
    'Konflik idempotency tidak mengubah profil'
);


-- 14. REQUEST DENGAN PAYLOAD KOSONG

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '17100000-0000-4000-8000-000000003004',
        '{}'::JSONB
    )
    $$,
    '22023',
    'payload_empty',
    'Payload tanpa pengaturan yang diperbarui ditolak'
);


-- 15. PASTIKAN REQUEST GAGAL TIDAK MENINGGALKAN RECORD

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
          AND request_id = '17100000-0000-4000-8000-000000003004'
    ),
    'Payload kosong tidak meninggalkan record idempotency'
);


-- 16. TRACKING DATE MUNDUR TANPA KONFIRMASI

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '17100000-0000-4000-8000-000000003005',
        jsonb_build_object(
            'opening_balance', 600000,
            'tracking_start_date', (CURRENT_DATE - 20)::TEXT
        )
    )
    $$,
    '22023',
    'opening_balance_confirmation_required',
    'Perubahan tracking date ke masa lalu wajib konfirmasi saldo awal'
);


-- 17. PASTIKAN REQUEST GAGAL TIDAK TERSIMPAN

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
          AND request_id = '17100000-0000-4000-8000-000000003005'
    ),
    'Validasi gagal tidak meninggalkan record idempotency'
);


-- 18. RETRY REQUEST YANG SAMA DENGAN KONFIRMASI

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_profile_settings(
            '17100000-0000-4000-8000-000000003005',
            jsonb_build_object(
                'opening_balance', 600000,
                'tracking_start_date', (CURRENT_DATE - 20)::TEXT,
                'confirm_opening_balance', TRUE
            )
        )->>'replayed'
    ),
    'false',
    'Request yang sebelumnya gagal dapat digunakan kembali setelah validasi diperbaiki'
);


-- 19. PERIKSA HASIL RETRY

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
          AND opening_balance = 600000
          AND tracking_start_date = CURRENT_DATE - 20
          AND display_name = 'Nama Baru'
          AND onboarded_at IS NOT NULL
    ),
    'Retry memperbarui saldo awal dan tracking date tanpa mengubah nama atau status onboarding'
);


-- 20. PERIKSA COUNTER TIDAK BERUBAH

SELECT is(
    (
        SELECT group_seq
        FROM public.profiles
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
    ),
    0,
    'Update profile tidak mengubah group sequence'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '17100000-0000-4000-8000-000000000001'
    ),
    0,
    'Update profile tidak mengubah item sequence'
);


-- 21. FINISH

SELECT * FROM finish(true);

ROLLBACK;
