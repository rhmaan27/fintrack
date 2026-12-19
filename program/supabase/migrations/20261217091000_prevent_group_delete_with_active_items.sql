BEGIN;

CREATE OR REPLACE FUNCTION public.prevent_group_soft_delete_with_active_items()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
        IF EXISTS (
            SELECT 1
            FROM public.transaction_items AS ti
            WHERE ti.group_id = OLD.id
              AND ti.user_id = OLD.user_id
              AND ti.deleted_at IS NULL
        ) THEN
            RAISE EXCEPTION 'group_has_active_items'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_group_soft_delete_with_active_items()
    FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_transaction_groups_prevent_active_item_delete
    BEFORE UPDATE OF deleted_at
    ON public.transaction_groups
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_group_soft_delete_with_active_items();

COMMIT;
