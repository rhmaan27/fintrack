BEGIN;

-- Create the trigger function as the owner of public.profiles.
SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.create_profile_for_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    INSERT INTO public.profiles (
        user_id,
        display_name,
        opening_balance,
        tracking_start_date,
        onboarded_at,
        group_seq,
        item_seq
    )
    VALUES (
        NEW.id,
        NULL,
        0,
        (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::date,
        NULL,
        0,
        0
    );

    RETURN NEW;
END;
$function$;

-- Restrict direct execution.
REVOKE ALL ON FUNCTION
    private.create_profile_for_new_auth_user()
    FROM PUBLIC, anon, authenticated, service_role, fintrack_api_owner;

-- PostgreSQL migration role needs EXECUTE to create the trigger.
GRANT EXECUTE ON FUNCTION
    private.create_profile_for_new_auth_user()
    TO postgres;

RESET ROLE;

-- Ensure the trigger is created by the expected migration role.
DO $guard$
BEGIN
    IF current_user <> 'postgres' THEN
        RAISE EXCEPTION
            'unexpected_trigger_creator: %',
            current_user;
    END IF;
END;
$guard$;

-- Automatically create a profile after Auth registration.
CREATE TRIGGER on_auth_user_created_create_profile
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION private.create_profile_for_new_auth_user();

COMMIT;