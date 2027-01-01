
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
    '15100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-update-group-total-idempotency@example.test',
    '',
    now(),
    now(),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    false,
    false
);


-- 2. SETUP PROFILE DAN GROUP

SET LOCAL ROLE fintrack_core_owner;

UPDATE public.profiles
SET
    tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 1,
    item_seq = 2
WHERE user_id = '15100000-0000-4000-8000-000000000001';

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
    '15100000-0000-4000-8000-000000003011',
    '15100000-0000-4000-8000-000000000001',
    1,
    'expense',
    100000,
    CURRENT_DATE,
    'Grup Uji Idempotency Update Total',
    'Catatan awal'
);


-- 3. SETUP ITEM AKTIF DAN ITEM TERHAPUS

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
    '15100000-0000-4000-8000-000000003021',
    '15100000-0000-4000-8000-000000000001',
    '15100000-0000-4000-8000-000000003011',
    1,
    'Item Aktif',
    30000,
    'Makanan'
);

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
    '15100000-0000-4000-8000-000000003022',
    '15100000-0000-4000-8000-000000000001',
    '15100000-0000-4000-8000-000000003011',
    2,
    'Item Terhapus',
    50000,
    'Makanan',
    now()
);


-- 4. SETUP JWT USER

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '15100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"15100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- 5. REQUEST UPDATE TOTAL PERTAMA

SELECT is(
    (
        public.update_group_total(
            '15100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '15100000-0000-4000-8000-000000003011',
                'total_amount', 40000
            )
        )->>'replayed'
    ),
    'false',
    'Request update total pertama berhasil tanpa replay'
);


-- 6. MEMERIKSA HASIL UPDATE PERTAMA

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '15100000-0000-4000-8000-000000003011'
          AND user_id = '15100000-0000-4000-8000-000000000001'
          AND total_amount = 40000
          AND deleted_at IS NULL
    ),
    'Total grup berhasil diperbarui menjadi 40000'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '15100000-0000-4000-8000-000000003011'
          AND display_no = 1
          AND type = 'expense'
          AND transaction_date = CURRENT_DATE
          AND title = 'Grup Uji Idempotency Update Total'
          AND notes = 'Catatan awal'
    ),
    'Metadata grup tetap dipertahankan setelah update total'
);

SELECT is(
    (
        SELECT response_payload->>'unallocated_amount'
        FROM private.idempotency_requests
        WHERE user_id = '15100000-0000-4000-8000-000000000001'
          AND request_id = '15100000-0000-4000-8000-000000003001'
    ),
    '10000',
    'Unallocated dihitung dari total grup dikurangi item aktif saja'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '15100000-0000-4000-8000-000000000001'
          AND request_id = '15100000-0000-4000-8000-000000003001'
          AND operation = 'update_group_total'
          AND completed_at IS NOT NULL
          AND response_payload IS NOT NULL
          AND response_payload ? 'updated_at'
    ),
    'Catatan idempotency selesai dan snapshot menyimpan updated_at'
);


-- 7. MEMERIKSA SNAPSHOT PERTAMA

SELECT ok(
    (
        SELECT response_payload
        FROM private.idempotency_requests
        WHERE user_id = '15100000-0000-4000-8000-000000000001'
          AND request_id = '15100000-0000-4000-8000-000000003001'
    ) @> jsonb_build_object(
        'id', '15100000-0000-4000-8000-000000003011',
        'display_no', 1,
        'type', 'expense',
        'total_amount', 40000,
        'transaction_date', CURRENT_DATE,
        'title', 'Grup Uji Idempotency Update Total',
        'notes', 'Catatan awal',
        'unallocated_amount', 10000
    ),
    'Snapshot menyimpan hasil update dan metadata grup dengan benar'
);


-- 8. MENGULANG REQUEST YANG SAMA

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_group_total(
            '15100000-0000-4000-8000-000000003001',
            jsonb_build_object(
                'id', '15100000-0000-4000-8000-000000003011',
                'total_amount', 40000
            )
        )->>'replayed'
    ),
    'true',
    'Request identik dikembalikan sebagai replay'
);


