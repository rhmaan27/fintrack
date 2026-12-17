BEGIN;

CREATE OR REPLACE FUNCTION public.prevent_soft_delete_reversal()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF OLD.deleted_at IS NOT NULL
       AND NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
        RAISE EXCEPTION 'soft_delete_is_permanent'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_soft_delete_reversal()
    FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_transaction_groups_soft_delete_immutable
    BEFORE UPDATE OF deleted_at
    ON public.transaction_groups
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_soft_delete_reversal();

CREATE TRIGGER trg_transaction_items_soft_delete_immutable
    BEFORE UPDATE OF deleted_at
    ON public.transaction_items
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_soft_delete_reversal();

COMMIT;
