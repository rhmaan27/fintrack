BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE OR REPLACE FUNCTION private.core_delete_group(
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
    v_group_id UUID;
    v_id_text TEXT;

    v_onboarded_at TIMESTAMPTZ;
    v_opening_balance BIGINT;

    v_total_income NUMERIC := 0;
    v_total_expenses NUMERIC := 0;
    v_current_balance NUMERIC := 0;

    v_group_deleted_at TIMESTAMPTZ;
    v_display_no INTEGER;
    v_group_type TEXT;
    v_total_amount BIGINT;
    v_transaction_date DATE;
    v_title TEXT;
    v_notes TEXT;

    v_deleted_at TIMESTAMPTZ;
    v_updated_at TIMESTAMPTZ;
    v_deleted_items_count BIGINT := 0;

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
        'user_id', 'userId',
        'group_id', 'groupId',
        'display_no', 'displayNo',
        'display_id', 'displayId',
        'request_id', 'requestId',
        'created_at', 'createdAt',
        'updated_at', 'updatedAt',
        'deleted_at', 'deletedAt',
        'total_amount', 'totalAmount',
        'transaction_date', 'transactionDate',
        'type',
        'title',
        'notes',
        'items',
        'deleted_items_count', 'deletedItemsCount'
    ];

BEGIN
    ----------------------------------------------------------------
    -- 1. Validate trusted user context
    ----------------------------------------------------------------

    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'user_id_invalid'
            USING ERRCODE = '22023';
    END IF;

    ----------------------------------------------------------------
    -- 2. Validate payload structure
    ----------------------------------------------------------------

    IF p_payload IS NULL
       OR pg_catalog.jsonb_typeof(p_payload)
            IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'payload_invalid'
            USING ERRCODE = '22023';
    END IF;

    FOR v_key IN
        SELECT pg_catalog.jsonb_object_keys(p_payload)
    LOOP
        IF v_key = ANY(v_forbidden_keys) THEN
            RAISE EXCEPTION 'payload_field_forbidden'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field', v_key
                )::TEXT;
        ELSIF NOT (v_key = ANY(v_allowed_keys)) THEN
            RAISE EXCEPTION 'payload_key_unknown'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field', v_key
                )::TEXT;
        END IF;
    END LOOP;

    FOREACH v_key IN ARRAY v_required_keys
    LOOP
        IF NOT (p_payload ? v_key) THEN
            RAISE EXCEPTION 'payload_key_missing'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field', v_key
                )::TEXT;
        END IF;
    END LOOP;

    ----------------------------------------------------------------
    -- 3. Validate group UUID
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload->'id')
            IS DISTINCT FROM 'string' THEN
        RAISE EXCEPTION 'group_id_invalid'
            USING ERRCODE = '22023';
    END IF;

    v_id_text := p_payload->>'id';

    IF v_id_text IS NULL
       OR v_id_text !~*
          '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        RAISE EXCEPTION 'group_id_invalid'
            USING ERRCODE = '22023';
    END IF;

    v_group_id := v_id_text::UUID;

    ----------------------------------------------------------------
    -- 4. Build canonical payload for idempotency
    ----------------------------------------------------------------

    v_canonical_payload := pg_catalog.jsonb_build_object(
        'id', v_group_id
    );

    ----------------------------------------------------------------
    -- 5. Lock profile and read account state
    ----------------------------------------------------------------

    SELECT
        pr.onboarded_at,
        pr.opening_balance
    INTO
        v_onboarded_at,
        v_opening_balance
    FROM public.profiles AS pr
    WHERE pr.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'profile_not_found'
            USING ERRCODE = 'P0002';
    END IF;

    ----------------------------------------------------------------
    -- 6. Begin idempotency request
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
        'delete_group',
        v_canonical_payload
    ) AS r;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'idempotency_request_unavailable'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 7. Return historical snapshot for an identical replay
    ----------------------------------------------------------------

    IF v_is_replay THEN
        RETURN pg_catalog.jsonb_build_object(
            'ok', TRUE,
            'operation', 'delete_group',
            'replayed', TRUE,
            'data', v_previous_snapshot
        );
    END IF;

    ----------------------------------------------------------------
    -- 8. Require completed onboarding for a new operation
    ----------------------------------------------------------------

    IF v_onboarded_at IS NULL THEN
        RAISE EXCEPTION 'onboarding_required'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 9. Lock target group after profile
    ----------------------------------------------------------------

    SELECT
        tg.deleted_at,
        tg.display_no,
        tg.type,
        tg.total_amount,
        tg.transaction_date,
        tg.title,
        tg.notes
    INTO
        v_group_deleted_at,
        v_display_no,
        v_group_type,
        v_total_amount,
        v_transaction_date,
        v_title,
        v_notes
    FROM public.transaction_groups AS tg
    WHERE tg.id = v_group_id
      AND tg.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'not_found'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_group_deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'already_deleted'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 10. Calculate active financial aggregates after deletion
    --
    -- The target group is excluded because it will no longer be
    -- active after this operation.
    ----------------------------------------------------------------

    SELECT
        COALESCE(
            pg_catalog.sum(
                CASE
                    WHEN tg.type = 'income'
                    THEN tg.total_amount::NUMERIC
                    ELSE 0::NUMERIC
                END
            ),
            0::NUMERIC
        ),
        COALESCE(
            pg_catalog.sum(
                CASE
                    WHEN tg.type = 'expense'
                    THEN tg.total_amount::NUMERIC
                    ELSE 0::NUMERIC
                END
            ),
            0::NUMERIC
        )
    INTO
        v_total_income,
        v_total_expenses
    FROM public.transaction_groups AS tg
    WHERE tg.user_id = p_user_id
      AND tg.deleted_at IS NULL
      AND tg.id <> v_group_id;

    ----------------------------------------------------------------
    -- 11. Validate aggregate limits using NUMERIC
    ----------------------------------------------------------------

    IF v_total_income > 9007199254740991::NUMERIC
       OR v_total_expenses > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003';
    END IF;

    v_current_balance :=
        v_opening_balance::NUMERIC
        + v_total_income
        - v_total_expenses;

    IF pg_catalog.abs(v_current_balance)
            > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003';
    END IF;

    ----------------------------------------------------------------
    -- 12. Lock all active items after profile and parent group
    --
    -- Ordered locking keeps item lock acquisition deterministic.
    ----------------------------------------------------------------

    PERFORM ti.id
    FROM public.transaction_items AS ti
    WHERE ti.group_id = v_group_id
      AND ti.user_id = p_user_id
      AND ti.deleted_at IS NULL
    ORDER BY ti.id
    FOR UPDATE;

    ----------------------------------------------------------------
    -- 13. Use one timestamp for all soft-delete updates
    ----------------------------------------------------------------

    v_deleted_at := pg_catalog.now();

    ----------------------------------------------------------------
    -- 14. Soft-delete active items first
    --
    -- This order is required by the group trigger, which rejects
    -- deleting a group while active items still exist.
    ----------------------------------------------------------------

    UPDATE public.transaction_items AS ti
    SET deleted_at = v_deleted_at
    WHERE ti.group_id = v_group_id
      AND ti.user_id = p_user_id
      AND ti.deleted_at IS NULL;

    GET DIAGNOSTICS
        v_deleted_items_count = ROW_COUNT;

    ----------------------------------------------------------------
    -- 15. Soft-delete the group after all active items
    ----------------------------------------------------------------

    UPDATE public.transaction_groups AS tg
    SET deleted_at = v_deleted_at
    WHERE tg.id = v_group_id
      AND tg.user_id = p_user_id
      AND tg.deleted_at IS NULL
    RETURNING
        tg.deleted_at,
        tg.updated_at
    INTO
        v_deleted_at,
        v_updated_at;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'already_deleted'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 16. Build operation snapshot
    ----------------------------------------------------------------

    v_snapshot := pg_catalog.jsonb_build_object(
        'id', v_group_id,
        'display_no', v_display_no,
        'type', v_group_type,
        'total_amount', v_total_amount,
        'transaction_date', v_transaction_date,
        'title', v_title,
        'notes', v_notes,
        'deleted_items_count', v_deleted_items_count,
        'deleted_at', v_deleted_at,
        'updated_at', v_updated_at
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
        'operation', 'delete_group',
        'replayed', FALSE,
        'data', v_snapshot
    );
END;
$function$;

REVOKE ALL ON FUNCTION
    private.core_delete_group(UUID, UUID, JSONB)
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    private.core_delete_group(UUID, UUID, JSONB)
    TO fintrack_api_owner;

COMMIT;
