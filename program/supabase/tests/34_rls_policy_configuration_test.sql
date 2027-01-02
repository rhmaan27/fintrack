BEGIN;

SELECT plan(28);

CREATE TEMP TABLE expected_policies (
    table_name TEXT PRIMARY KEY,
    policy_name TEXT NOT NULL,
    expected_qual TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO expected_policies (
    table_name,
    policy_name,
    expected_qual
)
VALUES
(
    'categories',
    'categories_select_authenticated',
    'true'
),
(
    'profiles',
    'profiles_select_own',
    '(user_id = auth.uid())'
),
(
    'transaction_groups',
    'transaction_groups_select_own_active',
    '((user_id = auth.uid()) AND (deleted_at IS NULL))'
),
(
    'transaction_items',
    'transaction_items_select_own_active',
    '((user_id = auth.uid()) AND (deleted_at IS NULL) AND (EXISTS ( SELECT 1 FROM transaction_groups tg WHERE ((tg.id = transaction_items.group_id) AND (tg.user_id = auth.uid()) AND (tg.deleted_at IS NULL)))))'
);

-- 1. Setiap tabel harus memiliki tepat satu kebijakan RLS.
SELECT is(
    (
        SELECT COUNT(*)::integer
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = e.table_name
    ),
    1,
    format('Tabel %I harus memiliki tepat satu kebijakan RLS', e.table_name)
)
FROM expected_policies e
ORDER BY e.table_name;

-- 2. Nama kebijakan harus sesuai rancangan.
SELECT ok(
    EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = e.table_name
          AND p.policyname = e.policy_name
    ),
    format('Tabel %I harus memiliki kebijakan %I', e.table_name, e.policy_name)
)
FROM expected_policies e
ORDER BY e.table_name;

-- 3. Seluruh kebijakan harus bersifat PERMISSIVE.
SELECT ok(
    EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = e.table_name
          AND p.policyname = e.policy_name
          AND p.permissive = 'PERMISSIVE'
    ),
    format('Kebijakan %I harus bersifat PERMISSIVE', e.policy_name)
)
FROM expected_policies e
ORDER BY e.table_name;

-- 4. Seluruh kebijakan hanya berlaku untuk authenticated.
SELECT ok(
    EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = e.table_name
          AND p.policyname = e.policy_name
          AND p.roles = ARRAY['authenticated']::name[]
    ),
    format('Kebijakan %I hanya berlaku untuk authenticated', e.policy_name)
)
FROM expected_policies e
ORDER BY e.table_name;

-- 5. Seluruh kebijakan hanya mengizinkan SELECT.
SELECT ok(
    EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = e.table_name
          AND p.policyname = e.policy_name
          AND p.cmd = 'SELECT'
    ),
    format('Kebijakan %I hanya mengizinkan SELECT', e.policy_name)
)
FROM expected_policies e
ORDER BY e.table_name;

-- 6. Ekspresi USING harus sesuai rancangan.
-- Normalisasi whitespace mencegah perbedaan format dianggap sebagai perubahan logika.
SELECT ok(
    EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = e.table_name
          AND p.policyname = e.policy_name
          AND regexp_replace(p.qual, '\s+', '', 'g')
              = regexp_replace(e.expected_qual, '\s+', '', 'g')
    ),
    format('Ekspresi USING kebijakan %I harus sesuai rancangan', e.policy_name)
)
FROM expected_policies e
ORDER BY e.table_name;

-- 7. Kebijakan SELECT tidak boleh memiliki WITH CHECK.
SELECT ok(
    EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = e.table_name
          AND p.policyname = e.policy_name
          AND p.with_check IS NULL
    ),
    format('Kebijakan %I tidak boleh memiliki WITH CHECK', e.policy_name)
)
FROM expected_policies e
ORDER BY e.table_name;

SELECT * FROM finish();

ROLLBACK;
