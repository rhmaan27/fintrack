
BEGIN;


-- 1. SETUP FIXTURE

SET LOCAL ROLE postgres;

SELECT plan(15);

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
    '14100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-delete-item-idempotency@example.test',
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
WHERE user_id = '14100000-0000-4000-8000-000000000001';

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
    '14100000-0000-4000-8000-000000003011',
    '14100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Uji Idempotency Delete Item',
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
    '14100000-0000-4000-8000-000000003021',
    '14100000-0000-4000-8000-000000000001',
    '14100000-0000-4000-8000-000000003011',
    1,
    'Item Awal',
    30000,
    'Makanan'
);


-- 3. SETUP JWT USER

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '14100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"14100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 4. REQUEST DELETE PERTAMA

SELECT is(
    (
        public.delete_item(
            '14100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '14100000-0000-4000-8000-000000003021'
            )
        )->>'replayed'
    ),
    'false',
    'Request delete pertama berhasil tanpa replay'
);


-- 5. MEMERIKSA HASIL SOFT DELETE

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '14100000-0000-4000-8000-000000003021'
          AND user_id = '14100000-0000-4000-8000-000000000001'
          AND group_id = '14100000-0000-4000-8000-000000003011'
          AND deleted_at IS NOT NULL
    ),
    'Item berhasil dihapus secara soft delete'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '14100000-0000-4000-8000-000000003021'
          AND display_no = 1
          AND description = 'Item Awal'
          AND amount = 30000
          AND category = 'Makanan'
    ),
    'Identitas dan data item tetap dipertahankan setelah soft delete'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '14100000-0000-4000-8000-000000003011'
          AND user_id = '14100000-0000-4000-8000-000000000001'
          AND deleted_at IS NULL
          AND total_amount = 100000
    ),
    'Grup induk tetap aktif dan total transaksi tidak berubah'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '14100000-0000-4000-8000-000000000001'
    ),
    1,
    'Counter item tidak berubah setelah delete'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '14100000-0000-4000-8000-000000000001'
          AND request_id = '14100000-0000-4000-8000-000000003001'
          AND operation = 'delete_item'
          AND completed_at IS NOT NULL
          AND response_payload IS NOT NULL
    ),
    'Catatan idempotency request pertama selesai'
);


-- 6. MENGULANG REQUEST YANG SAMA

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.delete_item(
            '14100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '14100000-0000-4000-8000-000000003021'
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
        WHERE user_id = '14100000-0000-4000-8000-000000000001'
          AND request_id = '14100000-0000-4000-8000-000000003001'
    ),
    (
        SELECT jsonb_build_object(
            'id', ti.id,
            'group_id', ti.group_id,
            'display_no', ti.display_no,
            'description', ti.description,
            'amount', ti.amount,
            'category', ti.category,
            'deleted_at', ti.deleted_at
        )
        FROM public.transaction_items AS ti
        WHERE ti.id = '14100000-0000-4000-8000-000000003021'
    ),
    'Snapshot idempotency menyimpan data item saat penghapusan pertama'
);


-- 8. MEMASTIKAN REPLAY TIDAK MEMBUAT DUPLIKAT

SELECT is(
    (
        SELECT count(*)::INTEGER
        FROM public.transaction_items
        WHERE id = '14100000-0000-4000-8000-000000003021'
          AND user_id = '14100000-0000-4000-8000-000000000001'
    ),
    1,
    'Replay tidak membuat atau menghapus baris item tambahan'
);


-- 9. REQUEST ID SAMA DENGAN PAYLOAD BERBEDA

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.delete_item(
        '14100000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '14100000-0000-4000-8000-000000003022'
        )
    )
    $$,
    'P0001',
    'idempotency_conflict',
    'Request ID sama dengan payload berbeda ditolak'
);


-- 10. MEMASTIKAN KONFLIK TIDAK MENGUBAH SNAPSHOT

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT response_payload
        FROM private.idempotency_requests
        WHERE user_id = '14100000-0000-4000-8000-000000000001'
          AND request_id = '14100000-0000-4000-8000-000000003001'
    ),
    (
        SELECT jsonb_build_object(
            'id', ti.id,
            'group_id', ti.group_id,
            'display_no', ti.display_no,
            'description', ti.description,
            'amount', ti.amount,
            'category', ti.category,
            'deleted_at', ti.deleted_at
        )
        FROM public.transaction_items AS ti
        WHERE ti.id = '14100000-0000-4000-8000-000000003021'
    ),
    'Konflik payload tidak mengubah snapshot penghapusan pertama'
);


-- 11. REQUEST ID BARU UNTUK ITEM YANG SUDAH DIHAPUS

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.delete_item(
        '14100000-0000-4000-8000-000000003002',
        jsonb_build_object(
            'id', '14100000-0000-4000-8000-000000003021'
        )
    )
    $$,
    '55000',
    'already_deleted',
    'Request baru untuk item yang sudah dihapus ditolak'
);


-- 12. MEMASTIKAN REQUEST GAGAL TIDAK MENINGGALKAN RECORD IDEMPOTENCY

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '14100000-0000-4000-8000-000000000001'
          AND request_id = '14100000-0000-4000-8000-000000003002'
          AND operation = 'delete_item'
    ),
    'Request gagal tidak meninggalkan record idempotency'
);


-- 13. MEMASTIKAN ITEM TETAP DALAM KONDISI TERHAPUS

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '14100000-0000-4000-8000-000000003021'
          AND deleted_at IS NOT NULL
    ),
    'Item tetap terhapus setelah request baru ditolak'
);


-- 14. MEMASTIKAN COUNTER TETAP SAMA

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '14100000-0000-4000-8000-000000000001'
    ),
    1,
    'Counter item tetap satu setelah seluruh operasi delete'
);


-- 15. SELESAI

SELECT * FROM finish(true);

ROLLBACK;
