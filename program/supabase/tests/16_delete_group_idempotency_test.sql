
BEGIN;

-- 1. SETUP FIXTURE

SET LOCAL ROLE postgres;

SELECT plan(17);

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
    '16100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-delete-group-idempotency@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);


-- 2. SETUP PROFILE DAN DUA GROUP

SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 2,
    item_seq = 3
WHERE user_id = '16100000-0000-4000-8000-000000000001';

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
    '16100000-0000-4000-8000-000000003011',
    '16100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Target Delete',
    'Catatan grup target'
),
(
    '16100000-0000-4000-8000-000000003012',
    '16100000-0000-4000-8000-000000000001',
    2,
    'expense',
    75000,
    CURRENT_DATE,
    'Grup Pembanding',
    'Grup ini tidak boleh terhapus'
);


-- 3. SETUP DUA ITEM AKTIF DAN SATU ITEM TERHAPUS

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
    '16100000-0000-4000-8000-000000003021',
    '16100000-0000-4000-8000-000000000001',
    '16100000-0000-4000-8000-000000003011',
    1,
    'Item Aktif Pertama',
    30000,
    'Makanan'
),
(
    '16100000-0000-4000-8000-000000003022',
    '16100000-0000-4000-8000-000000000001',
    '16100000-0000-4000-8000-000000003011',
    2,
    'Item Aktif Kedua',
    20000,
    'Makanan'
),
(
    '16100000-0000-4000-8000-000000003023',
    '16100000-0000-4000-8000-000000000001',
    '16100000-0000-4000-8000-000000003011',
    3,
    'Item Sudah Terhapus',
    10000,
    'Makanan'
);

UPDATE public.transaction_items
SET deleted_at = now() - interval '1 day'
WHERE id = '16100000-0000-4000-8000-000000003023';


-- 4. SETUP JWT USER

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '16100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"16100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 5. REQUEST DELETE GROUP PERTAMA

SELECT is(
    (
        public.delete_group(
            '16100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '16100000-0000-4000-8000-000000003011'
            )
        )->>'replayed'
    ),
    'false',
    'Request delete group pertama berhasil tanpa replay'
);


-- 6. PERIKSA SOFT DELETE GROUP DAN ITEMS

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '16100000-0000-4000-8000-000000003011'
          AND deleted_at IS NOT NULL
    ),
    'Group target berhasil di-soft-delete'
);

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE group_id = '16100000-0000-4000-8000-000000003011'
          AND deleted_at IS NOT NULL
    ),
    3,
    'Seluruh item target sekarang berstatus terhapus'
);

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE group_id = '16100000-0000-4000-8000-000000003011'
          AND deleted_at IS NOT NULL
          AND deleted_at > now() - interval '1 minute'
    ),
    2,
    'Hanya dua item aktif yang baru di-soft-delete'
);

SELECT is(
    (
        SELECT response_payload->>'deleted_items_count'
        FROM private.idempotency_requests
        WHERE user_id = '16100000-0000-4000-8000-000000000001'
          AND request_id = '16100000-0000-4000-8000-000000003001'
    ),
    '2',
    'Snapshot mencatat jumlah dua item yang baru dihapus'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups tg
        WHERE tg.id = '16100000-0000-4000-8000-000000003011'
          AND (
              SELECT count(*)
              FROM public.transaction_items ti
              WHERE ti.group_id = tg.id
                AND ti.deleted_at IS NOT NULL
                AND ti.deleted_at = tg.deleted_at
          ) = 2
    ),
    'Dua item aktif dan group menggunakan timestamp penghapusan yang sama'
);

