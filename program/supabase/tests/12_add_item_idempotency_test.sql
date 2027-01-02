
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
    '12100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-add-item-idempotency@example.test',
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
WHERE user_id = '12100000-0000-4000-8000-000000000001';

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
    '12100000-0000-4000-8000-000000003011',
    '12100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Uji Idempotency Add Item',
    NULL
);


-- 3. SETUP JWT USER


SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '12100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"12100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 4. REQUEST PERTAMA


SELECT is(
    (
        public.add_item(
            '12100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'group_id', '12100000-0000-4000-8000-000000003011',
                'id', '12100000-0000-4000-8000-000000003021',
                'description', 'Belanja Makanan',
                'amount', 30000,
                'category', 'Makanan'
            )
        )->>'replayed'
    ),
    'false',
    'Request pertama berhasil tanpa replay'
);


-- 5. MEMERIKSA HASIL REQUEST PERTAMA


SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '12100000-0000-4000-8000-000000003021'
          AND group_id = '12100000-0000-4000-8000-000000003011'
          AND user_id = '12100000-0000-4000-8000-000000000001'
          AND description = 'Belanja Makanan'
          AND amount = 30000
          AND category = 'Makanan'
          AND deleted_at IS NULL
    ),
    'Item pertama tersimpan dengan data yang benar'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '12100000-0000-4000-8000-000000000001'
    ),
    1,
    'Counter item bertambah satu kali'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '12100000-0000-4000-8000-000000000001'
          AND request_id = '12100000-0000-4000-8000-000000003001'
          AND operation = 'add_item'
          AND completed_at IS NOT NULL
          AND response_payload IS NOT NULL
    ),
    'Catatan idempotency request pertama selesai'
);


-- 6. MENGULANG REQUEST YANG SAMA


SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.add_item(
            '12100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'group_id', '12100000-0000-4000-8000-000000003011',
                'id', '12100000-0000-4000-8000-000000003021',
                'description', 'Belanja Makanan',
                'amount', 30000,
                'category', 'Makanan'
            )
        )->>'replayed'
    ),
    'true',
    'Request identik dikembalikan sebagai replay'
);


-- 7. MEMASTIKAN REPLAY TIDAK MEMBUAT DUPLIKAT


SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE id = '12100000-0000-4000-8000-000000003021'
    ),
    1,
    'Replay tidak membuat item duplikat'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '12100000-0000-4000-8000-000000000001'
    ),
    1,
    'Replay tidak menaikkan counter item kembali'
);


-- 8. REQUEST ID SAMA DENGAN PAYLOAD BERBEDA


SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.add_item(
        '12100000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'group_id', '12100000-0000-4000-8000-000000003011',
            'id', '12100000-0000-4000-8000-000000003021',
            'description', 'Deskripsi Berbeda',
            'amount', 30000,
            'category', 'Makanan'
        )
    )
    $$,
    'P0001',
    'idempotency_conflict',
    'Request ID sama dengan payload berbeda ditolak'
);


-- 9. REQUEST ID BARU


SELECT is(
    (
        public.add_item(
            '12100000-0000-4000-8000-000000003002',
            jsonb_build_object(
                'group_id', '12100000-0000-4000-8000-000000003011',
                'id', '12100000-0000-4000-8000-000000003022',
                'description', 'Belanja Minuman',
                'amount', 20000,
                'category', 'Makanan'
            )
        )->>'replayed'
    ),
    'false',
    'Request ID baru membuat operasi baru'
);


-- 10. MEMERIKSA HASIL REQUEST KEDUA


SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '12100000-0000-4000-8000-000000003022'
          AND group_id = '12100000-0000-4000-8000-000000003011'
          AND amount = 20000
          AND description = 'Belanja Minuman'
    ),
    'Item kedua berhasil tersimpan'
);

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE group_id = '12100000-0000-4000-8000-000000003011'
          AND user_id = '12100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
    ),
    2,
    'Dua request berbeda menghasilkan dua item'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '12100000-0000-4000-8000-000000000001'
    ),
    2,
    'Counter item bertambah tepat dua kali untuk dua operasi baru'
);


-- 11. SELESAI


SELECT * FROM finish(true);

ROLLBACK;
