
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
VALUES (
    '00000000-0000-0000-0000-000000000000',
    '13100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-update-item-idempotency@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);


-- 2. SETUP PROFILE, GROUP, DAN ITEM AWAL

SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 1,
    item_seq = 1
WHERE user_id = '13100000-0000-4000-8000-000000000001';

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
    '13100000-0000-4000-8000-000000003011',
    '13100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Uji Idempotency Update Item',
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
VALUES (
    '13100000-0000-4000-8000-000000003021',
    '13100000-0000-4000-8000-000000000001',
    '13100000-0000-4000-8000-000000003011',
    1,
    'Item Awal',
    30000,
    'Makanan'
);


-- 3. SETUP JWT USER

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '13100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"13100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 4. REQUEST UPDATE PERTAMA

SELECT is(
    (
        public.update_item(
            '13100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '13100000-0000-4000-8000-000000003021',
                'description', 'Belanja Makanan Diperbarui',
                'amount', 45000,
                'category', 'Makanan'
            )
        )->>'replayed'
    ),
    'false',
    'Request update pertama berhasil tanpa replay'
);


-- 5. MEMERIKSA HASIL UPDATE PERTAMA

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '13100000-0000-4000-8000-000000003021'
          AND group_id = '13100000-0000-4000-8000-000000003011'
          AND user_id = '13100000-0000-4000-8000-000000000001'
          AND description = 'Belanja Makanan Diperbarui'
          AND amount = 45000
          AND category = 'Makanan'
          AND deleted_at IS NULL
    ),
    'Data item berhasil diperbarui'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '13100000-0000-4000-8000-000000003021'
          AND display_no = 1
    ),
    'UUID dan display_no item tetap dipertahankan'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '13100000-0000-4000-8000-000000000001'
    ),
    1,
    'Counter item tidak berubah setelah update'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '13100000-0000-4000-8000-000000000001'
          AND request_id = '13100000-0000-4000-8000-000000003001'
          AND operation = 'update_item'
          AND completed_at IS NOT NULL
          AND response_payload IS NOT NULL
    ),
    'Catatan idempotency request pertama selesai'
);


-- 6. MENGULANG REQUEST YANG SAMA

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_item(
            '13100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '13100000-0000-4000-8000-000000003021',
                'description', 'Belanja Makanan Diperbarui',
                'amount', 45000,
                'category', 'Makanan'
            )
        )->>'replayed'
    ),
    'true',
    'Request identik dikembalikan sebagai replay'
);


-- 7. MEMERIKSA SNAPSHOT REPLAY

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT response_payload
        FROM private.idempotency_requests
        WHERE user_id = '13100000-0000-4000-8000-000000000001'
          AND request_id = '13100000-0000-4000-8000-000000003001'
    ),
    (
        SELECT jsonb_build_object(
            'id', '13100000-0000-4000-8000-000000003021',
            'group_id', '13100000-0000-4000-8000-000000003011',
            'display_no', 1,
            'description', 'Belanja Makanan Diperbarui',
            'amount', 45000,
            'category', 'Makanan'
        )
    ),
    'Snapshot idempotency menyimpan hasil update pertama'
);


-- 8. MEMASTIKAN REPLAY TIDAK MEMBUAT DUPLIKAT

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE id = '13100000-0000-4000-8000-000000003021'
          AND user_id = '13100000-0000-4000-8000-000000000001'
    ),
    1,
    'Replay tidak membuat item duplikat'
);


-- 9. REQUEST ID SAMA DENGAN PAYLOAD BERBEDA

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.update_item(
        '13100000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '13100000-0000-4000-8000-000000003021',
            'description', 'Deskripsi Berbeda',
            'amount', 45000,
            'category', 'Makanan'
        )
    )
    $$,
    'P0001',
    'idempotency_conflict',
    'Request ID sama dengan payload berbeda ditolak'
);


-- 10. REQUEST ID BARU

SELECT is(
    (
        public.update_item(
            '13100000-0000-4000-8000-000000003002',
            jsonb_build_object(
                'id', '13100000-0000-4000-8000-000000003021',
                'description', 'Belanja Makanan Update Kedua',
                'amount', 50000,
                'category', 'Makanan'
            )
        )->>'replayed'
    ),
    'false',
    'Request ID baru menghasilkan operasi update baru'
);


-- 11. MEMERIKSA HASIL UPDATE KEDUA

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '13100000-0000-4000-8000-000000003021'
          AND description = 'Belanja Makanan Update Kedua'
          AND amount = 50000
          AND category = 'Makanan'
          AND deleted_at IS NULL
    ),
    'Perubahan kedua berhasil tersimpan'
);

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE group_id = '13100000-0000-4000-8000-000000003011'
          AND user_id = '13100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    ),
    1,
    'Dua operasi update tetap menghasilkan satu item'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '13100000-0000-4000-8000-000000000001'
    ),
    1,
    'Counter item tetap satu setelah dua operasi update'
);


-- 12. SELESAI

SELECT * FROM finish(true);

ROLLBACK;
