
BEGIN;

SET LOCAL ROLE postgres;

SELECT plan(12);

-- =========================================================
-- 1. FIXTURE USER
-- =========================================================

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
    '10000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-idempotency-user@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);

-- =========================================================
-- 2. PERSIAPAN PROFILE
-- =========================================================

SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 0,
    item_seq = 0
WHERE user_id = '10000000-0000-4000-8000-000000000001';

-- =========================================================
-- 3. REQUEST PERTAMA
-- =========================================================

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '10000000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);

SELECT set_config(
    'fintrack.test_first_response',
    public.save_transaction_group(
        '10000000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '10000000-0000-4000-8000-000000003011',
            'type', 'expense',
            'total_amount', 50000,
            'transaction_date', CURRENT_DATE::text,
            'title', 'Belanja Bulanan',
            'notes', NULL,
            'items', jsonb_build_array(
                jsonb_build_object(
                    'id', '10000000-0000-4000-8000-000000003021',
                    'description', 'Belanja kebutuhan',
                    'amount', 30000,
                    'category', 'Makanan'
                )
            )
        )
    )::text,
    true
);

SELECT is(
    (
        current_setting('fintrack.test_first_response')::jsonb
        ->> 'replayed'
    )::boolean,
    false,
    'Request pertama berhasil tanpa replay'
);

-- =========================================================
-- 4. REPLAY IDENTIK
-- =========================================================

SELECT set_config(
    'fintrack.test_replay_response',
    public.save_transaction_group(
        '10000000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '10000000-0000-4000-8000-000000003011',
            'type', 'expense',
            'total_amount', 50000,
            'transaction_date', CURRENT_DATE::text,
            'title', 'Belanja Bulanan',
            'notes', NULL,
            'items', jsonb_build_array(
                jsonb_build_object(
                    'id', '10000000-0000-4000-8000-000000003021',
                    'description', 'Belanja kebutuhan',
                    'amount', 30000,
                    'category', 'Makanan'
                )
            )
        )
    )::text,
    true
);

SELECT is(
    (
        current_setting('fintrack.test_replay_response')::jsonb
        ->> 'replayed'
    )::boolean,
    true,
    'Request identik dikenali sebagai replay'
);

SELECT is(
    (
        current_setting('fintrack.test_replay_response')::jsonb
        -> 'data'
    ),
    (
        current_setting('fintrack.test_first_response')::jsonb
        -> 'data'
    ),
    'Snapshot replay sama dengan response pertama'
);

-- =========================================================
-- 5. MEMASTIKAN TIDAK ADA DUPLIKASI
-- =========================================================

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT count(*)::integer
        FROM public.transaction_groups
        WHERE user_id = '10000000-0000-4000-8000-000000000001'
          AND id = '10000000-0000-4000-8000-000000003011'
    ),
    1,
    'Replay tidak membuat grup transaksi duplikat'
);

SELECT is(
    (
        SELECT count(*)::integer
        FROM public.transaction_items
        WHERE user_id = '10000000-0000-4000-8000-000000000001'
          AND id = '10000000-0000-4000-8000-000000003021'
    ),
    1,
    'Replay tidak membuat item transaksi duplikat'
);

SELECT is(
    (
        SELECT group_seq
        FROM public.profiles
        WHERE user_id = '10000000-0000-4000-8000-000000000001'
    ),
    1,
    'Replay tidak menambah group_seq'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '10000000-0000-4000-8000-000000000001'
    ),
    1,
    'Replay tidak menambah item_seq'
);

-- =========================================================
-- 6. REQUEST ID SAMA, PAYLOAD BERBEDA
-- =========================================================

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.save_transaction_group(
        '10000000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '10000000-0000-4000-8000-000000003011',
            'type', 'expense',
            'total_amount', 50000,
            'transaction_date', CURRENT_DATE::text,
            'title', 'Payload Berbeda',
            'notes', NULL,
            'items', jsonb_build_array(
                jsonb_build_object(
                    'id', '10000000-0000-4000-8000-000000003021',
                    'description', 'Belanja kebutuhan',
                    'amount', 30000,
                    'category', 'Makanan'
                )
            )
        )
    )
    $$,
    'P0001',
    'idempotency_conflict',
    'Request ID sama dengan payload berbeda ditolak'
);

-- =========================================================
-- 7. REQUEST ID SAMA, OPERASI BERBEDA
-- =========================================================

SET LOCAL ROLE fintrack_core_owner;

SELECT throws_ok(
    $$
    SELECT *
    FROM private.begin_idempotency_request(
        '10000000-0000-4000-8000-000000000001',
        '10000000-0000-4000-8000-000000003001',
        'different_operation',
        '{"sample":"payload"}'::jsonb
    )
    $$,
    'P0001',
    'idempotency_conflict',
    'Request ID sama dengan operasi berbeda ditolak'
);

-- =========================================================
-- 8. PAYLOAD EKUIVALEN SETELAH NORMALISASI
-- =========================================================

SET LOCAL ROLE authenticated;

SELECT set_config(
    'fintrack.test_canonical_response',
    public.save_transaction_group(
        '10000000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '10000000-0000-4000-8000-000000003011',
            'type', 'expense',
            'total_amount', 50000.0,
            'transaction_date', CURRENT_DATE::text,
            'title', 'Belanja Bulanan',
            'notes', NULL,
            'items', jsonb_build_array(
                jsonb_build_object(
                    'id', '10000000-0000-4000-8000-000000003021',
                    'description', 'Belanja kebutuhan',
                    'amount', 30000.0,
                    'category', 'Makanan'
                )
            )
        )
    )::text,
    true
);

SELECT is(
    (
        current_setting('fintrack.test_canonical_response')::jsonb
        ->> 'replayed'
    )::boolean,
    true,
    'Payload ekuivalen setelah normalisasi dikenali sebagai replay'
);

-- =========================================================
-- 9. REQUEST ID BERBEDA, TRANSAKSI BARU
-- =========================================================

SELECT set_config(
    'fintrack.test_new_response',
    public.save_transaction_group(
        '10000000-0000-4000-8000-000000003002',
        jsonb_build_object(
            'id', '10000000-0000-4000-8000-000000003012',
            'type', 'expense',
            'total_amount', 50000,
            'transaction_date', CURRENT_DATE::text,
            'title', 'Belanja Bulanan',
            'notes', NULL,
            'items', jsonb_build_array(
                jsonb_build_object(
                    'id', '10000000-0000-4000-8000-000000003022',
                    'description', 'Belanja kebutuhan',
                    'amount', 30000,
                    'category', 'Makanan'
                )
            )
        )
    )::text,
    true
);

SELECT is(
    (
        current_setting('fintrack.test_new_response')::jsonb
        ->> 'replayed'
    )::boolean,
    false,
    'Request ID berbeda diproses sebagai transaksi baru'
);

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT count(*)::integer
        FROM public.transaction_groups
        WHERE user_id = '10000000-0000-4000-8000-000000000001'
    ),
    2,
    'Request baru menghasilkan grup transaksi kedua'
);

-- =========================================================
-- 10. FINISH
-- =========================================================

SET LOCAL ROLE postgres;

SELECT * FROM finish(true);

ROLLBACK;
