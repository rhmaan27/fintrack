BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE OR REPLACE FUNCTION private.core_delete_item(
    p_user_id UUID,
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
    v_item_id UUID;
    v_group_id UUID;
    v_item_group_id UUID;

    v_onboarded_at TIMESTAMPTZ;

    v_group_deleted_at TIMESTAMPTZ;
    v_item_deleted_at TIMESTAMPTZ;

    v_display_no INTEGER;
    v_description TEXT;
    v_amount BIGINT;
    v_category TEXT;
    v_deleted_at TIMESTAMPTZ;

    v_canonical_payload JSONB;
    v_is_replay BOOLEAN;
    v_previous_snapshot JSONB;
    v_snapshot JSONB;

    v_key TEXT;

    v_required_keys CONSTANT TEXT[] := ARRAY[
        'id'
    ];

    v_allowed_keys CONSTANT TEXT[] := ARRAY[
        'id'
    ];

    v_forbidden_keys CONSTANT TEXT[] := ARRAY[
        'user_id',
        'userId',
        'group_id',
        'groupId',
        'display_no',
        'displayNo',
        'display_id',
        'displayId',
        'request_id',
        'requestId',
        'description',
        'amount',
        'category',
        'created_at',
        'createdAt',
        'updated_at',
        'updatedAt',
        'deleted_at',
        'deletedAt',
        'unallocated_amount',
        'unallocatedAmount'
    ];

BEGIN
    ----------------------------------------------------------------
    -- 1. Validate trusted user context and payload structure
    ----------------------------------------------------------------

    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'user_context_required'
            USING ERRCODE = '22023';
    END IF;

    IF p_payload IS NULL
       OR pg_catalog.jsonb_typeof(p_payload)
            IS DISTINCT FROM 'object'
    THEN
        RAISE EXCEPTION 'payload_invalid'
            USING ERRCODE = '22023';
    END IF;

    FOR v_key IN
        SELECT pg_catalog.jsonb_object_keys(p_payload)
    LOOP
        IF v_key = ANY(v_forbidden_keys) THEN
            RAISE EXCEPTION 'forbidden_field'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field', v_key
                )::TEXT;
        END IF;

        IF NOT (v_key = ANY(v_allowed_keys)) THEN
            RAISE EXCEPTION 'unknown_field'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field', v_key
                )::TEXT;
        END IF;
    END LOOP;

    FOREACH v_key IN ARRAY v_required_keys
    LOOP
        IF NOT (p_payload ? v_key) THEN
            RAISE EXCEPTION 'payload_field_missing'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field', v_key
                )::TEXT;
        END IF;
    END LOOP;

    ----------------------------------------------------------------
    -- 2. Validate item UUID
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'id')
            IS DISTINCT FROM 'string'
       OR (p_payload ->> 'id') !~*
          '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN
        RAISE EXCEPTION 'id_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"id"}';
    END IF;

    v_item_id := (p_payload ->> 'id')::UUID;

    ----------------------------------------------------------------
    -- 3. Build canonical payload for idempotency
    ----------------------------------------------------------------

    v_canonical_payload := pg_catalog.jsonb_build_object(
        'id', v_item_id::TEXT
    );

    ----------------------------------------------------------------
    -- 4. Lock profile and read onboarding state
    ----------------------------------------------------------------

    SELECT
        p.onboarded_at
    INTO
        v_onboarded_at
    FROM public.profiles AS p
    WHERE p.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'profile_not_found'
            USING ERRCODE = 'P0002';
    END IF;

    ----------------------------------------------------------------
    -- 5. Check idempotency before current item state
    ----------------------------------------------------------------

    SELECT
        r.is_replay,
        r.response_payload
    INTO
        v_is_replay,
        v_previous_snapshot
    FROM private.begin_idempotency_request(
        p_user_id,
        p_request_id,
        'delete_item',
        v_canonical_payload
    ) AS r;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'idempotency_request_unavailable'
            USING ERRCODE = '55000';
    END IF;

    IF v_is_replay THEN
        RETURN pg_catalog.jsonb_build_object(
            'ok', TRUE,
            'operation', 'delete_item',
            'replayed', TRUE,
            'data', v_previous_snapshot
        );
    END IF;

    ----------------------------------------------------------------
    -- 6. Require completed onboarding for a new operation
    ----------------------------------------------------------------

    IF v_onboarded_at IS NULL THEN
        RAISE EXCEPTION 'onboarding_required'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 7. Find parent group without acquiring an item lock
    ----------------------------------------------------------------

    SELECT
        ti.group_id
    INTO
        v_group_id
    FROM public.transaction_items AS ti
    WHERE ti.id = v_item_id
      AND ti.user_id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'not_found'
            USING ERRCODE = 'P0002';
    END IF;

    ----------------------------------------------------------------
    -- 8. Lock parent group
    ----------------------------------------------------------------

    SELECT
        tg.deleted_at
    INTO
        v_group_deleted_at
    FROM public.transaction_groups AS tg
    WHERE tg.id = v_group_id
      AND tg.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'not_found'
            USING ERRCODE = 'P0002';
    END IF;

    ----------------------------------------------------------------
    -- 9. Lock target item
    ----------------------------------------------------------------

    SELECT
        ti.group_id,
        ti.display_no,
        ti.description,
        ti.amount,
        ti.category,
        ti.deleted_at
    INTO
        v_item_group_id,
        v_display_no,
        v_description,
        v_amount,
        v_category,
        v_item_deleted_at
    FROM public.transaction_items AS ti
    WHERE ti.id = v_item_id
      AND ti.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'not_found'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_item_group_id IS DISTINCT FROM v_group_id THEN
        RAISE EXCEPTION 'not_found'
            USING ERRCODE = 'P0002';
    END IF;

    ----------------------------------------------------------------
    -- 10. Reject repeated deletion
    ----------------------------------------------------------------

    IF v_item_deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'already_deleted'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 11. Reject active item in deleted group
    ----------------------------------------------------------------

    IF v_group_deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'deleted'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 12. Soft-delete the item
    ----------------------------------------------------------------

    UPDATE public.transaction_items AS ti
    SET deleted_at = pg_catalog.now()
    WHERE ti.id = v_item_id
      AND ti.group_id = v_group_id
      AND ti.user_id = p_user_id
      AND ti.deleted_at IS NULL
    RETURNING
        ti.deleted_at
    INTO
        v_deleted_at;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'already_deleted'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 13. Build operation snapshot
    ----------------------------------------------------------------

    v_snapshot := pg_catalog.jsonb_build_object(
        'id', v_item_id,
        'group_id', v_group_id,
        'display_no', v_display_no,
        'description', v_description,
        'amount', v_amount,
        'category', v_category,
        'deleted_at', v_deleted_at
    );

    ----------------------------------------------------------------
    -- 14. Complete idempotency record in the same transaction
    ----------------------------------------------------------------

    PERFORM private.complete_idempotency_request(
        p_user_id,
        p_request_id,
        v_snapshot
    );

    ----------------------------------------------------------------
    -- 15. Return success envelope
    ----------------------------------------------------------------

    RETURN pg_catalog.jsonb_build_object(
        'ok', TRUE,
        'operation', 'delete_item',
        'replayed', FALSE,
        'data', v_snapshot
    );
END;
$function$;

REVOKE ALL ON FUNCTION
    private.core_delete_item(UUID, UUID, JSONB)
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    private.core_delete_item(UUID, UUID, JSONB)
    TO fintrack_api_owner;

COMMIT;
