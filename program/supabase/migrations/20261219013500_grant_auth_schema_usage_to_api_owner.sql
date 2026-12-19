BEGIN;

-- Requires the Supabase administrative bootstrap:
-- postgres must have USAGE ON SCHEMA auth WITH GRANT OPTION.

GRANT USAGE ON SCHEMA auth TO fintrack_api_owner;

GRANT EXECUTE ON FUNCTION auth.uid()
    TO fintrack_api_owner;

COMMIT;