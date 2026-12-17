BEGIN;

CREATE OR REPLACE FUNCTION public.prevent_profile_counter_decrease()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.group_seq < OLD.group_seq THEN
        RAISE EXCEPTION 'group_seq_cannot_decrease'
            USING ERRCODE = '23514';
    END IF;

    IF NEW.item_seq < OLD.item_seq THEN
        RAISE EXCEPTION 'item_seq_cannot_decrease'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_profile_counter_decrease()
    FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_profiles_prevent_counter_decrease
    BEFORE UPDATE OF group_seq, item_seq
    ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_profile_counter_decrease();

COMMIT;
