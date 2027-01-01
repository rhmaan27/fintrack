
BEGIN;

SELECT plan(17);

SELECT has_pk(
    'public',
    'categories',
    'Tabel categories memiliki PRIMARY KEY'
);

SELECT has_pk(
    'public',
    'profiles',
    'Tabel profiles memiliki PRIMARY KEY'
);

SELECT has_pk(
    'public',
    'transaction_groups',
    'Tabel transaction_groups memiliki PRIMARY KEY'
);

SELECT has_pk(
    'public',
    'transaction_items',
    'Tabel transaction_items memiliki PRIMARY KEY'
);

SELECT has_pk(
    'private',
    'idempotency_requests',
    'Tabel idempotency_requests memiliki PRIMARY KEY'
);


SELECT has_fk(
    'public',
    'profiles',
    'Tabel profiles memiliki FOREIGN KEY'
);

SELECT has_fk(
    'public',
    'transaction_groups',
    'Tabel transaction_groups memiliki FOREIGN KEY'
);

SELECT has_fk(
    'public',
    'transaction_items',
    'Tabel transaction_items memiliki FOREIGN KEY'
);

SELECT has_fk(
    'private',
    'idempotency_requests',
    'Tabel idempotency_requests memiliki FOREIGN KEY'
);

SELECT has_check(
    'public',
    'categories',
    'Tabel categories memiliki CHECK constraint'
);

SELECT has_check(
    'public',
    'profiles',
    'Tabel profiles memiliki CHECK constraint'
);

SELECT has_check(
    'public',
    'transaction_groups',
    'Tabel transaction_groups memiliki CHECK constraint'
);

SELECT has_check(
    'public',
    'transaction_items',
    'Tabel transaction_items memiliki CHECK constraint'
);

SELECT has_check(
    'private',
    'idempotency_requests',
    'Tabel idempotency_requests memiliki CHECK constraint'
);


SELECT has_unique(
    'public',
    'transaction_groups',
    'Tabel transaction_groups memiliki UNIQUE constraint'
);

SELECT has_unique(
    'public',
    'transaction_items',
    'Tabel transaction_items memiliki UNIQUE constraint'
);

SELECT has_unique(
    'private',
    'idempotency_requests',
    'Tabel idempotency_requests memiliki UNIQUE constraint'
);

SELECT * FROM finish(true);

ROLLBACK;
