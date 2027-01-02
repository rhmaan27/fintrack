BEGIN;

-- 1. SETUP FIXTURE

SET LOCAL ROLE postgres;

SELECT plan(10);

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
    '18100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-add-item-rules@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);


-- 2. SETUP PROFILE DAN TRANSACTION GROUP

SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 1,
    item_seq = 0
WHERE user_id = '18100000-0000-4000-8000-000000000001';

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
    '18100000-0000-4000-8000-000000000011',
    '18100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Uji Aturan Bisnis Add Item',
    NULL
);


-- 3. SETUP JWT USER

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '18100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"18100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 4. TAMBAH ITEM PERTAMA: RP60.000

SELECT is(
    (
        public.add_item(
            '18100000-0000-4000-8000-000000000101',
            jsonb_build_object(
                'group_id', '18100000-0000-4000-8000-000000000011',
                'id', '18100000-0000-4000-8000-000000000021',
                'description', 'Belanja Pertama',
                'amount', 60000,
                'category', 'Makanan'
            )
        )->>'replayed'
    ),
    'false',
    'Penambahan item pertama berhasil tanpa replay'
);


-- 5. COBA MELEBIHI TOTAL GRUP: RP40.001

SELECT throws_ok(
    $$
    SELECT public.add_item(
        '18100000-0000-4000-8000-000000000102',
        jsonb_build_object(
            'group_id', '18100000-0000-4000-8000-000000000011',
            'id', '18100000-0000-4000-8000-000000000022',
            'description', 'Belanja Melebihi Batas',
            'amount', 40001,
            'category', 'Makanan'
        )
    )
    $$,
    '22023',
    'items_exceed_total',
    'Penambahan item yang melebihi sisa total grup ditolak'
);


-- 6. PASTIKAN ITEM YANG DITOLAK TIDAK TERSIMPAN

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE id = '18100000-0000-4000-8000-000000000022'
    ),
    0,
    'Item yang ditolak tidak tersimpan'
);


-- 7. PASTIKAN COUNTER TIDAK BERUBAH AKIBAT PENOLAKAN

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '18100000-0000-4000-8000-000000000001'
    ),
    1,
    'Penolakan tidak menaikkan counter item'
);


-- 8. PASTIKAN TOTAL ITEM AKTIF TETAP RP60.000

SELECT is(
    (
        SELECT COALESCE(SUM(amount), 0)::BIGINT
        FROM public.transaction_items
        WHERE group_id = '18100000-0000-4000-8000-000000000011'
          AND user_id = '18100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    ),
    60000::BIGINT,
    'Total item aktif tidak berubah setelah penolakan'
);


-- 9. TAMBAH ITEM KEDUA: RP40.000

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.add_item(
            '18100000-0000-4000-8000-000000000103',
            jsonb_build_object(
                'group_id', '18100000-0000-4000-8000-000000000011',
                'id', '18100000-0000-4000-8000-000000000023',
                'description', 'Belanja Kedua',
                'amount', 40000,
                'category', 'Makanan'
            )
        )->>'replayed'
    ),
    'false',
    'Penambahan item yang tepat menghabiskan sisa alokasi berhasil'
);


-- 10. VERIFIKASI HASIL AKHIR

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE group_id = '18100000-0000-4000-8000-000000000011'
          AND user_id = '18100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    ),
    2,
    'Terdapat tepat dua item aktif setelah operasi'
);

SELECT is(
    (
        SELECT COALESCE(SUM(amount), 0)::BIGINT
        FROM public.transaction_items
        WHERE group_id = '18100000-0000-4000-8000-000000000011'
          AND user_id = '18100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    ),
    100000::BIGINT,
    'Total item aktif tepat sama dengan total grup'
);

SELECT is(
    (
        SELECT total_amount
        FROM public.transaction_groups
        WHERE id = '18100000-0000-4000-8000-000000000011'
    ),
    100000::BIGINT,
    'Total grup tetap tidak berubah setelah penambahan item'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '18100000-0000-4000-8000-000000000001'
    ),
    2,
    'Counter item hanya bertambah untuk dua operasi yang berhasil'
);


-- SELESAI

SELECT * FROM finish(true);

ROLLBACK;