-- 9. MEMERIKSA SNAPSHOT HASIL REPLAY

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT response_payload
        FROM private.idempotency_requests
        WHERE user_id = '15100000-0000-4000-8000-000000000001'
          AND request_id = '15100000-0000-4000-8000-000000003001'
    ),
    (
        SELECT jsonb_build_object(
            'id', '15100000-0000-4000-8000-000000003011',
            'display_no', 1,
            'type', 'expense',
            'total_amount', 40000,
            'transaction_date', CURRENT_DATE,
            'title', 'Grup Uji Idempotency Update Total',
            'notes', 'Catatan awal',
            'unallocated_amount', 10000,
            'updated_at', updated_at
        )
        FROM public.transaction_groups
        WHERE id = '15100000-0000-4000-8000-000000003011'
    ),
    'Snapshot idempotency tetap sesuai dengan hasil update pertama'
);

SELECT is(
    (
        SELECT total_amount
        FROM public.transaction_groups
        WHERE id = '15100000-0000-4000-8000-000000003011'
    ),
    40000::BIGINT,
    'Replay tidak mengubah kembali total grup'
);


-- 10. REQUEST ID SAMA DENGAN PAYLOAD BERBEDA

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.update_group_total(
        '15100000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '15100000-0000-4000-8000-000000003011',
            'total_amount', 45000
        )
    )
    $$,
    'P0001',
    'idempotency_conflict',
    'Request ID sama dengan payload berbeda ditolak'
);


-- 11. MEMERIKSA SNAPSHOT SETELAH KONFLIK

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT response_payload->>'total_amount'
        FROM private.idempotency_requests
        WHERE user_id = '15100000-0000-4000-8000-000000000001'
          AND request_id = '15100000-0000-4000-8000-000000003001'
    ),
    '40000',
    'Konflik payload tidak mengubah snapshot pertama'
);


-- 12. REQUEST ID BARU

SET LOCAL ROLE authenticated;

SELECT is(
    (
        public.update_group_total(
            '15100000-0000-4000-8000-000000003002',
            jsonb_build_object(
                'id', '15100000-0000-4000-8000-000000003011',
                'total_amount', 50000
            )
        )->>'replayed'
    ),
    'false',
    'Request ID baru menghasilkan operasi update baru'
);


-- 13. MEMERIKSA HASIL UPDATE KEDUA

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT total_amount
        FROM public.transaction_groups
        WHERE id = '15100000-0000-4000-8000-000000003011'
    ),
    50000::BIGINT,
    'Total grup berhasil diperbarui menjadi 50000'
);

SELECT is(
    (
        SELECT response_payload->>'unallocated_amount'
        FROM private.idempotency_requests
        WHERE user_id = '15100000-0000-4000-8000-000000000001'
          AND request_id = '15100000-0000-4000-8000-000000003002'
    ),
    '20000',
    'Unallocated diperbarui menjadi 20000 setelah update kedua'
);


-- 14. REQUEST BARU DENGAN TOTAL DI BAWAH JUMLAH ITEM AKTIF

SET LOCAL ROLE authenticated;

SELECT throws_ok(
    $$
    SELECT public.update_group_total(
        '15100000-0000-4000-8000-000000003003',
        jsonb_build_object(
            'id', '15100000-0000-4000-8000-000000003011',
            'total_amount', 20000
        )
    )
    $$,
    '23514',
    'items_exceed_total',
    'Total grup di bawah jumlah item aktif ditolak'
);


-- 15. MEMERIKSA ROLLBACK REQUEST GAGAL

SET LOCAL ROLE fintrack_core_owner;

SELECT is(
    (
        SELECT total_amount
        FROM public.transaction_groups
        WHERE id = '15100000-0000-4000-8000-000000003011'
    ),
    50000::BIGINT,
    'Kegagalan validasi tidak mengubah total grup sebelumnya'
);

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '15100000-0000-4000-8000-000000000001'
          AND request_id = '15100000-0000-4000-8000-000000003003'
          AND operation = 'update_group_total'
    ),
    'Request gagal tidak meninggalkan record idempotency'
);


-- 16. SELESAI

SELECT * FROM finish(true);

ROLLBACK;
