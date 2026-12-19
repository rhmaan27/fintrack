BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE OR REPLACE FUNCTION private.core_update_item(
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

    v_group_type TEXT;
    v_group_total BIGINT;
    v_group_deleted_at TIMESTAMPTZ;

    v_item_deleted_at TIMESTAMPTZ;
    v_display_no INTEGER;

    v_description TEXT;
    v_category TEXT;

    v_amount_numeric NUMERIC;
    v_amount BIGINT;

    v_active_items_total NUMERIC;
    v_new_items_total NUMERIC;

    v_canonical_payload JSONB;
    v_is_replay BOOLEAN;
    v_previous_snapshot JSONB;
    v_snapshot JSONB;

    v_key TEXT;

    v_required_keys CONSTANT TEXT[] := ARRAY[
        'id',
        'description',
        'amount',
        'category'
    ];

    v_allowed_keys CONSTANT TEXT[] := ARRAY[
        'id',
        'description',
        'amount',
        'category'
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
    -- 3. Validate and normalize description
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'description')
            IS DISTINCT FROM 'string'
    THEN
        RAISE EXCEPTION 'text_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"description"}';
    END IF;

    BEGIN
        v_description := private.normalize_transaction_text(
            p_payload ->> 'description'
        );
    EXCEPTION
        WHEN SQLSTATE '22023' THEN
            IF SQLERRM = 'transaction_text_control_character' THEN
                RAISE EXCEPTION 'text_control_character'
                    USING ERRCODE = '22023',
                    DETAIL = '{"field":"description"}';
            END IF;

            RAISE;
    END;

    IF pg_catalog.char_length(v_description) = 0 THEN
        RAISE EXCEPTION 'text_empty'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"description"}';
    END IF;

    IF pg_catalog.char_length(v_description) > 100 THEN
        RAISE EXCEPTION 'text_too_long'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"description"}';
    END IF;

    ----------------------------------------------------------------
    -- 4. Validate item amount
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'amount')
            IS DISTINCT FROM 'number'
    THEN
        RAISE EXCEPTION 'amount_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"amount"}';
    END IF;

    BEGIN
        v_amount_numeric := (p_payload ->> 'amount')::NUMERIC;
    EXCEPTION
        WHEN invalid_text_representation
          OR numeric_value_out_of_range
        THEN
            RAISE EXCEPTION 'amount_invalid'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"amount"}';
    END;

    IF v_amount_numeric < 1
       OR v_amount_numeric <> pg_catalog.trunc(v_amount_numeric)
    THEN
        RAISE EXCEPTION 'amount_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"amount"}';
    END IF;

    IF v_amount_numeric > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003',
            DETAIL = '{"field":"amount"}';
    END IF;

    v_amount := v_amount_numeric::BIGINT;

    ----------------------------------------------------------------
    -- 5. Validate category field
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'category')
            IS DISTINCT FROM 'string'
    THEN
        RAISE EXCEPTION 'category_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"category"}';
    END IF;

    v_category := p_payload ->> 'category';

    ----------------------------------------------------------------
    -- 6. Build canonical payload for idempotency
    ----------------------------------------------------------------

    v_canonical_payload := pg_catalog.jsonb_build_object(
        'id', v_item_id::TEXT,
        'description', v_description,
        'amount', v_amount,
        'category', v_category
    );

    ----------------------------------------------------------------
    -- 7. Lock profile and read onboarding state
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
    -- 8. Check idempotency before current item state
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
        'update_item',
        v_canonical_payload
    ) AS r;

    IF v_is_replay THEN
        RETURN pg_catalog.jsonb_build_object(
            'ok', TRUE,
            'operation', 'update_item',
            'replayed', TRUE,
            'data', v_previous_snapshot
        );
    END IF;

    ----------------------------------------------------------------
    -- 9. Require completed onboarding for a new operation
    ----------------------------------------------------------------

    IF v_onboarded_at IS NULL THEN
        RAISE EXCEPTION 'onboarding_required'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 10. Find parent group without acquiring an item lock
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
    -- 11. Lock and validate parent group
    ----------------------------------------------------------------

    SELECT
        tg.type,
        tg.total_amount,
        tg.deleted_at
    INTO
        v_group_type,
        v_group_total,
        v_group_deleted_at
    FROM public.transaction_groups AS tg
    WHERE tg.id = v_group_id
      AND tg.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'not_found'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_group_deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'deleted'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 12. Lock and validate target item
    ----------------------------------------------------------------

    SELECT
        ti.group_id,
        ti.display_no,
        ti.deleted_at
    INTO
        v_item_group_id,
        v_display_no,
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

    IF v_item_deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'deleted'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 13. Validate category against parent group type
    ----------------------------------------------------------------

    IF NOT EXISTS (
        SELECT 1
        FROM public.categories AS c
        WHERE c.name = v_category
          AND c.type = v_group_type
    ) THEN
        RAISE EXCEPTION 'category_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"category"}';
    END IF;

    ----------------------------------------------------------------
    -- 14. Calculate active item total excluding target item
    ----------------------------------------------------------------

    SELECT
        COALESCE(
            pg_catalog.sum(ti.amount::NUMERIC),
            0::NUMERIC
        )
    INTO
        v_active_items_total
    FROM public.transaction_items AS ti
    WHERE ti.group_id = v_group_id
      AND ti.user_id = p_user_id
      AND ti.deleted_at IS NULL
      AND ti.id <> v_item_id;

    v_new_items_total := v_active_items_total
        + v_amount::NUMERIC;

    IF v_new_items_total > v_group_total::NUMERIC THEN
        RAISE EXCEPTION 'items_exceed_total'
            USING ERRCODE = '22023',
            DETAIL = pg_catalog.jsonb_build_object(
                'field', 'amount',
                'excess_amount',
                v_new_items_total - v_group_total::NUMERIC
            )::TEXT;
    END IF;

    ----------------------------------------------------------------
    -- 15. Update item without changing UUID or display_no
    ----------------------------------------------------------------

    UPDATE public.transaction_items AS ti
    SET
        description = v_description,
        amount = v_amount,
        category = v_category
    WHERE ti.id = v_item_id
      AND ti.group_id = v_group_id
      AND ti.user_id = p_user_id
      AND ti.deleted_at IS NULL
    RETURNING
        ti.display_no,
        ti.description,
        ti.amount,
        ti.category
    INTO
        v_display_no,
        v_description,
        v_amount,
        v_category;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'not_found'
            USING ERRCODE = 'P0002';
    END IF;

    ----------------------------------------------------------------
    -- 16. Build operation snapshot
    ----------------------------------------------------------------

    v_snapshot := pg_catalog.jsonb_build_object(
        'id', v_item_id,
        'group_id', v_group_id,
        'display_no', v_display_no,
        'description', v_description,
        'amount', v_amount,
        'category', v_category
    );

    ----------------------------------------------------------------
    -- 17. Complete idempotency record in the same transaction
    ----------------------------------------------------------------

    PERFORM private.complete_idempotency_request(
        p_user_id,
        p_request_id,
        v_snapshot
    );

    ----------------------------------------------------------------
    -- 18. Return success envelope
    ----------------------------------------------------------------

    RETURN pg_catalog.jsonb_build_object(
        'ok', TRUE,
        'operation', 'update_item',
        'replayed', FALSE,
        'data', v_snapshot
    );
END;
$function$;

REVOKE ALL ON FUNCTION
    private.core_update_item(UUID, UUID, JSONB)
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    private.core_update_item(UUID, UUID, JSONB)
    TO fintrack_api_owner;

COMMIT;
