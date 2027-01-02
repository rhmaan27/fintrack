
BEGIN;

SELECT plan(6);

-- DB-27: Update Profile Settings Authentication
-- and Authorization Test

-- 1. Memeriksa privilege EXECUTE RPC.

SET LOCAL ROLE postgres;

SELECT ok(
    NOT has_function_privilege(
        'anon',
        'public.update_profile_settings(uuid,jsonb)',
        'EXECUTE'
    ),
    'Role anon tidak memiliki privilege EXECUTE RPC'
);

SELECT ok(
    has_function_privilege(
        'authenticated',
        'public.update_profile_settings(uuid,jsonb)',
        'EXECUTE'
    ),
    'Role authenticated memiliki privilege EXECUTE RPC'
);

SELECT ok(
    NOT has_function_privilege(
        'service_role',
        'public.update_profile_settings(uuid,jsonb)',
        'EXECUTE'
    ),
    'Role service_role tidak memiliki privilege EXECUTE RPC'
);

-- 2. Memastikan role anon tidak dapat menjalankan RPC.

SET LOCAL ROLE anon;

SELECT set_config(
    'request.jwt.claim.sub',
    '',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{}',
    true
);

SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '27150000-0000-4000-8000-000000000001',
        '{"display_name":"Percobaan Anon"}'::jsonb
    )
    $$,
    '42501',
    NULL,
    'Role anon ditolak ketika mencoba menjalankan RPC'
);

-- 3. Memastikan authenticated tanpa identitas JWT
-- ditolak oleh wrapper RPC.

SET LOCAL ROLE authenticated;

SELECT set_config(
    'request.jwt.claim.sub',
    '',
    true
);

SELECT set_config(
    'request.jwt.claims',
    '{}',
    true
);

SELECT throws_ok(
    $$
    SELECT public.update_profile_settings(
        '27150000-0000-4000-8000-000000000002',
        '{"display_name":"Percobaan Tanpa Identitas"}'::jsonb
    )
    $$,
    '28000',
    'authentication_required',
    'Authenticated tanpa identitas JWT ditolak oleh wrapper RPC'
);

-- 4. Memastikan kegagalan autentikasi tidak membuat
-- idempotency record.

SET LOCAL ROLE postgres;

SELECT ok(
    NOT EXISTS (
        SELECT 1
        FROM private.idempotency_requests
        WHERE request_id IN (
            '27150000-0000-4000-8000-000000000001',
            '27150000-0000-4000-8000-000000000002'
        )
        AND operation = 'update_profile_settings'
    ),
    'Pemanggilan tanpa autentikasi tidak meninggalkan idempotency record'
);

SELECT * FROM finish(true);

ROLLBACK;
