
BEGIN;

-- 1. SETUP FIXTURE

SET LOCAL ROLE postgres;

SELECT plan(12);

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
    '21100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-update-group-total-business@example.test',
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

UPDATE public.profiles
SET tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 1,
    item_seq = 3
WHERE user_id = '21100000-0000-4000-8000-000000000001';

INSERT INTO public.transaction_groups (
    id,
    user_id,
    display_no,
    type,
    total_amount,
    transaction_date,
    title,
    notes
)
VALUES (
    '21100000-0000-4000-8000-000000003011',
    '21100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Uji Business Rules Update Total',
    'Catatan awal DB-21'
);

-- Dua item aktif dengan jumlah Rp50.000.

INSERT INTO public.transaction_items (
    id,
    user_id,
    group_id,
    display_no,
    description,
    amount,
    category
)
VALUES
(
    '21100000-0000-4000-8000-000000003021',
    '21100000-0000-4000-8000-000000000001',
    '21100000-0000-4000-8000-000000003011',
    1,
    'Item Aktif A',
    20000,
    'Makanan'
),
(
    '21100000-0000-4000-8000-000000003022',
    '21100000-0000-4000-8000-000000000001',
    '21100000-0000-4000-8000-000000003011',
    2,
    'Item Aktif B',
    30000,
    'Makanan'
);

-- Satu item terhapus untuk memastikan item ini
-- tidak ikut dihitung dalam total item aktif.

INSERT INTO public.transaction_items (
    id,
    user_id,
    group_id,
    display_no,
    description,
    amount,
    category,
    deleted_at
)
VALUES (
    '21100000-0000-4000-8000-000000003023',
    '21100000-0000-4000-8000-000000000001',
    '21100000-0000-4000-8000-000000003011',
    3,
    'Item Terhapus',
    40000,
    'Makanan',
    now()
);

-- 2. AUTHENTICATED USER CONTEXT

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '21100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"21100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);

-- 3. BUSINESS RULE TESTS

-- Assertion 1:
-- Total grup boleh diperbarui tepat sama dengan jumlah item aktif.

SELECT is(
    (
        public.update_group_total(
            '21100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '21100000-0000-4000-8000-000000003011',
                'total_amount', 50000
            )
        )->>'replayed'
    ),
    'false',
    'Total grup boleh diperbarui tepat sama dengan jumlah item aktif'
);

SET LOCAL ROLE fintrack_core_owner;

-- Assertion 2:
-- Total grup berhasil berubah menjadi Rp50.000.

SELECT is(
    (
        SELECT total_amount
        FROM public.transaction_groups
        WHERE id = '21100000-0000-4000-8000-000000003011'
    ),
    50000::BIGINT,
    'Total grup berhasil diperbarui menjadi 50000'
);

-- Assertion 3:
-- Unallocated menjadi nol karena seluruh total sudah dialokasikan.

SELECT is(
    (
        SELECT response_payload->>'unallocated_amount'
        FROM private.idempotency_requests
        WHERE user_id = '21100000-0000-4000-8000-000000000001'
          AND request_id = '21100000-0000-4000-8000-000000003001'
    ),
    '0',
    'Unallocated menjadi 0 ketika total grup sama dengan jumlah item aktif'
);

-- Assertion 4:
-- Total grup dapat dinaikkan menjadi Rp80.000.

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_group_total(
            '21100000-0000-4000-8000-000000003002',
            jsonb_build_object(
                'id', '21100000-0000-4000-8000-000000003011',
                'total_amount', 80000
            )
        )->>'replayed'
    ),
    'false',
    'Total grup dapat dinaikkan melebihi jumlah item aktif'
);

SET LOCAL ROLE fintrack_core_owner;

-- Assertion 5:
-- Total grup berhasil berubah menjadi Rp80.000.

SELECT is(
    (
        SELECT total_amount
        FROM public.transaction_groups
        WHERE id = '21100000-0000-4000-8000-000000003011'
    ),
    80000::BIGINT,
    'Total grup berhasil diperbarui menjadi 80000'
);

-- Assertion 6:
-- Unallocated menjadi Rp30.000.

SELECT is(
    (
        SELECT response_payload->>'unallocated_amount'
        FROM private.idempotency_requests
        WHERE user_id = '21100000-0000-4000-8000-000000000001'
          AND request_id = '21100000-0000-4000-8000-000000003002'
    ),
    '30000',
    'Unallocated menjadi 30000 setelah total grup dinaikkan'
);

-- Assertion 7:
-- Total di bawah jumlah item aktif harus ditolak.

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.update_group_total(
        '21100000-0000-4000-8000-000000003003',
        jsonb_build_object(
            'id', '21100000-0000-4000-8000-000000003011',
            'total_amount', 49999
        )
    )
    $$,
    '23514',
    'items_exceed_total',
    'Total grup di bawah jumlah item aktif ditolak'
);

SET LOCAL ROLE fintrack_core_owner;

-- Assertion 8:
-- Penolakan update tidak mengubah total grup sebelumnya.

SELECT is(
    (
        SELECT total_amount
        FROM public.transaction_groups
        WHERE id = '21100000-0000-4000-8000-000000003011'
    ),
    80000::BIGINT,
    'Penolakan update tidak mengubah total grup sebelumnya'
);

-- Assertion 9:
-- Jumlah item aktif tetap Rp50.000 dan item terhapus tetap utuh.

SELECT ok(
    (
        SELECT count(*) = 2
           AND COALESCE(sum(amount), 0) = 50000
        FROM public.transaction_items
        WHERE group_id = '21100000-0000-4000-8000-000000003011'
          AND user_id = '21100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    )
    AND EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '21100000-0000-4000-8000-000000003023'
          AND description = 'Item Terhapus'
          AND amount = 40000
          AND deleted_at IS NOT NULL
    ),
    'Dua item aktif tetap berjumlah 50000 dan item terhapus tetap utuh'
);

-- Assertion 10:
-- Identitas dan data kedua item aktif tidak berubah.

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '21100000-0000-4000-8000-000000003021'
          AND display_no = 1
          AND description = 'Item Aktif A'
          AND amount = 20000
          AND category = 'Makanan'
          AND deleted_at IS NULL
    )
    AND EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '21100000-0000-4000-8000-000000003022'
          AND display_no = 2
          AND description = 'Item Aktif B'
          AND amount = 30000
          AND category = 'Makanan'
          AND deleted_at IS NULL
    ),
    'Identitas dan data kedua item aktif tetap utuh setelah pembaruan total grup'
);

-- Assertion 11:
-- Metadata grup tidak berubah.

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '21100000-0000-4000-8000-000000003011'
          AND display_no = 1
          AND type = 'expense'
          AND transaction_date = CURRENT_DATE
          AND title = 'Grup Uji Business Rules Update Total'
          AND notes = 'Catatan awal DB-21'
    ),
    'Metadata grup tidak berubah setelah seluruh operasi update'
);

-- Assertion 12:
-- Request yang ditolak tidak meninggalkan record idempotency.

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '21100000-0000-4000-8000-000000000001'
          AND request_id = '21100000-0000-4000-8000-000000003003'
          AND operation = 'update_group_total'
    ),
    'Request yang ditolak tidak meninggalkan record idempotency'
);

-- 4. FINISH

SELECT * FROM finish(true);

ROLLBACK;
