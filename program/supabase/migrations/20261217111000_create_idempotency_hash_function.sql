BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.compute_idempotency_hash(
    p_operation TEXT,
    p_payload JSONB
)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_canonical_payload TEXT;
BEGIN
    IF p_operation IS NULL
       OR pg_catalog.char_length(p_operation) NOT BETWEEN 1 AND 100 THEN
        RAISE EXCEPTION 'idempotency_operation_invalid'
            USING ERRCODE = '22023';
    END IF;

    IF p_payload IS NULL
       OR pg_catalog.jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'idempotency_payload_invalid'
            USING ERRCODE = '22023';
    END IF;

    -- Build canonical JSONB containing operation and payload.
    v_canonical_payload := pg_catalog.jsonb_build_object(
        'operation', p_operation,
        'payload', p_payload
    )::TEXT;

    -- Generate lowercase SHA-256 hexadecimal hash.
    RETURN pg_catalog.encode(
        extensions.digest(
            pg_catalog.convert_to(v_canonical_payload, 'UTF8'),
            'sha256'
        ),
        'hex'
    );
END;
$function$;

-- Prevent direct execution by application roles.
REVOKE ALL ON FUNCTION private.compute_idempotency_hash(TEXT, JSONB)
    FROM PUBLIC, anon, authenticated, service_role, fintrack_api_owner;

COMMIT;