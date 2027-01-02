BEGIN;

SELECT plan(50);

-- 1. Pastikan objek internal yang diuji tersedia.
SELECT ok(
    to_regclass('private.idempotency_requests') IS NOT NULL,
    'Tabel private.idempotency_requests harus tersedia'
);

-- 2. Pastikan tabel dimiliki core owner.
SELECT is(
    (
        SELECT pg_get_userbyid(c.relowner)
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'private'
          AND c.relname = 'idempotency_requests'
          AND c.relkind = 'r'
    ),
    'fintrack_core_owner',
    'Tabel idempotency_requests harus dimiliki fintrack_core_owner'
);

-- 3. Core owner harus memiliki seluruh privilege tabel.
SELECT ok(
    has_table_privilege('fintrack_core_owner', 'private.idempotency_requests', 'SELECT'),
    'Core owner harus memiliki privilege SELECT'
);

SELECT ok(
    has_table_privilege('fintrack_core_owner', 'private.idempotency_requests', 'INSERT'),
    'Core owner harus memiliki privilege INSERT'
);

SELECT ok(
    has_table_privilege('fintrack_core_owner', 'private.idempotency_requests', 'UPDATE'),
    'Core owner harus memiliki privilege UPDATE'
);

SELECT ok(
    has_table_privilege('fintrack_core_owner', 'private.idempotency_requests', 'DELETE'),
    'Core owner harus memiliki privilege DELETE'
);

SELECT ok(
    has_table_privilege('fintrack_core_owner', 'private.idempotency_requests', 'TRUNCATE'),
    'Core owner harus memiliki privilege TRUNCATE'
);

SELECT ok(
    has_table_privilege('fintrack_core_owner', 'private.idempotency_requests', 'REFERENCES'),
    'Core owner harus memiliki privilege REFERENCES'
);

SELECT ok(
    has_table_privilege('fintrack_core_owner', 'private.idempotency_requests', 'TRIGGER'),
    'Core owner harus memiliki privilege TRIGGER'
);

SELECT ok(
    has_table_privilege('fintrack_core_owner', 'private.idempotency_requests', 'MAINTAIN'),
    'Core owner harus memiliki privilege MAINTAIN'
);

-- 4. Anon tidak boleh memiliki privilege tabel.
SELECT ok(
    NOT has_table_privilege('anon', 'private.idempotency_requests', 'SELECT'),
    'Anon tidak boleh memiliki privilege SELECT'
);

SELECT ok(
    NOT has_table_privilege('anon', 'private.idempotency_requests', 'INSERT'),
    'Anon tidak boleh memiliki privilege INSERT'
);

SELECT ok(
    NOT has_table_privilege('anon', 'private.idempotency_requests', 'UPDATE'),
    'Anon tidak boleh memiliki privilege UPDATE'
);

SELECT ok(
    NOT has_table_privilege('anon', 'private.idempotency_requests', 'DELETE'),
    'Anon tidak boleh memiliki privilege DELETE'
);

SELECT ok(
    NOT has_table_privilege('anon', 'private.idempotency_requests', 'TRUNCATE'),
    'Anon tidak boleh memiliki privilege TRUNCATE'
);

SELECT ok(
    NOT has_table_privilege('anon', 'private.idempotency_requests', 'REFERENCES'),
    'Anon tidak boleh memiliki privilege REFERENCES'
);

SELECT ok(
    NOT has_table_privilege('anon', 'private.idempotency_requests', 'TRIGGER'),
    'Anon tidak boleh memiliki privilege TRIGGER'
);

SELECT ok(
    NOT has_table_privilege('anon', 'private.idempotency_requests', 'MAINTAIN'),
    'Anon tidak boleh memiliki privilege MAINTAIN'
);

-- 5. Authenticated tidak boleh memiliki privilege tabel.
SELECT ok(
    NOT has_table_privilege('authenticated', 'private.idempotency_requests', 'SELECT'),
    'Authenticated tidak boleh memiliki privilege SELECT'
);

SELECT ok(
    NOT has_table_privilege('authenticated', 'private.idempotency_requests', 'INSERT'),
    'Authenticated tidak boleh memiliki privilege INSERT'
);

SELECT ok(
    NOT has_table_privilege('authenticated', 'private.idempotency_requests', 'UPDATE'),
    'Authenticated tidak boleh memiliki privilege UPDATE'
);

SELECT ok(
    NOT has_table_privilege('authenticated', 'private.idempotency_requests', 'DELETE'),
    'Authenticated tidak boleh memiliki privilege DELETE'
);

SELECT ok(
    NOT has_table_privilege('authenticated', 'private.idempotency_requests', 'TRUNCATE'),
    'Authenticated tidak boleh memiliki privilege TRUNCATE'
);

SELECT ok(
    NOT has_table_privilege('authenticated', 'private.idempotency_requests', 'REFERENCES'),
    'Authenticated tidak boleh memiliki privilege REFERENCES'
);

SELECT ok(
    NOT has_table_privilege('authenticated', 'private.idempotency_requests', 'TRIGGER'),
    'Authenticated tidak boleh memiliki privilege TRIGGER'
);

