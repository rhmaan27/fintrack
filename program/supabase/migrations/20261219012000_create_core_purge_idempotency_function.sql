BEGIN;

SET LOCAL ROLE fintrack_core_owner;

-- Enable RLS without policies.
-- The core owner accesses this table as its owner.
ALTER TABLE private.idempotency_requests
    ENABLE ROW LEVEL SECURITY;

-- Support efficient retention cleanup.
CREATE INDEX IF NOT EXISTS idx_idempotency_requests_created_at
    ON private.idempotency_requests (created_at);

-- Remove idempotency records older than 30 days.
CREATE OR REPLACE FUNCTION private.core_purge_idempotency()
RETURNS BIGINT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_deleted_count BIGINT := 0;
BEGIN
    DELETE FROM private.idempotency_requests AS ir
    WHERE ir.created_at <
        (pg_catalog.statement_timestamp() - INTERVAL '30 days');

    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

    RETURN v_deleted_count;
END;
$function$;

-- Maintenance function: no runtime application role may execute it.
REVOKE ALL ON FUNCTION private.core_purge_idempotency()
    FROM PUBLIC, anon, authenticated, service_role, fintrack_api_owner;

COMMIT;
