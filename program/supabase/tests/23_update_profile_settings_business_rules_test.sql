
BEGIN;


-- 1. SETUP FIXTURE


SET LOCAL ROLE postgres;

SELECT plan(13);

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
    '23100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-profile-business-a@example.test',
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
    '23100000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'fintrack-profile-business-b@example.test',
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
    '23100000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'fintrack-profile-business-c@example.test',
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
    '23100000-0000-4000-8000-000000000004',
    'authenticated',
    'authenticated',
    'fintrack-profile-business-d@example.test',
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
    display_name = 'Pengujian DB23',
    opening_balance = 100000,
    tracking_start_date = CURRENT_DATE - 30,
    onboarded_at = now(),
    group_seq = 0,
    item_seq = 0
WHERE user_id IN (
    '23100000-0000-4000-8000-000000000001',
    '23100000-0000-4000-8000-000000000002',
    '23100000-0000-4000-8000-000000000003',
    '23100000-0000-4000-8000-000000000004'
);



-- 3. SETUP TRANSAKSI UNTUK VALIDASI TRACKING DATE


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
    '23110000-0000-4000-8000-000000000001',
    '23100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE - 10,
    'Transaksi aktif tertua',
    NULL
),
(
    '23110000-0000-4000-8000-000000000002',
    '23100000-0000-4000-8000-000000000001',
    2,
    'expense',
    100000,
    CURRENT_DATE - 20,
    'Transaksi yang sudah dihapus',
    now()
);



-- 4. SETUP AGREGAT INCOME OVERFLOW


INSERT INTO public.transaction_groups (
    id,
    user_id,
    display_no,
    type,
    total_amount,
    transaction_date,
    title
)
VALUES
(
    '23120000-0000-4000-8000-000000000001',
    '23100000-0000-4000-8000-000000000002',
    1,
    'income',
    9007199254740991,
    CURRENT_DATE - 5,
    'Income maksimum'
),
(
    '23120000-0000-4000-8000-000000000002',
    '23100000-0000-4000-8000-000000000002',
    2,
    'income',
    1,
    CURRENT_DATE - 4,
    'Income tambahan'
);



-- 5. SETUP AGREGAT EXPENSE OVERFLOW


INSERT INTO public.transaction_groups (
    id,
    user_id,
    display_no,
    type,
    total_amount,
    transaction_date,
    title
)
VALUES
(
    '23130000-0000-4000-8000-000000000001',
    '23100000-0000-4000-8000-000000000003',
    1,
    'expense',
    9007199254740991,
    CURRENT_DATE - 5,
    'Expense maksimum'
),
(
    '23130000-0000-4000-8000-000000000002',
    '23100000-0000-4000-8000-000000000003',
    2,
    'expense',
    1,
    CURRENT_DATE - 4,
    'Expense tambahan'
);



-- 6. SETUP BALANCE OVERFLOW


UPDATE public.profiles
SET opening_balance = 9007199254740991
WHERE user_id = '23100000-0000-4000-8000-000000000004';

INSERT INTO public.transaction_groups (
    id,
    user_id,
    display_no,
    type,
    total_amount,
    transaction_date,
    title
)
VALUES
(
    '23140000-0000-4000-8000-000000000001',
    '23100000-0000-4000-8000-000000000004',
    1,
    'income',
    1,
    CURRENT_DATE - 5,
    'Income pemicu balance overflow'
);



-- 7. VALIDASI DISPLAY NAME KOSONG


SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '23100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"23100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);

SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '23150000-0000-4000-8000-000000000001',
        jsonb_build_object('display_name', '   ')
    )
    $$,
    '22023',
    'text_empty',
    'Display name kosong setelah normalisasi ditolak'
);



-- 8. VALIDASI DISPLAY NAME TERLALU PANJANG


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '23150000-0000-4000-8000-000000000002',
        jsonb_build_object('display_name', repeat('A', 51))
    )
    $$,
    '22023',
    'text_too_long',
    'Display name lebih dari 50 karakter ditolak'
);



-- 9. VALIDASI OPENING BALANCE MELEBIHI SAFE INTEGER


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '23150000-0000-4000-8000-000000000003',
        jsonb_build_object(
            'opening_balance',
            9007199254740992
        )
    )
    $$,
    '22003',
    'amount_out_of_range',
    'Opening balance melebihi safe integer ditolak'
);



