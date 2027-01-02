BEGIN;

-- 1. SETUP FIXTURE

SET LOCAL ROLE postgres;

SELECT plan(13);

-- Empat pengguna untuk mengisolasi skenario pengujian.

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
    '22100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-delete-group-business-a@example.test',
    '',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false, false
),
(
    '00000000-0000-0000-0000-000000000000',
    '22100000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'fintrack-delete-group-business-b@example.test',
    '',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false, false
),
(
    '00000000-0000-0000-0000-000000000000',
    '22100000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'fintrack-delete-group-business-c@example.test',
    '',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false, false
),
(
    '00000000-0000-0000-0000-000000000000',
    '22100000-0000-4000-8000-000000000004',
    'authenticated',
    'authenticated',
    'fintrack-delete-group-business-d@example.test',
    '',
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false, false
);

-- 2. SETUP PROFILE

SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 3,
    item_seq = 0
WHERE user_id = '22100000-0000-4000-8000-000000000001';

UPDATE public.profiles
SET tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 1,
    item_seq = 0
WHERE user_id = '22100000-0000-4000-8000-000000000002';

UPDATE public.profiles
SET tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 3,
    item_seq = 0
WHERE user_id = '22100000-0000-4000-8000-000000000003';

UPDATE public.profiles
SET tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    opening_balance = 1,
    group_seq = 2,
    item_seq = 0
WHERE user_id = '22100000-0000-4000-8000-000000000004';

-- 3. FIXTURE PENGUJIAN PENGHAPUSAN GRUP KOSONG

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
VALUES
(
    '22100000-0000-4000-8000-000000003011',
    '22100000-0000-4000-8000-000000000001',
    1,
    'expense',
    50000,
    CURRENT_DATE,
    'Grup Kosong Target',
    'Pengujian grup tanpa item aktif'
),
(
    '22100000-0000-4000-8000-000000003012',
    '22100000-0000-4000-8000-000000000002',
    1,
    'expense',
    75000,
    CURRENT_DATE,
    'Grup Milik Pengguna B',
    'Pengujian kepemilikan grup'
);

-- 4. FIXTURE PENGUJIAN OVERFLOW AGREGAT

-- Dua grup expense yang tersisa masing-masing bernilai
-- maksimum safe integer. Agregat expense akan melampaui
-- batas safe integer setelah grup target dikeluarkan.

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
VALUES
(
    '22100000-0000-4000-8000-000000003031',
    '22100000-0000-4000-8000-000000000003',
    1,
    'income',
    1,
    CURRENT_DATE,
    'Grup Target Overflow Agregat',
    'Grup yang akan dihapus'
),
(
    '22100000-0000-4000-8000-000000003032',
    '22100000-0000-4000-8000-000000000003',
    2,
    'expense',
    9007199254740991,
    CURRENT_DATE,
    'Grup Expense Overflow A',
    'Fixture batas agregat'
),
(
    '22100000-0000-4000-8000-000000003033',
    '22100000-0000-4000-8000-000000000003',
    3,
    'expense',
    9007199254740991,
    CURRENT_DATE,
    'Grup Expense Overflow B',
    'Fixture batas agregat'
);

-- 5. FIXTURE PENGUJIAN OVERFLOW SALDO

-- Kondisi awal:
-- opening_balance = 1
-- income = 9007199254740991
-- expense = 1
-- balance = 9007199254740991 (masih dalam batas aman).
--
-- Setelah grup expense dihapus:
-- balance = 9007199254740992 (melewati batas aman).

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
VALUES
(
    '22100000-0000-4000-8000-000000003041',
    '22100000-0000-4000-8000-000000000004',
    1,
    'expense',
    1,
    CURRENT_DATE,
    'Grup Expense Target Overflow Saldo',
    'Grup yang akan dihapus'
),
(
    '22100000-0000-4000-8000-000000003042',
    '22100000-0000-4000-8000-000000000004',
    2,
    'income',
    9007199254740991,
    CURRENT_DATE,
    'Grup Income Overflow Saldo',
    'Fixture batas saldo'
);

-- 6. AUTHENTICATED USER CONTEXT

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '22100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"22100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);

-- 7. PENGUJIAN DELETE GROUP TANPA ITEM AKTIF

-- Assertion 1:
-- Penghapusan grup kosong berhasil.

SELECT is(
    (
        public.delete_group(
            '22100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '22100000-0000-4000-8000-000000003011'
            )
        )->>'replayed'
    ),
    'false',
    'Penghapusan grup tanpa item aktif berhasil tanpa replay'
);

SET LOCAL ROLE fintrack_core_owner;

