BEGIN;

-- 1. SETUP FIXTURE

SET LOCAL ROLE postgres;

SELECT plan(9);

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
    '20100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-delete-item-business@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);


-- 2. SETUP PROFILE, GROUP, DAN DUA ITEM

SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 1,
    item_seq = 2
WHERE user_id = '20100000-0000-4000-8000-000000000001';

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
    '20100000-0000-4000-8000-000000003011',
    '20100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Uji Business Rules Delete Item',
    NULL
);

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
    '20100000-0000-4000-8000-000000003021',
    '20100000-0000-4000-8000-000000000001',
    '20100000-0000-4000-8000-000000003011',
    1,
    'Item A',
    30000,
    'Makanan'
),
(
    '20100000-0000-4000-8000-000000003022',
    '20100000-0000-4000-8000-000000000001',
    '20100000-0000-4000-8000-000000003011',
    2,
    'Item B',
    40000,
    'Makanan'
);


-- 3. SETUP JWT USER

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '20100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"20100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 4. DELETE ITEM A

SELECT is(
    (
        public.delete_item(
            '20100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '20100000-0000-4000-8000-000000003021'
            )
        )->>'replayed'
    ),
    'false',
    'Penghapusan Item A berhasil tanpa replay'
);


-- 5. MEMERIKSA KONDISI ITEM SETELAH DELETE

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '20100000-0000-4000-8000-000000003021'
          AND user_id = '20100000-0000-4000-8000-000000000001'
          AND group_id = '20100000-0000-4000-8000-000000003011'
          AND deleted_at IS NOT NULL
    ),
    'Item A berhasil dihapus secara soft delete'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '20100000-0000-4000-8000-000000003021'
          AND display_no = 1
          AND description = 'Item A'
          AND amount = 30000
          AND category = 'Makanan'
          AND deleted_at IS NOT NULL
    ),
    'Data dan identitas Item A tetap dipertahankan setelah penghapusan'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '20100000-0000-4000-8000-000000003022'
          AND user_id = '20100000-0000-4000-8000-000000000001'
          AND group_id = '20100000-0000-4000-8000-000000003011'
          AND display_no = 2
          AND description = 'Item B'
          AND amount = 40000
          AND category = 'Makanan'
          AND deleted_at IS NULL
    ),
    'Item B tetap aktif dan tidak berubah'
);


-- 6. MEMERIKSA TOTAL GRUP DAN ITEM AKTIF

SELECT is(
    (
        SELECT total_amount
        FROM public.transaction_groups
        WHERE id = '20100000-0000-4000-8000-000000003011'
          AND user_id = '20100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    ),
    100000::BIGINT,
    'Total grup tetap Rp100.000 setelah penghapusan item'
);

SELECT is(
    (
        SELECT COALESCE(SUM(amount), 0)::BIGINT
        FROM public.transaction_items
        WHERE group_id = '20100000-0000-4000-8000-000000003011'
          AND user_id = '20100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    ),
    40000::BIGINT,
    'Total item aktif berkurang menjadi Rp40.000'
);


-- 7. MEMERIKSA NILAI UNALLOCATED

SELECT is(
    (
        SELECT
            tg.total_amount
            - COALESCE(
                SUM(ti.amount) FILTER (
                    WHERE ti.deleted_at IS NULL
                ),
                0
            )::BIGINT
        FROM public.transaction_groups AS tg
        LEFT JOIN public.transaction_items AS ti
            ON ti.group_id = tg.id
           AND ti.user_id = tg.user_id
        WHERE tg.id = '20100000-0000-4000-8000-000000003011'
          AND tg.user_id = '20100000-0000-4000-8000-000000000001'
          AND tg.deleted_at IS NULL
        GROUP BY tg.id, tg.total_amount
    ),
    60000::BIGINT,
    'Unallocated bertambah menjadi Rp60.000 setelah Item A dihapus'
);


-- 8. MEMERIKSA COUNTER ITEM

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '20100000-0000-4000-8000-000000000001'
    ),
    2,
    'Counter item tetap dua setelah penghapusan'
);


-- 9. MEMERIKSA SNAPSHOT IDEMPOTENCY

SELECT is(
    (
        SELECT response_payload
        FROM private.idempotency_requests
        WHERE user_id = '20100000-0000-4000-8000-000000000001'
          AND request_id = '20100000-0000-4000-8000-000000003001'
          AND operation = 'delete_item'
          AND completed_at IS NOT NULL
    ),
    (
        SELECT jsonb_build_object(
            'id', '20100000-0000-4000-8000-000000003021',
            'group_id', '20100000-0000-4000-8000-000000003011',
            'display_no', 1,
            'description', 'Item A',
            'amount', 30000,
            'category', 'Makanan',
            'deleted_at', ti.deleted_at
        )
        FROM public.transaction_items AS ti
        WHERE ti.id = '20100000-0000-4000-8000-000000003021'
    ),
    'Snapshot idempotency menyimpan data Item A setelah penghapusan'
);


-- 10. SELESAI

SELECT * FROM finish(true);

ROLLBACK;
