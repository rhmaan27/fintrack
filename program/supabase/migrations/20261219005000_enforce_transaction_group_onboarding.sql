BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.enforce_transaction_group_onboarding()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_onboarded_at TIMESTAMPTZ;
BEGIN
    -- Lock and inspect the owner's profile.
    SELECT p.onboarded_at
    INTO v_onboarded_at
    FROM public.profiles AS p
    WHERE p.user_id = NEW.user_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'profile_not_found'
            USING ERRCODE = 'P0002';
    END IF;

    -- Transactions cannot be created before onboarding is completed.
    IF v_onboarded_at IS NULL THEN
        RAISE EXCEPTION 'onboarding_required'
            USING ERRCODE = '55000';
    END IF;

    RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION
    private.enforce_transaction_group_onboarding()
    FROM PUBLIC, anon, authenticated, service_role, fintrack_api_owner;

CREATE TRIGGER trg_transaction_groups_require_onboarding
    BEFORE INSERT
    ON public.transaction_groups
    FOR EACH ROW
    EXECUTE FUNCTION private.enforce_transaction_group_onboarding();

COMMIT;
