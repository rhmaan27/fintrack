BEGIN;

SET LOCAL ROLE fintrack_core_owner;

ALTER FUNCTION private.canonicalize_transaction_group_payload(JSONB)
    STABLE;

COMMIT;
