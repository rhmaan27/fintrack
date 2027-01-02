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
    '19100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-update-item-business@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);


-- 2. SETUP PROFILE, GROUP, DAN DUA ITEM AWAL

SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 1,
    item_seq = 2
WHERE user_id = '19100000-0000-4000-8000-000000000001';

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
    '19100000-0000-4000-8000-000000003011',
    '19100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Uji Business Rules Update Item',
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
    '19100000-0000-4000-8000-000000003021',
    '19100000-0000-4000-8000-000000000001',
    '19100000-0000-4000-8000-000000003011',
    1,
    'Item A',
    30000,
    'Makanan'
),
(
    '19100000-0000-4000-8000-000000003022',
    '19100000-0000-4000-8000-000000000001',
    '19100000-0000-4000-8000-000000003011',
    2,
    'Item B',
    40000,
    'Makanan'
);


-- 3. SETUP JWT USER

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '19100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"19100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 4. UPDATE YANG MELAMPAUI TOTAL GRUP

SELECT throws_ok(
    $$
    SELECT public.update_item(
        '19100000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '19100000-0000-4000-8000-000000003021',
            'description', 'Item A Melebihi Batas',
            'amount', 60001,
            'category', 'Makanan'
        )
    )
    $$,
    '22023',
    'items_exceed_total',
    'Update ditolak ketika total item aktif melebihi total grup'
);


-- 5. MEMERIKSA KONDISI SETELAH UPDATE DITOLAK

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '19100000-0000-4000-8000-000000003021'
          AND amount = 30000
          AND description = 'Item A'
          AND deleted_at IS NULL
    ),
    'Item A tetap tidak berubah setelah update ditolak'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '19100000-0000-4000-8000-000000003022'
          AND amount = 40000
          AND description = 'Item B'
          AND deleted_at IS NULL
    ),
    'Item B tidak terpengaruh oleh update yang ditolak'
);

SELECT is(
    (
        SELECT COALESCE(SUM(amount), 0)::BIGINT
        FROM public.transaction_items
        WHERE group_id = '19100000-0000-4000-8000-000000003011'
          AND user_id = '19100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    ),
    70000::BIGINT,
    'Total item aktif tetap Rp70.000 setelah update ditolak'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '19100000-0000-4000-8000-000000000001'
    ),
    2,
    'Counter item tidak berubah setelah update ditolak'
);


-- 6. UPDATE YANG TEPAT SAMA DENGAN TOTAL GRUP

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_item(
            '19100000-0000-4000-8000-000000003002',
            jsonb_build_object(
                'id', '19100000-0000-4000-8000-000000003021',
                'description', 'Item A Diperbarui',
                'amount', 60000,
                'category', 'Makanan'
            )
        )->>'replayed'
    ),
    'false',
    'Update berhasil ketika total item tepat sama dengan total grup'
);


-- 7. MEMERIKSA HASIL UPDATE BERHASIL

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '19100000-0000-4000-8000-000000003021'
          AND group_id = '19100000-0000-4000-8000-000000003011'
          AND user_id = '19100000-0000-4000-8000-000000000001'
          AND description = 'Item A Diperbarui'
          AND amount = 60000
          AND category = 'Makanan'
          AND deleted_at IS NULL
    ),
    'Item A berhasil diperbarui menjadi Rp60.000'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '19100000-0000-4000-8000-000000003021'
          AND display_no = 1
          AND deleted_at IS NULL
    ),
    'UUID dan display_no Item A tetap dipertahankan'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '19100000-0000-4000-8000-000000003022'
          AND amount = 40000
          AND description = 'Item B'
          AND display_no = 2
          AND deleted_at IS NULL
    ),
    'Item B tetap utuh setelah Item A diperbarui'
);

SELECT is(
    (
        SELECT COALESCE(SUM(amount), 0)::BIGINT
        FROM public.transaction_items
        WHERE group_id = '19100000-0000-4000-8000-000000003011'
          AND user_id = '19100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    ),
    100000::BIGINT,
    'Total item aktif tepat Rp100.000 setelah update berhasil'
);

SELECT is(
    (
        SELECT total_amount
        FROM public.transaction_groups
        WHERE id = '19100000-0000-4000-8000-000000003011'
          AND user_id = '19100000-0000-4000-8000-000000000001'
    ),
    100000::BIGINT,
    'Total grup tetap Rp100.000 setelah update item'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '19100000-0000-4000-8000-000000000001'
    ),
    2,
    'Counter item tetap dua setelah update berhasil'
);


-- 8. SELESAI

SELECT * FROM finish(true);

ROLLBACK;
