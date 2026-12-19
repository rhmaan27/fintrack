BEGIN;

CREATE OR REPLACE FUNCTION public.prevent_display_no_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.display_no IS DISTINCT FROM OLD.display_no THEN
        RAISE EXCEPTION 'display_no_immutable'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_display_no_update()
    FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_transaction_groups_display_no_immutable
    BEFORE UPDATE ON public.transaction_groups
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_display_no_update();

CREATE TRIGGER trg_transaction_items_display_no_immutable
    BEFORE UPDATE ON public.transaction_items
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_display_no_update();

COMMIT;
