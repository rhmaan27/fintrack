BEGIN;

CREATE OR REPLACE FUNCTION public.prevent_active_item_in_deleted_group()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_group_deleted_at TIMESTAMPTZ;
BEGIN
    SELECT tg.deleted_at
    INTO v_group_deleted_at
    FROM public.transaction_groups AS tg
    WHERE tg.id = NEW.group_id
      AND tg.user_id = NEW.user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'transaction_group_not_found'
            USING ERRCODE = '23503';
    END IF;

    IF NEW.deleted_at IS NULL AND v_group_deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'cannot_create_active_item_in_deleted_group'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_active_item_in_deleted_group()
    FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_transaction_items_prevent_deleted_group
    BEFORE INSERT OR UPDATE
    ON public.transaction_items
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_active_item_in_deleted_group();

COMMIT;
