BEGIN;

SELECT plan(21);

SET LOCAL ROLE postgres;

-- DB-28: Mutation RPC Privileges Test

-- ANON: seluruh RPC harus ditolak.
SELECT ok(
    NOT has_function_privilege(
        'anon',
        'public.save_transaction_group(uuid,jsonb)',
        'EXECUTE'
    ),
    'Anon tidak dapat menjalankan save_transaction_group'
);

SELECT ok(
    NOT has_function_privilege(
        'anon',
        'public.add_item(uuid,jsonb)',
        'EXECUTE'
    ),
    'Anon tidak dapat menjalankan add_item'
);

SELECT ok(
    NOT has_function_privilege(
        'anon',
        'public.update_item(uuid,jsonb)',
        'EXECUTE'
    ),
    'Anon tidak dapat menjalankan update_item'
);

SELECT ok(
    NOT has_function_privilege(
        'anon',
        'public.delete_item(uuid,jsonb)',
        'EXECUTE'
    ),
    'Anon tidak dapat menjalankan delete_item'
);

SELECT ok(
    NOT has_function_privilege(
        'anon',
        'public.update_group_total(uuid,jsonb)',
        'EXECUTE'
    ),
    'Anon tidak dapat menjalankan update_group_total'
);

SELECT ok(
    NOT has_function_privilege(
        'anon',
        'public.delete_group(uuid,jsonb)',
        'EXECUTE'
    ),
    'Anon tidak dapat menjalankan delete_group'
);

SELECT ok(
    NOT has_function_privilege(
        'anon',
        'public.update_profile_settings(uuid,jsonb)',
        'EXECUTE'
    ),
    'Anon tidak dapat menjalankan update_profile_settings'
);

-- AUTHENTICATED: seluruh RPC harus diizinkan.
SELECT ok(
    has_function_privilege(
        'authenticated',
        'public.save_transaction_group(uuid,jsonb)',
        'EXECUTE'
    ),
    'Authenticated dapat menjalankan save_transaction_group'
);

SELECT ok(
    has_function_privilege(
        'authenticated',
        'public.add_item(uuid,jsonb)',
        'EXECUTE'
    ),
    'Authenticated dapat menjalankan add_item'
);

SELECT ok(
    has_function_privilege(
        'authenticated',
        'public.update_item(uuid,jsonb)',
        'EXECUTE'
    ),
    'Authenticated dapat menjalankan update_item'
);

SELECT ok(
    has_function_privilege(
        'authenticated',
        'public.delete_item(uuid,jsonb)',
        'EXECUTE'
    ),
    'Authenticated dapat menjalankan delete_item'
);

SELECT ok(
    has_function_privilege(
        'authenticated',
        'public.update_group_total(uuid,jsonb)',
        'EXECUTE'
    ),
    'Authenticated dapat menjalankan update_group_total'
);

SELECT ok(
    has_function_privilege(
        'authenticated',
        'public.delete_group(uuid,jsonb)',
        'EXECUTE'
    ),
    'Authenticated dapat menjalankan delete_group'
);

SELECT ok(
    has_function_privilege(
        'authenticated',
        'public.update_profile_settings(uuid,jsonb)',
        'EXECUTE'
    ),
    'Authenticated dapat menjalankan update_profile_settings'
);

-- SERVICE_ROLE: seluruh RPC harus ditolak sesuai grant aktual.
SELECT ok(
    NOT has_function_privilege(
        'service_role',
        'public.save_transaction_group(uuid,jsonb)',
        'EXECUTE'
    ),
    'Service_role tidak dapat menjalankan save_transaction_group'
);

SELECT ok(
    NOT has_function_privilege(
        'service_role',
        'public.add_item(uuid,jsonb)',
        'EXECUTE'
    ),
    'Service_role tidak dapat menjalankan add_item'
);

SELECT ok(
    NOT has_function_privilege(
        'service_role',
        'public.update_item(uuid,jsonb)',
        'EXECUTE'
    ),
    'Service_role tidak dapat menjalankan update_item'
);

SELECT ok(
    NOT has_function_privilege(
        'service_role',
        'public.delete_item(uuid,jsonb)',
        'EXECUTE'
    ),
    'Service_role tidak dapat menjalankan delete_item'
);

SELECT ok(
    NOT has_function_privilege(
        'service_role',
        'public.update_group_total(uuid,jsonb)',
        'EXECUTE'
    ),
    'Service_role tidak dapat menjalankan update_group_total'
);

SELECT ok(
    NOT has_function_privilege(
        'service_role',
        'public.delete_group(uuid,jsonb)',
        'EXECUTE'
    ),
    'Service_role tidak dapat menjalankan delete_group'
);

SELECT ok(
    NOT has_function_privilege(
        'service_role',
        'public.update_profile_settings(uuid,jsonb)',
        'EXECUTE'
    ),
    'Service_role tidak dapat menjalankan update_profile_settings'
);

SELECT * FROM finish(true);

ROLLBACK;
