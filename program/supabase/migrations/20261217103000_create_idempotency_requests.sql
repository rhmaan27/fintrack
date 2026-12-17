BEGIN;

GRANT REFERENCES ON TABLE public.profiles
    TO fintrack_core_owner;

SET LOCAL ROLE fintrack_core_owner;

CREATE TABLE private.idempotency_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES public.profiles(user_id)
        ON DELETE CASCADE,

    request_id UUID NOT NULL,
    operation TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    response_payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,

    CONSTRAINT uq_idempotency_user_request
        UNIQUE (user_id, request_id),

    CONSTRAINT chk_idempotency_operation
        CHECK (length(operation) BETWEEN 1 AND 100),

    CONSTRAINT chk_idempotency_request_hash
        CHECK (length(request_hash) = 64),

    CONSTRAINT chk_idempotency_completion
        CHECK (
            (completed_at IS NULL AND response_payload IS NULL)
            OR
            (completed_at IS NOT NULL AND response_payload IS NOT NULL)
        )
);

REVOKE ALL ON TABLE private.idempotency_requests
    FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
