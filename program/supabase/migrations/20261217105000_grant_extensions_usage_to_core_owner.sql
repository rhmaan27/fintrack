BEGIN;

-- Allow core functions to access pgcrypto functions.
GRANT USAGE ON SCHEMA extensions
    TO fintrack_core_owner;

COMMIT;