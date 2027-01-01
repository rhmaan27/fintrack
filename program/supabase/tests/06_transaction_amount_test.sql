
BEGIN;

SET LOCAL ROLE fintrack_core_owner;

SELECT plan(12);

-- ==========================================
-- PERSIAPAN ONBOARDING SEMENTARA
-- ==========================================

SELECT lives_ok(
    $$
        UPDATE public.profiles
        SET onboarded_at = now()
        WHERE user_id = '78c15290-0053-48de-87d0-91ec18fb5b7a'
    $$,
    'Status onboarding sementara berhasil disiapkan'
);

-- ==========================================
-- FIXTURE GRUP TRANSAKSI
-- ==========================================

SELECT lives_ok(
    $$
        INSERT INTO public.transaction_groups (
            id, user_id, display_no, type,
            total_amount, transaction_date, title
        )
        VALUES
        (
            '00000000-0000-4000-8000-000000000811',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            920001, 'expense', 9007199254740991,
            '2026-12-31', 'DB08 Item Fixture 1'
        ),
        (
            '00000000-0000-4000-8000-000000000812',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            920002, 'expense', 9007199254740991,
            '2026-12-31', 'DB08 Item Fixture 2'
        ),
        (
            '00000000-0000-4000-8000-000000000813',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            920003, 'expense', 9007199254740991,
            '2026-12-31', 'DB08 Item Fixture 3'
        ),
        (
            '00000000-0000-4000-8000-000000000814',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            920004, 'expense', 9007199254740991,
            '2026-12-31', 'DB08 Item Fixture 4'
        ),
        (
            '00000000-0000-4000-8000-000000000815',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            920005, 'expense', 9007199254740991,
            '2026-12-31', 'DB08 Item Fixture 5'
        )
    $$,
    'Lima grup fixture berhasil dibuat'
);

-- ==========================================
-- PENGUJIAN transaction_groups.total_amount
-- ==========================================

SELECT lives_ok(
    $$
        INSERT INTO public.transaction_groups (
            id, user_id, display_no, type,
            total_amount, transaction_date, title
        )
        VALUES (
            '00000000-0000-4000-8000-000000000801',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            900001, 'expense', 1,
            '2026-12-31', 'DB08 Minimum Test'
        )
    $$,
    'Total transaksi dengan nominal minimum 1 diterima'
);

SELECT throws_ok(
    $$
        INSERT INTO public.transaction_groups (
            id, user_id, display_no, type,
            total_amount, transaction_date, title
        )
        VALUES (
            gen_random_uuid(),
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            900002, 'expense', 0,
            '2026-12-31', 'DB08 Zero Test'
        )
    $$,
    '23514',
    NULL,
    'Total transaksi dengan nominal nol ditolak'
);

SELECT throws_ok(
    $$
        INSERT INTO public.transaction_groups (
            id, user_id, display_no, type,
            total_amount, transaction_date, title
        )
        VALUES (
            gen_random_uuid(),
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            900003, 'expense', -1,
            '2026-12-31', 'DB08 Negative Test'
        )
    $$,
    '23514',
    NULL,
    'Total transaksi dengan nominal negatif ditolak'
);

SELECT lives_ok(
    $$
        INSERT INTO public.transaction_groups (
            id, user_id, display_no, type,
            total_amount, transaction_date, title
        )
        VALUES (
            gen_random_uuid(),
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            900004, 'expense', 9007199254740991,
            '2026-12-31', 'DB08 Maximum Test'
        )
    $$,
    'Total transaksi dengan nominal maksimum diterima'
);

SELECT throws_ok(
    $$
        INSERT INTO public.transaction_groups (
            id, user_id, display_no, type,
            total_amount, transaction_date, title
        )
        VALUES (
            gen_random_uuid(),
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            900005, 'expense', 9007199254740992,
            '2026-12-31', 'DB08 Above Maximum Test'
        )
    $$,
    '23514',
    NULL,
    'Total transaksi di atas batas maksimum ditolak'
);

-- ==========================================
-- PENGUJIAN transaction_items.amount
-- ==========================================

SELECT lives_ok(
    $$
        INSERT INTO public.transaction_items (
            id, group_id, user_id, display_no,
            description, amount, category
        )
        VALUES (
            gen_random_uuid(),
            '00000000-0000-4000-8000-000000000811',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            910001,
            'DB08 Minimum Item',
            1,
            'Belum Dikategorikan'
        )
    $$,
    'Item dengan nominal minimum 1 diterima'
);

SELECT throws_ok(
    $$
        INSERT INTO public.transaction_items (
            id, group_id, user_id, display_no,
            description, amount, category
        )
        VALUES (
            gen_random_uuid(),
            '00000000-0000-4000-8000-000000000812',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            910002,
            'DB08 Zero Item',
            0,
            'Belum Dikategorikan'
        )
    $$,
    '23514',
    NULL,
    'Item dengan nominal nol ditolak'
);

SELECT throws_ok(
    $$
        INSERT INTO public.transaction_items (
            id, group_id, user_id, display_no,
            description, amount, category
        )
        VALUES (
            gen_random_uuid(),
            '00000000-0000-4000-8000-000000000813',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            910003,
            'DB08 Negative Item',
            -1,
            'Belum Dikategorikan'
        )
    $$,
    '23514',
    NULL,
    'Item dengan nominal negatif ditolak'
);

SELECT lives_ok(
    $$
        INSERT INTO public.transaction_items (
            id, group_id, user_id, display_no,
            description, amount, category
        )
        VALUES (
            gen_random_uuid(),
            '00000000-0000-4000-8000-000000000814',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            910004,
            'DB08 Maximum Item',
            9007199254740991,
            'Belum Dikategorikan'
        )
    $$,
    'Item dengan nominal maksimum diterima'
);

SELECT throws_ok(
    $$
        INSERT INTO public.transaction_items (
            id, group_id, user_id, display_no,
            description, amount, category
        )
        VALUES (
            gen_random_uuid(),
            '00000000-0000-4000-8000-000000000815',
            '78c15290-0053-48de-87d0-91ec18fb5b7a',
            910005,
            'DB08 Above Maximum Item',
            9007199254740992,
            'Belum Dikategorikan'
        )
    $$,
    '23514',
    NULL,
    'Item di atas batas maksimum ditolak'
);

SELECT * FROM finish(true);

ROLLBACK;
