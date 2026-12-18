
BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.normalize_transaction_text(
    p_value TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
STRICT
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_normalized TEXT;
BEGIN
    -- Normalize Unicode to NFC.
    v_normalized := normalize(p_value, NFC);

    -- Reject C0, DEL, and C1 control characters.
    IF v_normalized ~ '[[:cntrl:]]' THEN
        RAISE EXCEPTION 'transaction_text_control_character'
            USING ERRCODE = '22023';
    END IF;

    -- Trim U+0020 spaces from both edges.
    v_normalized := pg_catalog.btrim(v_normalized, ' ');

    -- Collapse consecutive U+0020 spaces.
    v_normalized := pg_catalog.regexp_replace(
        v_normalized,
        ' +',
        ' ',
        'g'
    );

    RETURN v_normalized;
END;
$function$;

-- Restrict direct execution to trusted internal roles.
REVOKE ALL ON FUNCTION
    private.normalize_transaction_text(TEXT)
    FROM PUBLIC, anon, authenticated, service_role, fintrack_api_owner;

COMMIT;
