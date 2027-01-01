
BEGIN;

-- ============================================================
-- 1. SETUP FIXTURE
-- ============================================================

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
    '11100000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'fintrack-atomicity@example.test',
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
SET
    tracking_start_date = CURRENT_DATE,
    onboarded_at = now(),
    group_seq = 0,
    item_seq = 0
WHERE user_id = '11100000-0000-4000-8000-000000000001';


-- ============================================================
-- 2. MEMBUAT FUNCTION DAN TRIGGER SIMULASI KEGAGALAN
-- ============================================================

SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.test_atomicity_failure()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
    IF NEW.id =
       '11100000-0000-4000-8000-000000003021'::UUID
    THEN
        RAISE EXCEPTION 'atomicity_test_failure'
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_test_atomicity_failure
BEFORE INSERT ON public.transaction_items
FOR EACH ROW
EXECUTE FUNCTION private.test_atomicity_failure();


-- ============================================================
-- 3. MENYIAPKAN IDENTITAS PENGGUNA
-- ============================================================

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '11100000-0000-4000-8000-000000000001',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{"sub":"11100000-0000-4000-8000-000000000001","role":"authenticated"}',
    true
);


-- ============================================================
-- 4. MEMAKSA RPC GAGAL SAAT INSERT ITEM
-- ============================================================

SELECT throws_ok(
    $$
    SELECT public.save_transaction_group(
        '11100000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '11100000-0000-4000-8000-000000003011',
            'type', 'expense',
            'total_amount', 50000,
            'transaction_date', CURRENT_DATE::TEXT,
            'title', 'Uji Atomicity',
            'notes', NULL,
            'items', jsonb_build_array(
                jsonb_build_object(
                    'id', '11100000-0000-4000-8000-000000003021',
                    'description', 'Item Simulasi Gagal',
                    'amount', 30000,
                    'category', 'Makanan'
                )
            )
        )
    )
    $$,
    'P0001',
    'atomicity_test_failure',
    'RPC gagal ketika penyimpanan item dipaksa gagal'
);


-- ============================================================
-- 5. MEMERIKSA ROLLBACK SETELAH KEGAGALAN
-- ============================================================

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '11100000-0000-4000-8000-000000003011'
    ),
    'Grup transaksi tidak tertinggal setelah RPC gagal'
);

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '11100000-0000-4000-8000-000000003021'
    ),
    'Item transaksi tidak tertinggal setelah RPC gagal'
);

SELECT is(
    (
        SELECT group_seq
        FROM public.profiles
        WHERE user_id = '11100000-0000-4000-8000-000000000001'
    ),
    0,
    'Counter grup kembali ke nilai awal setelah kegagalan'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '11100000-0000-4000-8000-000000000001'
    ),
    0,
    'Counter item kembali ke nilai awal setelah kegagalan'
);

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '11100000-0000-4000-8000-000000000001'
          AND request_id = '11100000-0000-4000-8000-000000003001'
    ),
    'Catatan idempotensi ikut dibatalkan setelah RPC gagal'
);


-- ============================================================
-- 6. MENGHAPUS TRIGGER DAN FUNCTION SIMULASI
-- ============================================================

SET LOCAL ROLE fintrack_core_owner;

DROP TRIGGER trg_test_atomicity_failure
ON public.transaction_items;

DROP FUNCTION private.test_atomicity_failure();


-- ============================================================
-- 7. MENCOBA KEMBALI REQUEST YANG SAMA
-- ============================================================

SET LOCAL ROLE authenticated;

SELECT lives_ok(
    $$
    SELECT public.save_transaction_group(
        '11100000-0000-4000-8000-000000003001',
        jsonb_build_object(
            'id', '11100000-0000-4000-8000-000000003011',
            'type', 'expense',
            'total_amount', 50000,
            'transaction_date', CURRENT_DATE::TEXT,
            'title', 'Uji Atomicity',
            'notes', NULL,
            'items', jsonb_build_array(
                jsonb_build_object(
                    'id', '11100000-0000-4000-8000-000000003021',
                    'description', 'Item Simulasi Gagal',
                    'amount', 30000,
                    'category', 'Makanan'
                )
            )
        )
    )
    $$,
    'Request yang sama berhasil dicoba kembali setelah kegagalan'
);


-- ============================================================
-- 8. MEMASTIKAN DATA BERHASIL TERSIMPAN SECARA UTUH
-- ============================================================

SET LOCAL ROLE fintrack_core_owner;

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_groups
        WHERE id = '11100000-0000-4000-8000-000000003011'
    ),
    'Grup transaksi berhasil tersimpan pada percobaan ulang'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '11100000-0000-4000-8000-000000003021'
    ),
    'Item transaksi berhasil tersimpan pada percobaan ulang'
);

SELECT is(
    (
        SELECT group_seq
        FROM public.profiles
        WHERE user_id = '11100000-0000-4000-8000-000000000001'
    ),
    1,
    'Counter grup hanya bertambah satu kali'
);

SELECT is(
    (
        SELECT item_seq
        FROM public.profiles
        WHERE user_id = '11100000-0000-4000-8000-000000000001'
    ),
    1,
    'Counter item hanya bertambah satu kali'
);

SELECT ok(
    EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE user_id = '11100000-0000-4000-8000-000000000001'
          AND request_id = '11100000-0000-4000-8000-000000003001'
          AND completed_at IS NOT NULL
          AND response_payload IS NOT NULL
    ),
    'Request idempotensi selesai dengan response yang tersimpan'
);


-- ============================================================
-- 9. SELESAI
-- ============================================================

SELECT * FROM finish(true);

ROLLBACK;