-- 10. VALIDASI TRACKING DATE MASA DEPAN


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '23150000-0000-4000-8000-000000000004',
        jsonb_build_object(
            'tracking_start_date',
            (CURRENT_DATE + 1)::TEXT
        )
    )
    $$,
    '22023',
    'date_in_future',
    'Tracking start date di masa depan ditolak'
);



-- 11. VALIDASI TRACKING DATE MELEWATI TRANSAKSI AKTIF TERTUA


SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '23150000-0000-4000-8000-000000000005',
        jsonb_build_object(
            'tracking_start_date',
            (CURRENT_DATE - 5)::TEXT
        )
    )
    $$,
    '22023',
    'tracking_start_date_after_oldest_transaction',
    'Tracking date tidak boleh melewati transaksi aktif tertua'
);



-- 12. VALIDASI KEGAGALAN TIDAK MENINGGALKAN IDEMPOTENCY RECORD


SET LOCAL ROLE postgres;

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '23100000-0000-4000-8000-000000000001'
          AND request_id IN (
              '23150000-0000-4000-8000-000000000001',
              '23150000-0000-4000-8000-000000000002',
              '23150000-0000-4000-8000-000000000003',
              '23150000-0000-4000-8000-000000000004',
              '23150000-0000-4000-8000-000000000005'
          )
    ),
    'Validasi input gagal tidak meninggalkan record idempotency'
);



-- 13. TRACKING DATE MENGABAIKAN GRUP SOFT-DELETED


SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_profile_settings(
            '23150000-0000-4000-8000-000000000006',
            jsonb_build_object(
                'tracking_start_date',
                (CURRENT_DATE - 10)::TEXT
            )
        )->>'replayed'
    ),
    'false',
    'Tracking date dapat disesuaikan berdasarkan transaksi aktif saja'
);



-- 14. PERIKSA TRACKING DATE BERHASIL DIPERBARUI


SET LOCAL ROLE postgres;

SELECT is(
    (
        SELECT tracking_start_date
        FROM public.profiles
        WHERE user_id = '23100000-0000-4000-8000-000000000001'
    ),
    CURRENT_DATE - 10,
    'Transaksi soft-deleted tidak menghalangi perubahan tracking date'
);



-- 15. AGREGAT INCOME MELEBIHI SAFE INTEGER


SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '23100000-0000-4000-8000-000000000002',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"23100000-0000-4000-8000-000000000002","role":"authenticated"}',
    true
);

SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '23150000-0000-4000-8000-000000000007',
        jsonb_build_object('display_name', 'Income Overflow')
    )
    $$,
    '22003',
    'amount_out_of_range',
    'Agregat income melebihi safe integer ditolak'
);



-- 16. AGREGAT EXPENSE MELEBIHI SAFE INTEGER


SELECT set_config(
    'request.jwt.claim.sub',
    '23100000-0000-4000-8000-000000000003',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"23100000-0000-4000-8000-000000000003","role":"authenticated"}',
    true
);

SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '23150000-0000-4000-8000-000000000008',
        jsonb_build_object('display_name', 'Expense Overflow')
    )
    $$,
    '22003',
    'amount_out_of_range',
    'Agregat expense melebihi safe integer ditolak'
);



-- 17. CURRENT BALANCE MELEBIHI SAFE INTEGER


SELECT set_config(
    'request.jwt.claim.sub',
    '23100000-0000-4000-8000-000000000004',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"23100000-0000-4000-8000-000000000004","role":"authenticated"}',
    true
);

SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '23150000-0000-4000-8000-000000000009',
        jsonb_build_object('display_name', 'Balance Overflow')
    )
    $$,
    '22003',
    'amount_out_of_range',
    'Current balance melebihi safe integer ditolak'
);



-- 18. PASTIKAN BALANCE OVERFLOW TIDAK MENGUBAH PROFIL


SET LOCAL ROLE postgres;

SELECT is(
    (
        SELECT opening_balance
        FROM public.profiles
        WHERE user_id = '23100000-0000-4000-8000-000000000004'
    ),
    9007199254740991::BIGINT,
    'Kegagalan perhitungan balance tidak mengubah opening balance'
);



-- 19. PASTIKAN BALANCE OVERFLOW TIDAK MENINGGALKAN RECORD


SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '23100000-0000-4000-8000-000000000004'
          AND request_id = '23150000-0000-4000-8000-000000000009'
    ),
    'Balance overflow tidak meninggalkan record idempotency'
);



-- FINISH


SELECT * FROM finish(true);

ROLLBACK;