SELECT ok(
    (
        SELECT response_payload
        FROM private.idempotency_requests
        WHERE user_id = '16100000-0000-4000-8000-000000000001'
          AND request_id = '16100000-0000-4000-8000-000000003001'
    ) @> jsonb_build_object(
        'id', '16100000-0000-4000-8000-000000003011',
        'display_no', 1,
        'type', 'expense',
        'total_amount', 100000,
        'transaction_date', CURRENT_DATE,
        'title', 'Grup Target Delete',
        'notes', 'Catatan grup target',
        'deleted_items_count', 2
    ),
    'Snapshot menyimpan metadata group dan jumlah item terhapus'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '16100000-0000-4000-8000-000000000001'
          AND request_id = '16100000-0000-4000-8000-000000003001'
          AND operation = 'delete_group'
          AND completed_at IS NOT NULL
          AND response_payload IS NOT NULL
          AND response_payload ? 'deleted_at'
          AND response_payload ? 'updated_at'
    ),
    'Record idempotency selesai dan snapshot menyimpan timestamp'
);


-- 7. REPLAY REQUEST IDENTIK

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.delete_group(
            '16100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '16100000-0000-4000-8000-000000003011'
            )
        )->>'replayed'
    ),
    'true',
    'Request identik dikembalikan sebagai replay'
);


-- 8. PERIKSA SNAPSHOT HISTORIS

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT response_payload
        FROM private.idempotency_requests
        WHERE user_id = '16100000-0000-4000-8000-000000000001'
          AND request_id = '16100000-0000-4000-8000-000000003001'
    ),
    (
        SELECT jsonb_build_object(
            'id', '16100000-0000-4000-8000-000000003011',
            'display_no', 1,
            'type', 'expense',
            'total_amount', 100000,
            'transaction_date', CURRENT_DATE,
            'title', 'Grup Target Delete',
            'notes', 'Catatan grup target',
            'deleted_items_count', 2,
            'deleted_at', deleted_at,
            'updated_at', updated_at
        )
        FROM public.transaction_groups
        WHERE id = '16100000-0000-4000-8000-000000003011'
    ),
    'Replay mempertahankan snapshot historis operasi pertama'
);

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM private.idempotency_requests
        WHERE user_id = '16100000-0000-4000-8000-000000000001'
          AND request_id = '16100000-0000-4000-8000-000000003001'
    ),
    1,
    'Replay tidak membuat record idempotency duplikat'
);


-- 9. REQUEST ID SAMA DENGAN GROUP BERBEDA

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.delete_group(
        '16100000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '16100000-0000-4000-8000-000000003012'
        )
    )
    $$,
    'P0001',
    'idempotency_conflict',
    'Request ID sama dengan group berbeda ditolak'
);


-- 10. PASTIKAN GROUP PEMBANDING TIDAK TERHAPUS

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '16100000-0000-4000-8000-000000003012'
          AND deleted_at IS NULL
    ),
    'Konflik idempotency tidak menghapus group pembanding'
);


-- 11. REQUEST BARU PADA GROUP YANG SUDAH TERHAPUS

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.delete_group(
        '16100000-0000-4000-8000-000000003002',
        jsonb_build_object(
            'id', '16100000-0000-4000-8000-000000003011'
        )
    )
    $$,
    '55000',
    'already_deleted',
    'Request baru pada group yang sudah terhapus ditolak'
);


-- 12. PERIKSA ROLLBACK REQUEST GAGAL DAN COUNTER

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '16100000-0000-4000-8000-000000000001'
          AND request_id = '16100000-0000-4000-8000-000000003002'
          AND operation = 'delete_group'
    ),
    'Request gagal tidak meninggalkan record idempotency'
);

SELECT is(
    (
        SELECT group_seq::INTEGER
        FROM public.profiles
        WHERE user_id = '16100000-0000-4000-8000-000000000001'
    ),
    2,
    'Group sequence tidak berubah akibat delete group'
);

SELECT is(
    (
        SELECT item_seq::INTEGER
        FROM public.profiles
        WHERE user_id = '16100000-0000-4000-8000-000000000001'
    ),
    3,
    'Item sequence tidak berubah akibat delete group'
);


-- 13. FINISH

SELECT * FROM finish(true);

ROLLBACK;
