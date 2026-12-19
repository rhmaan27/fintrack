BEGIN;

CREATE OR REPLACE FUNCTION public.prevent_transaction_group_type_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.type IS DISTINCT FROM OLD.type THEN
        RAISE EXCEPTION 'transaction_group_type_immutable'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_transaction_group_type_update()
    FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_transaction_groups_type_immutable
    BEFORE UPDATE OF type
    ON public.transaction_groups
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_transaction_group_type_update();

COMMIT;
