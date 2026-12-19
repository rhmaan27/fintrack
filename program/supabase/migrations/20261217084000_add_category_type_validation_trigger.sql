BEGIN;

CREATE OR REPLACE FUNCTION public.validate_transaction_item_category()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_group_type TEXT;
BEGIN
    SELECT tg.type
    INTO v_group_type
    FROM public.transaction_groups AS tg
    WHERE tg.id = NEW.group_id
      AND tg.user_id = NEW.user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'transaction_group_not_found'
            USING ERRCODE = '23503';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.categories AS c
        WHERE c.name = NEW.category
          AND c.type = v_group_type
    ) THEN
        RAISE EXCEPTION 'category_type_mismatch'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_transaction_item_category()
    FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_transaction_items_validate_category
    BEFORE INSERT OR UPDATE OF group_id, category
    ON public.transaction_items
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_transaction_item_category();

COMMIT;
