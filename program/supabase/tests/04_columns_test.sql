
BEGIN;

SELECT plan(12);

-- Memastikan kolom penting tersedia.
SELECT has_column(
    'public',
    'profiles',
    'opening_balance',
    'Kolom opening_balance tersedia'
);

SELECT col_type_is(
    'public',
    'profiles',
    'opening_balance',
    'bigint',
    'opening_balance menggunakan BIGINT'
);

SELECT col_not_null(
    'public',
    'profiles',
    'opening_balance',
    'opening_balance wajib diisi'
);

SELECT has_column(
    'public',
    'transaction_groups',
    'total_amount',
    'Kolom total_amount tersedia'
);

SELECT col_type_is(
    'public',
    'transaction_groups',
    'total_amount',
    'bigint',
    'total_amount menggunakan BIGINT'
);

SELECT col_not_null(
    'public',
    'transaction_groups',
    'total_amount',
    'total_amount wajib diisi'
);

SELECT has_column(
    'public',
    'transaction_items',
    'amount',
    'Kolom amount tersedia'
);

SELECT col_type_is(
    'public',
    'transaction_items',
    'amount',
    'bigint',
    'amount menggunakan BIGINT'
);

SELECT col_not_null(
    'public',
    'transaction_items',
    'amount',
    'amount wajib diisi'
);

SELECT has_column(
    'public',
    'transaction_groups',
    'transaction_date',
    'Kolom transaction_date tersedia'
);

SELECT col_type_is(
    'public',
    'transaction_groups',
    'transaction_date',
    'date',
    'transaction_date menggunakan DATE'
);

SELECT col_not_null(
    'public',
    'transaction_groups',
    'transaction_date',
    'transaction_date wajib diisi'
);

SELECT * FROM finish(true);

ROLLBACK;
