BEGIN;

-- Allow the API owner to resolve auth.uid().
GRANT USAGE ON SCHEMA auth TO fintrack_api_owner;

GRANT EXECUTE ON FUNCTION auth.uid()
    TO fintrack_api_owner;

-- Temporarily allow the API owner to create public wrappers.
GRANT CREATE ON SCHEMA public TO fintrack_api_owner;

SET LOCAL ROLE fintrack_api_owner;

-- 1. Save transaction group.
CREATE OR REPLACE FUNCTION public.save_transaction_group(
    p_request_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'authentication_required'
            USING ERRCODE = '28000';
    END IF;

    RETURN private.core_save_transaction_group(
        v_user_id,
        p_request_id,
        p_payload
    );
END;
$function$;

-- 2. Add item.
CREATE OR REPLACE FUNCTION public.add_item(
    p_request_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'authentication_required'
            USING ERRCODE = '28000';
    END IF;

    RETURN private.core_add_item(
        v_user_id,
        p_request_id,
        p_payload
    );
END;
$function$;

-- 3. Update item.
CREATE OR REPLACE FUNCTION public.update_item(
    p_request_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'authentication_required'
            USING ERRCODE = '28000';
    END IF;

    RETURN private.core_update_item(
        v_user_id,
        p_request_id,
        p_payload
    );
END;
$function$;

-- 4. Delete item.
CREATE OR REPLACE FUNCTION public.delete_item(
    p_request_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'authentication_required'
            USING ERRCODE = '28000';
    END IF;

    RETURN private.core_delete_item(
        v_user_id,
        p_request_id,
        p_payload
    );
END;
$function$;

-- 5. Update group total.
CREATE OR REPLACE FUNCTION public.update_group_total(
    p_request_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'authentication_required'
            USING ERRCODE = '28000';
    END IF;

    RETURN private.core_update_group_total(
        v_user_id,
        p_request_id,
        p_payload
    );
END;
$function$;

-- 6. Delete group.
CREATE OR REPLACE FUNCTION public.delete_group(
    p_request_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'authentication_required'
            USING ERRCODE = '28000';
    END IF;

    RETURN private.core_delete_group(
        v_user_id,
        p_request_id,
        p_payload
    );
END;
$function$;

-- 7. Update profile settings.
CREATE OR REPLACE FUNCTION public.update_profile_settings(
    p_request_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_user_id UUID;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'authentication_required'
            USING ERRCODE = '28000';
    END IF;

    RETURN private.core_update_profile_settings(
        v_user_id,
        p_request_id,
        p_payload
    );
END;
$function$;

-- Revoke default PUBLIC execution and grant only to authenticated.
REVOKE ALL ON FUNCTION public.save_transaction_group(UUID, JSONB)
    FROM PUBLIC, anon, service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.save_transaction_group(UUID, JSONB)
    TO authenticated;

REVOKE ALL ON FUNCTION public.add_item(UUID, JSONB)
    FROM PUBLIC, anon, service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.add_item(UUID, JSONB)
    TO authenticated;

REVOKE ALL ON FUNCTION public.update_item(UUID, JSONB)
    FROM PUBLIC, anon, service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.update_item(UUID, JSONB)
    TO authenticated;

REVOKE ALL ON FUNCTION public.delete_item(UUID, JSONB)
    FROM PUBLIC, anon, service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_item(UUID, JSONB)
    TO authenticated;

REVOKE ALL ON FUNCTION public.update_group_total(UUID, JSONB)
    FROM PUBLIC, anon, service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.update_group_total(UUID, JSONB)
    TO authenticated;

REVOKE ALL ON FUNCTION public.delete_group(UUID, JSONB)
    FROM PUBLIC, anon, service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_group(UUID, JSONB)
    TO authenticated;

REVOKE ALL ON FUNCTION public.update_profile_settings(UUID, JSONB)
    FROM PUBLIC, anon, service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.update_profile_settings(UUID, JSONB)
    TO authenticated;

RESET ROLE;

-- The API owner must not retain schema creation privileges.
REVOKE CREATE ON SCHEMA public FROM fintrack_api_owner;

COMMIT;
