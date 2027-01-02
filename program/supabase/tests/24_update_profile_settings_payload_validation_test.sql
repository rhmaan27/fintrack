BEGIN;

SELECT plan(16);


-- 1. SETUP FIXTURE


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
    '24100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-profile-payload-a@example.test',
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
    '24100000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'fintrack-profile-payload-b@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);


-- 2. SETUP PROFIL


SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    display_name = 'Pengujian DB24',
    opening_balance = 100000,
    tracking_start_date = CURRENT_DATE - 30,
    onboarded_at = now()
WHERE user_id = '24100000-0000-4000-8000-000000000001';

UPDATE public.profiles
SET
    display_name = NULL,
    opening_balance = 0,
    tracking_start_date = CURRENT_DATE - 30,
    onboarded_at = NULL
WHERE user_id = '24100000-0000-4000-8000-000000000002';


-- 3. SETUP AUTHENTICATED USER


SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '24100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"24100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 4. VALIDASI PAYLOAD BUKAN OBJECT


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000001',
        NULL::jsonb
    )
    $$,
    '22023',
    'payload_invalid',
    'Payload NULL ditolak'
);


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000002',
        jsonb_build_array('display_name')
    )
    $$,
    '22023',
    'payload_invalid',
    'Payload berbentuk array ditolak'
);


-- 5. VALIDASI KEY PAYLOAD


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000003',
        jsonb_build_object('unknown_field', 'value')
    )
    $$,
    '22023',
    'payload_key_unknown',
    'Key yang tidak dikenal ditolak'
);


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000004',
        jsonb_build_object('user_id', '24100000-0000-4000-8000-000000000001')
    )
    $$,
    '22023',
    'payload_field_forbidden',
    'Key user_id yang dilarang ditolak'
);


-- 6. VALIDASI TIPE DISPLAY NAME


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000005',
        jsonb_build_object('display_name', 123)
    )
    $$,
    '22023',
    'text_invalid',
    'Display name dengan tipe selain string ditolak'
);


-- 7. VALIDASI CONTROL CHARACTER DISPLAY NAME


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000006',
        jsonb_build_object('display_name', 'Nama' || chr(1) || 'Tidak Valid')
    )
    $$,
    '22023',
    'text_control_character',
    'Display name yang mengandung control character ditolak'
);


-- 8. VALIDASI FORMAT OPENING BALANCE


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000007',
        jsonb_build_object('opening_balance', '100000')
    )
    $$,
    '22023',
    'amount_invalid',
    'Opening balance dengan tipe string ditolak'
);


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000008',
        jsonb_build_object('opening_balance', -1)
    )
    $$,
    '22023',
    'amount_invalid',
    'Opening balance negatif ditolak'
);


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000009',
        jsonb_build_object('opening_balance', 1000.5)
    )
    $$,
    '22023',
    'amount_invalid',
    'Opening balance desimal ditolak'
);


-- 9. VALIDASI TIPE DAN FORMAT TRACKING DATE


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000010',
        jsonb_build_object('tracking_start_date', 20261201)
    )
    $$,
    '22023',
    'date_invalid',
    'Tracking date dengan tipe selain string ditolak'
);


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000011',
        jsonb_build_object('tracking_start_date', '01-12-2026')
    )
    $$,
    '22023',
    'date_invalid',
    'Tracking date dengan format selain YYYY-MM-DD ditolak'
);


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000012',
        jsonb_build_object('tracking_start_date', '2026-02-30')
    )
    $$,
    '22023',
    'date_invalid',
    'Tracking date dengan tanggal kalender tidak valid ditolak'
);


-- 10. VALIDASI CONFIRMATION


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000013',
        jsonb_build_object(
            'display_name', 'Nama Valid',
            'confirm_opening_balance', 'true'
        )
    )
    $$,
    '22023',
    'confirmation_invalid',
    'Confirmation dengan tipe selain boolean ditolak'
);


-- 11. VALIDASI KELENGKAPAN ONBOARDING


SELECT set_config(
    'request.jwt.claim.sub',
    '24100000-0000-4000-8000-000000000002',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"24100000-0000-4000-8000-000000000002","role":"authenticated"}',
    true
);


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000014',
        jsonb_build_object('opening_balance', 100000)
    )
    $$,
    '22023',
    'onboarding_fields_required',
    'Onboarding tanpa tracking date ditolak'
);


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '24150000-0000-4000-8000-000000000015',
        jsonb_build_object(
            'tracking_start_date',
            (CURRENT_DATE - 10)::TEXT
        )
    )
    $$,
    '22023',
    'onboarding_fields_required',
    'Onboarding tanpa opening balance ditolak'
);


-- 12. PASTIKAN KEGAGALAN TIDAK MENINGGALKAN IDEMPOTENCY RECORD


SET LOCAL ROLE postgres;

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE (
            user_id = '24100000-0000-4000-8000-000000000001'
            AND request_id IN (
                '24150000-0000-4000-8000-000000000001',
                '24150000-0000-4000-8000-000000000002',
                '24150000-0000-4000-8000-000000000003',
                '24150000-0000-4000-8000-000000000004',
                '24150000-0000-4000-8000-000000000005',
                '24150000-0000-4000-8000-000000000006',
                '24150000-0000-4000-8000-000000000007',
                '24150000-0000-4000-8000-000000000008',
                '24150000-0000-4000-8000-000000000009',
                '24150000-0000-4000-8000-000000000010',
                '24150000-0000-4000-8000-000000000011',
                '24150000-0000-4000-8000-000000000012',
                '24150000-0000-4000-8000-000000000013'
            )
        )
        OR (
            user_id = '24100000-0000-4000-8000-000000000002'
            AND request_id IN (
                '24150000-0000-4000-8000-000000000014',
                '24150000-0000-4000-8000-000000000015'
            )
        )
    ),
    'Seluruh validasi payload gagal tanpa meninggalkan idempotency record'
);


-- FINISH


SELECT * FROM finish(true);

ROLLBACK;
