BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.complete_idempotency_request(
    p_user_id UUID,
    p_request_id UUID,
    p_response_payload JSONB
)
RETURNS VOID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
    IF p_user_id IS NULL OR p_request_id IS NULL THEN
        RAISE EXCEPTION 'idempotency_identity_invalid'
            USING ERRCODE = '22023';
    END IF;

    IF p_response_payload IS NULL
       OR pg_catalog.jsonb_typeof(p_response_payload)
            IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'idempotency_response_invalid'
            USING ERRCODE = '22023';
    END IF;

    UPDATE private.idempotency_requests AS r
    SET
        response_payload = p_response_payload,
        completed_at = pg_catalog.clock_timestamp()
    WHERE r.user_id = p_user_id
      AND r.request_id = p_request_id
      AND r.completed_at IS NULL
      AND r.response_payload IS NULL;

    IF FOUND THEN
        RETURN;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM private.idempotency_requests AS r
        WHERE r.user_id = p_user_id
          AND r.request_id = p_request_id
    ) THEN
        RAISE EXCEPTION 'idempotency_request_already_completed'
            USING ERRCODE = '55000';
    END IF;

    RAISE EXCEPTION 'idempotency_request_not_found'
        USING ERRCODE = 'P0002';
END;
$function$;

-- Restrict execution to trusted internal roles.
REVOKE ALL ON FUNCTION
    private.complete_idempotency_request(UUID, UUID, JSONB)
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    private.complete_idempotency_request(UUID, UUID, JSONB)
    TO fintrack_api_owner;

COMMIT;