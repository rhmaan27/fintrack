BEGIN;

SET LOCAL ROLE fintrack_core_owner;

-- Replace the weak length-only validation.
ALTER TABLE private.idempotency_requests
    DROP CONSTRAINT chk_idempotency_request_hash;

-- Enforce lowercase SHA-256 hexadecimal format.
ALTER TABLE private.idempotency_requests
    ADD CONSTRAINT chk_idempotency_request_hash
    CHECK (request_hash ~ '^[0-9a-f]{64}$');

COMMIT;