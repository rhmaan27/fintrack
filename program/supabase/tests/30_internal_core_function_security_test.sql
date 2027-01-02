BEGIN;

SELECT plan(11);

-- 1. Memastikan jumlah fungsi core tetap delapan.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname LIKE 'core\_%' ESCAPE '\'
    ),
    '8',
    'Harus terdapat tepat delapan fungsi internal core'
);

-- 2. Memastikan seluruh fungsi yang diaudit tercatat.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname IN (
              'core_add_item',
              'core_delete_group',
              'core_delete_item',
              'core_purge_idempotency',
              'core_save_transaction_group',
              'core_update_group_total',
              'core_update_item',
              'core_update_profile_settings'
          )
    ),
    '8',
    'Seluruh delapan fungsi core yang diharapkan harus tersedia'
);

-- 3. Seluruh fungsi harus dimiliki fintrack_core_owner.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname LIKE 'core\_%' ESCAPE '\'
          AND pg_get_userbyid(p.proowner) = 'fintrack_core_owner'
    ),
    '8',
    'Seluruh fungsi core harus dimiliki fintrack_core_owner'
);

-- 4. Seluruh fungsi harus menggunakan SECURITY DEFINER.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname LIKE 'core\_%' ESCAPE '\'
          AND p.prosecdef
    ),
    '8',
    'Seluruh fungsi core harus menggunakan SECURITY DEFINER'
);

-- 5. Seluruh fungsi harus menggunakan search_path kosong.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname LIKE 'core\_%' ESCAPE '\'
          AND p.proconfig = ARRAY['search_path=""']::text[]
    ),
    '8',
    'Seluruh fungsi core harus menggunakan search_path kosong'
);

-- 6. anon tidak boleh memiliki EXECUTE.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname LIKE 'core\_%' ESCAPE '\'
          AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
    ),
    '8',
    'Role anon tidak boleh memiliki EXECUTE pada fungsi core'
);

-- 7. authenticated tidak boleh memiliki EXECUTE langsung.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname LIKE 'core\_%' ESCAPE '\'
          AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
    ),
    '8',
    'Role authenticated tidak boleh memiliki EXECUTE langsung pada fungsi core'
);

-- 8. service_role tidak boleh memiliki EXECUTE.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname LIKE 'core\_%' ESCAPE '\'
          AND NOT has_function_privilege('service_role', p.oid, 'EXECUTE')
    ),
    '8',
    'Role service_role tidak boleh memiliki EXECUTE pada fungsi core'
);

-- 9. fintrack_core_owner harus memiliki EXECUTE seluruh fungsi core.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname LIKE 'core\_%' ESCAPE '\'
          AND has_function_privilege('fintrack_core_owner', p.oid, 'EXECUTE')
    ),
    '8',
    'fintrack_core_owner harus memiliki EXECUTE seluruh fungsi core'
);

-- 10. fintrack_api_owner hanya boleh menjalankan tujuh fungsi core.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname LIKE 'core\_%' ESCAPE '\'
          AND has_function_privilege('fintrack_api_owner', p.oid, 'EXECUTE')
    ),
    '7',
    'fintrack_api_owner harus memiliki EXECUTE pada tujuh fungsi core'
);

-- 11. fintrack_api_owner tidak boleh menjalankan fungsi purge.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'private'
          AND p.proname = 'core_purge_idempotency'
          AND NOT has_function_privilege('fintrack_api_owner', p.oid, 'EXECUTE')
    ),
    '1',
    'fintrack_api_owner tidak boleh memiliki EXECUTE pada core_purge_idempotency'
);

SELECT * FROM finish();

ROLLBACK;