-- Assertion 2:
-- Grup kosong berhasil di-soft-delete.

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '22100000-0000-4000-8000-000000003011'
          AND deleted_at IS NOT NULL
    ),
    'Grup tanpa item aktif berhasil di-soft-delete'
);

-- Assertion 3:
-- Snapshot mencatat nol item yang baru dihapus.

SELECT is(
    (
        SELECT response_payload->>'deleted_items_count'
        FROM private.idempotency_requests
        WHERE user_id = '22100000-0000-4000-8000-000000000001'
          AND request_id = '22100000-0000-4000-8000-000000003001'
    ),
    '0',
    'Snapshot mencatat nol item terhapus pada grup kosong'
);

-- Assertion 4:
-- Grup kosong memang tidak memiliki item.

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE group_id = '22100000-0000-4000-8000-000000003011'
    ),
    0,
    'Grup kosong tetap tidak memiliki item setelah penghapusan'
);

-- 8. PENGUJIAN KEPEMILIKAN GRUP

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.delete_group(
        '22100000-0000-4000-8000-000000003002',
        jsonb_build_object(
            'id', '22100000-0000-4000-8000-000000003012'
        )
    )
    $$,
    'P0002',
    'not_found',
    'Pengguna tidak dapat menghapus grup milik pengguna lain'
);

SET LOCAL ROLE fintrack_core_owner;

-- Assertion 6:
-- Grup milik pengguna B tetap aktif.

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '22100000-0000-4000-8000-000000003012'
          AND user_id = '22100000-0000-4000-8000-000000000002'
          AND deleted_at IS NULL
    ),
    'Grup milik pengguna lain tetap tidak terhapus'
);

-- Assertion 7:
-- Request gagal tidak membuat record idempotency.

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '22100000-0000-4000-8000-000000000001'
          AND request_id = '22100000-0000-4000-8000-000000003002'
          AND operation = 'delete_group'
    ),
    'Request penghapusan grup milik pengguna lain tidak meninggalkan record idempotency'
);

-- 9. PENGUJIAN OVERFLOW AGREGAT EXPENSE

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '22100000-0000-4000-8000-000000000003',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"22100000-0000-4000-8000-000000000003","role":"authenticated"}',
    true
);

-- Assertion 8:
-- Total expense setelah penghapusan melampaui safe integer.

SELECT throws_ok(
    $$
    SELECT public.delete_group(
        '22100000-0000-4000-8000-000000003003',
        jsonb_build_object(
            'id', '22100000-0000-4000-8000-000000003031'
        )
    )
    $$,
    '22003',
    'amount_out_of_range',
    'Penghapusan ditolak ketika agregat expense tersisa melampaui batas aman'
);

SET LOCAL ROLE fintrack_core_owner;

-- Assertion 9:
-- Semua grup pengguna C tetap aktif setelah kegagalan.

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_groups
        WHERE user_id = '22100000-0000-4000-8000-000000000003'
          AND deleted_at IS NULL
    ),
    3,
    'Kegagalan validasi agregat tidak mengubah status grup'
);

-- Assertion 10:
-- Request gagal tidak meninggalkan record idempotency.

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '22100000-0000-4000-8000-000000000003'
          AND request_id = '22100000-0000-4000-8000-000000003003'
          AND operation = 'delete_group'
    ),
    'Request yang gagal akibat overflow agregat tidak meninggalkan record idempotency'
);

-- 10. PENGUJIAN OVERFLOW SALDO

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '22100000-0000-4000-8000-000000000004',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"22100000-0000-4000-8000-000000000004","role":"authenticated"}',
    true
);

-- Assertion 11:
-- Penghapusan expense akan membuat saldo melewati safe integer.

SELECT throws_ok(
    $$
    SELECT public.delete_group(
        '22100000-0000-4000-8000-000000003004',
        jsonb_build_object(
            'id', '22100000-0000-4000-8000-000000003041'
        )
    )
    $$,
    '22003',
    'amount_out_of_range',
    'Penghapusan ditolak ketika saldo akhir melampaui batas aman'
);

SET LOCAL ROLE fintrack_core_owner;

-- Assertion 12:
-- Grup expense target tetap aktif.

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '22100000-0000-4000-8000-000000003041'
          AND user_id = '22100000-0000-4000-8000-000000000004'
          AND deleted_at IS NULL
    ),
    'Grup target tetap aktif setelah validasi overflow saldo gagal'
);

-- Assertion 13:
-- Request gagal tidak meninggalkan record idempotency.

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '22100000-0000-4000-8000-000000000004'
          AND request_id = '22100000-0000-4000-8000-000000003004'
          AND operation = 'delete_group'
    ),
    'Request yang gagal akibat overflow saldo tidak meninggalkan record idempotency'
);

-- 11. FINISH

SELECT * FROM finish(true);

ROLLBACK;
