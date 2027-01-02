BEGIN;

SELECT plan(5);

SELECT has_table(
    'public',
    'profiles',
    'Tabel profiles tersedia'
);

SELECT has_table(
    'public',
    'categories',
    'Tabel categories tersedia'
);

SELECT has_table(
    'public',
    'transaction_groups',
    'Tabel transaction_groups tersedia'
);

SELECT has_table(
    'public',
    'transaction_items',
    'Tabel transaction_items tersedia'
);

SELECT has_table(
    'private',
    'idempotency_requests',
    'Tabel private.idempotency_requests tersedia'
);

SELECT * FROM finish(true);

ROLLBACK;