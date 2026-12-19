BEGIN;

GRANT fintrack_core_owner TO postgres
    WITH ADMIN FALSE, INHERIT FALSE, SET TRUE;

GRANT fintrack_api_owner TO postgres
    WITH ADMIN FALSE, INHERIT FALSE, SET TRUE;

CREATE SCHEMA private
    AUTHORIZATION fintrack_core_owner;

REVOKE ALL ON SCHEMA private
    FROM PUBLIC, anon, authenticated, service_role;

GRANT USAGE ON SCHEMA private
    TO fintrack_api_owner;

COMMIT;
