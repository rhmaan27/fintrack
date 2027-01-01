
BEGIN;

SET LOCAL ROLE fintrack_core_owner;

SELECT plan(6);

-- 1. Menyiapkan status onboarding sementara
SELECT lives_ok(
    $$
    UPDATE public.profiles
    SET onboarded_at = now()
    WHERE user_id = '78c15290-0053-48de-87d0-91ec18fb5b7a'
    $$,
    'Status onboarding sementara berhasil disiapkan'
);

-- 2. Membuat grup transaksi untuk pengujian
SELECT lives_ok(
    $$
    INSERT INTO public.transaction_groups (
        id,
        user_id,
        display_no,
        type,
        total_amount,
        transaction_date,
        title
    )
    VALUES (
        '07100000-0000-0000-0000-000000000001',
        '78c15290-0053-48de-87d0-91ec18fb5b7a',
        930001,
        'expense',
        100000,
        CURRENT_DATE,
        'Uji Integritas Relasi'
    )
    $$,
    'Grup transaksi berhasil dibuat'
);

-- 3. Membuat item transaksi yang terhubung ke grup
SELECT lives_ok(
    $$
    INSERT INTO public.transaction_items (
        id,
        group_id,
        user_id,
        display_no,
        description,
        amount,
        category
    )
    VALUES (
        '07100000-0000-0000-0000-000000000002',
        '07100000-0000-0000-0000-000000000001',
        '78c15290-0053-48de-87d0-91ec18fb5b7a',
        930001,
        'Item Uji Cascade',
        50000,
        'Belum Dikategorikan'
    )
    $$,
    'Item transaksi berhasil dibuat dan terhubung ke grup'
);

-- 4. Memastikan item benar-benar tersimpan
SELECT ok(
    EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '07100000-0000-0000-0000-000000000002'
    ),
    'Item transaksi ditemukan sebelum grup dihapus'
);

-- 5. Menghapus grup transaksi
SELECT lives_ok(
    $$
    DELETE FROM public.transaction_groups
    WHERE id = '07100000-0000-0000-0000-000000000001'
    $$,
    'Grup transaksi berhasil dihapus'
);

-- 6. Memastikan item ikut terhapus
SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM public.transaction_items
        WHERE id = '07100000-0000-0000-0000-000000000002'
    ),
    'Item transaksi otomatis terhapus melalui ON DELETE CASCADE'
);

SELECT * FROM finish(true);

ROLLBACK;
