BEGIN;

SELECT plan(204);

-- Daftar empat tabel inti Fintrack.
CREATE TEMP TABLE test_tables (
    table_name TEXT PRIMARY KEY
) ON COMMIT DROP;

INSERT INTO test_tables (table_name)
VALUES
    ('categories'),
    ('profiles'),
    ('transaction_groups'),
    ('transaction_items');

-- 1. Pastikan seluruh tabel tersedia.
SELECT ok(
    to_regclass(format('public.%I', table_name)) IS NOT NULL,
    format('Tabel public.%I harus tersedia', table_name)
)
FROM test_tables
ORDER BY table_name;

-- 2. Pastikan seluruh tabel dimiliki core owner.
SELECT is(
    (
        SELECT pg_get_userbyid(c.relowner)
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = t.table_name
          AND c.relkind = 'r'
    ),
    'fintrack_core_owner',
    format('Tabel %I harus dimiliki fintrack_core_owner', t.table_name)
)
FROM test_tables t
ORDER BY t.table_name;

-- 3. Pastikan RLS aktif pada seluruh tabel.
SELECT ok(
    (
        SELECT c.relrowsecurity
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = t.table_name
          AND c.relkind = 'r'
    ),
    format('RLS harus aktif pada tabel %I', t.table_name)
)
FROM test_tables t
ORDER BY t.table_name;

-- 4. Matriks privilege yang diharapkan.
-- Core owner memiliki seluruh privilege.
-- Authenticated hanya memiliki SELECT.
-- Role lainnya tidak memiliki privilege langsung.
WITH roles(role_name, expected_select) AS (
    VALUES
        ('anon', false),
        ('authenticated', true),
        ('service_role', false),
        ('fintrack_api_owner', false),
        ('fintrack_core_owner', true),
        ('public', false)
),
privileges(privilege_name, expected_for_core, expected_for_authenticated) AS (
    VALUES
        ('SELECT', true, true),
        ('INSERT', true, false),
        ('UPDATE', true, false),
        ('DELETE', true, false),
        ('TRUNCATE', true, false),
        ('REFERENCES', true, false),
        ('TRIGGER', true, false),
        ('MAINTAIN', true, false)
),
expected AS (
    SELECT
        t.table_name,
        r.role_name,
        p.privilege_name,
        CASE
            WHEN r.role_name = 'fintrack_core_owner'
                THEN p.expected_for_core
            WHEN r.role_name = 'authenticated'
                THEN p.expected_for_authenticated
            ELSE false
        END AS expected_privilege
    FROM test_tables t
    CROSS JOIN roles r
    CROSS JOIN privileges p
)
SELECT ok(
    has_table_privilege(
        role_name,
        format('public.%I', table_name),
        privilege_name
    ) = expected_privilege,
    format(
        'Role %s pada tabel %s harus memiliki privilege %s = %s',
        role_name,
        table_name,
        privilege_name,
        expected_privilege
    )
)
FROM expected
ORDER BY table_name, role_name, privilege_name;

SELECT * FROM finish();

ROLLBACK;
