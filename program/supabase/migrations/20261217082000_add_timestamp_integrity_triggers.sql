BEGIN;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'created_at_immutable'
            USING ERRCODE = '23514';
    END IF;

    NEW.updated_at := pg_catalog.now();

    RETURN NEW;
END;
$$;

-- Prevent direct RPC execution of this trigger function.
REVOKE ALL ON FUNCTION public.handle_updated_at()
    FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_transaction_groups_updated_at
    BEFORE UPDATE ON public.transaction_groups
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_transaction_items_updated_at
    BEFORE UPDATE ON public.transaction_items
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

COMMIT;
