BEGIN;

SELECT plan(12);

-- 1. Ownership schema.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_namespace
        WHERE nspname = 'private'
          AND pg_get_userbyid(nspowner) = 'fintrack_core_owner'
    ),
    '1',
    'Schema private harus dimiliki fintrack_core_owner'
);

-- 2-3. Role anon tidak boleh mengakses atau membuat objek.
SELECT ok(
    NOT has_schema_privilege('anon', 'private', 'USAGE'),
    'Role anon tidak boleh memiliki USAGE pada schema private'
);

SELECT ok(
    NOT has_schema_privilege('anon', 'private', 'CREATE'),
    'Role anon tidak boleh memiliki CREATE pada schema private'
);

-- 4-5. Role authenticated tidak boleh mengakses atau membuat objek.
SELECT ok(
    NOT has_schema_privilege('authenticated', 'private', 'USAGE'),
    'Role authenticated tidak boleh memiliki USAGE pada schema private'
);

SELECT ok(
    NOT has_schema_privilege('authenticated', 'private', 'CREATE'),
    'Role authenticated tidak boleh memiliki CREATE pada schema private'
);

-- 6-7. Role service_role tidak boleh mengakses atau membuat objek.
SELECT ok(
    NOT has_schema_privilege('service_role', 'private', 'USAGE'),
    'Role service_role tidak boleh memiliki USAGE pada schema private'
);

SELECT ok(
    NOT has_schema_privilege('service_role', 'private', 'CREATE'),
    'Role service_role tidak boleh memiliki CREATE pada schema private'
);

-- 8-9. API owner hanya boleh menggunakan schema.
SELECT ok(
    has_schema_privilege('fintrack_api_owner', 'private', 'USAGE'),
    'fintrack_api_owner harus memiliki USAGE pada schema private'
);

SELECT ok(
    NOT has_schema_privilege('fintrack_api_owner', 'private', 'CREATE'),
    'fintrack_api_owner tidak boleh memiliki CREATE pada schema private'
);

-- 10-11. Core owner memiliki akses penuh yang diperlukan.
SELECT ok(
    has_schema_privilege('fintrack_core_owner', 'private', 'USAGE'),
    'fintrack_core_owner harus memiliki USAGE pada schema private'
);

SELECT ok(
    has_schema_privilege('fintrack_core_owner', 'private', 'CREATE'),
    'fintrack_core_owner harus memiliki CREATE pada schema private'
);

-- 12. Tidak boleh ada privilege schema yang diberikan kepada PUBLIC.
SELECT is(
    (
        SELECT count(*)::text
        FROM pg_namespace n
        CROSS JOIN LATERAL aclexplode(
            COALESCE(n.nspacl, acldefault('n', n.nspowner))
        ) acl
        WHERE n.nspname = 'private'
          AND acl.grantee = 0
    ),
    '0',
    'Schema private tidak boleh memberikan privilege kepada PUBLIC'
);

SELECT * FROM finish();

ROLLBACK;
