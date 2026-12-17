BEGIN;

SET LOCAL ROLE fintrack_core_owner;

GRANT USAGE ON SCHEMA private
    TO fintrack_api_owner;

COMMIT;