SELECT ok(
    NOT has_table_privilege('authenticated', 'private.idempotency_requests', 'MAINTAIN'),
    'Authenticated tidak boleh memiliki privilege MAINTAIN'
);

-- 6. Service role tidak boleh memiliki privilege tabel.
SELECT ok(
    NOT has_table_privilege('service_role', 'private.idempotency_requests', 'SELECT'),
    'Service role tidak boleh memiliki privilege SELECT'
);

SELECT ok(
    NOT has_table_privilege('service_role', 'private.idempotency_requests', 'INSERT'),
    'Service role tidak boleh memiliki privilege INSERT'
);

SELECT ok(
    NOT has_table_privilege('service_role', 'private.idempotency_requests', 'UPDATE'),
    'Service role tidak boleh memiliki privilege UPDATE'
);

SELECT ok(
    NOT has_table_privilege('service_role', 'private.idempotency_requests', 'DELETE'),
    'Service role tidak boleh memiliki privilege DELETE'
);

SELECT ok(
    NOT has_table_privilege('service_role', 'private.idempotency_requests', 'TRUNCATE'),
    'Service role tidak boleh memiliki privilege TRUNCATE'
);

SELECT ok(
    NOT has_table_privilege('service_role', 'private.idempotency_requests', 'REFERENCES'),
    'Service role tidak boleh memiliki privilege REFERENCES'
);

SELECT ok(
    NOT has_table_privilege('service_role', 'private.idempotency_requests', 'TRIGGER'),
    'Service role tidak boleh memiliki privilege TRIGGER'
);

SELECT ok(
    NOT has_table_privilege('service_role', 'private.idempotency_requests', 'MAINTAIN'),
    'Service role tidak boleh memiliki privilege MAINTAIN'
);

-- 7. API owner tidak boleh mengakses tabel internal secara langsung.
SELECT ok(
    NOT has_table_privilege('fintrack_api_owner', 'private.idempotency_requests', 'SELECT'),
    'API owner tidak boleh memiliki privilege SELECT'
);

SELECT ok(
    NOT has_table_privilege('fintrack_api_owner', 'private.idempotency_requests', 'INSERT'),
    'API owner tidak boleh memiliki privilege INSERT'
);

SELECT ok(
    NOT has_table_privilege('fintrack_api_owner', 'private.idempotency_requests', 'UPDATE'),
    'API owner tidak boleh memiliki privilege UPDATE'
);

SELECT ok(
    NOT has_table_privilege('fintrack_api_owner', 'private.idempotency_requests', 'DELETE'),
    'API owner tidak boleh memiliki privilege DELETE'
);

SELECT ok(
    NOT has_table_privilege('fintrack_api_owner', 'private.idempotency_requests', 'TRUNCATE'),
    'API owner tidak boleh memiliki privilege TRUNCATE'
);

SELECT ok(
    NOT has_table_privilege('fintrack_api_owner', 'private.idempotency_requests', 'REFERENCES'),
    'API owner tidak boleh memiliki privilege REFERENCES'
);

SELECT ok(
    NOT has_table_privilege('fintrack_api_owner', 'private.idempotency_requests', 'TRIGGER'),
    'API owner tidak boleh memiliki privilege TRIGGER'
);

SELECT ok(
    NOT has_table_privilege('fintrack_api_owner', 'private.idempotency_requests', 'MAINTAIN'),
    'API owner tidak boleh memiliki privilege MAINTAIN'
);

-- 8. PUBLIC tidak boleh memiliki privilege tabel.
SELECT ok(
    NOT has_table_privilege('public', 'private.idempotency_requests', 'SELECT'),
    'PUBLIC tidak boleh memiliki privilege SELECT'
);

SELECT ok(
    NOT has_table_privilege('public', 'private.idempotency_requests', 'INSERT'),
    'PUBLIC tidak boleh memiliki privilege INSERT'
);

SELECT ok(
    NOT has_table_privilege('public', 'private.idempotency_requests', 'UPDATE'),
    'PUBLIC tidak boleh memiliki privilege UPDATE'
);

SELECT ok(
    NOT has_table_privilege('public', 'private.idempotency_requests', 'DELETE'),
    'PUBLIC tidak boleh memiliki privilege DELETE'
);

SELECT ok(
    NOT has_table_privilege('public', 'private.idempotency_requests', 'TRUNCATE'),
    'PUBLIC tidak boleh memiliki privilege TRUNCATE'
);

SELECT ok(
    NOT has_table_privilege('public', 'private.idempotency_requests', 'REFERENCES'),
    'PUBLIC tidak boleh memiliki privilege REFERENCES'
);

SELECT ok(
    NOT has_table_privilege('public', 'private.idempotency_requests', 'TRIGGER'),
    'PUBLIC tidak boleh memiliki privilege TRIGGER'
);

SELECT ok(
    NOT has_table_privilege('public', 'private.idempotency_requests', 'MAINTAIN'),
    'PUBLIC tidak boleh memiliki privilege MAINTAIN'
);

SELECT * FROM finish();

ROLLBACK;
