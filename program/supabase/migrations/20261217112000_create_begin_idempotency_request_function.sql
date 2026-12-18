BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.begin_idempotency_request(
    p_user_id UUID,
    p_request_id UUID,
    p_operation TEXT,
    p_payload JSONB
)
RETURNS TABLE (
    is_replay BOOLEAN,
    response_payload JSONB
)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_request_hash TEXT;
    v_inserted_id UUID;

    v_existing_operation TEXT;
    v_existing_hash TEXT;
    v_existing_response JSONB;
    v_existing_completed_at TIMESTAMPTZ;
BEGIN
    -- Validate trusted identity and request identifier.
    IF p_user_id IS NULL OR p_request_id IS NULL THEN
        RAISE EXCEPTION 'idempotency_identity_invalid'
            USING ERRCODE = '22023';
    END IF;

    -- Compute hash internally to prevent inconsistent hash input.
    v_request_hash :=
        private.compute_idempotency_hash(
            p_operation,
            p_payload
        );

    -- Attempt to register a new request.
    INSERT INTO private.idempotency_requests (
        user_id,
        request_id,
        operation,
        request_hash
    )
    VALUES (
        p_user_id,
        p_request_id,
        p_operation,
        v_request_hash
    )
    ON CONFLICT (user_id, request_id) DO NOTHING
    RETURNING id INTO v_inserted_id;

    -- A newly inserted request can proceed.
    IF FOUND THEN
        RETURN QUERY
        SELECT false, NULL::JSONB;

        RETURN;
    END IF;

    -- A duplicate request exists.
    -- Lock the existing record before evaluating its state.
    SELECT
        r.operation,
        r.request_hash,
        r.response_payload,
        r.completed_at
    INTO
        v_existing_operation,
        v_existing_hash,
        v_existing_response,
        v_existing_completed_at
    FROM private.idempotency_requests AS r
    WHERE r.user_id = p_user_id
      AND r.request_id = p_request_id
    FOR UPDATE;

    -- The existing record disappeared during concurrent processing.
    IF NOT FOUND THEN
        RAISE EXCEPTION 'idempotency_request_unavailable'
            USING ERRCODE = '40001';
    END IF;

    -- Same request ID cannot represent another operation or payload.
    IF v_existing_operation IS DISTINCT FROM p_operation
       OR v_existing_hash IS DISTINCT FROM v_request_hash THEN
        RAISE EXCEPTION 'idempotency_conflict'
            USING ERRCODE = 'P0001';
    END IF;

    -- A committed pending record indicates an incomplete operation.
    IF v_existing_completed_at IS NULL
       OR v_existing_response IS NULL THEN
        RAISE EXCEPTION 'idempotency_request_incomplete'
            USING ERRCODE = '55000';
    END IF;

    -- Return the previously completed response.
    RETURN QUERY
    SELECT true, v_existing_response;
END;
$function$;

-- Restrict execution to trusted internal roles.
REVOKE ALL ON FUNCTION
    private.begin_idempotency_request(UUID, UUID, TEXT, JSONB)
    FROM PUBLIC, anon, authenticated, service_role;

-- Allow the API wrapper owner to invoke the core function.
GRANT EXECUTE ON FUNCTION
    private.begin_idempotency_request(UUID, UUID, TEXT, JSONB)
    TO fintrack_api_owner;

COMMIT;