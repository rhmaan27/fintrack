BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.core_save_transaction_group(
    p_user_id UUID,
    p_request_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_current_group_seq INTEGER;
    v_current_item_seq INTEGER;

    v_group_display_no INTEGER;
    v_last_item_display_no INTEGER;
    v_first_item_display_no BIGINT;
    v_item_display_no INTEGER;
    v_item_count BIGINT;

    v_group_id UUID;
    v_item_id UUID;

    v_canonical_payload JSONB;
    v_validated_payload JSONB;

    v_is_replay BOOLEAN;
    v_previous_snapshot JSONB;

    v_snapshot JSONB;
    v_items_snapshot JSONB := '[]'::JSONB;

    v_item_record RECORD;
    v_constraint_name TEXT;
BEGIN
    ----------------------------------------------------------------
    -- 1. Validate trusted user context
    ----------------------------------------------------------------

    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'user_context_required'
            USING ERRCODE = '22023';
    END IF;

    IF p_payload IS NULL
       OR pg_catalog.jsonb_typeof(p_payload) <> 'object'
    THEN
        RAISE EXCEPTION 'payload_invalid'
            USING ERRCODE = '22023';
    END IF;

    ----------------------------------------------------------------
    -- 2. Lock the user's profile
    --
    -- This serializes transaction mutations for the same user.
    ----------------------------------------------------------------

    SELECT
        p.group_seq,
        p.item_seq
    INTO
        v_current_group_seq,
        v_current_item_seq
    FROM public.profiles AS p
    WHERE p.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'profile_not_found'
            USING ERRCODE = 'P0002';
    END IF;

    ----------------------------------------------------------------
    -- 3. Canonicalize payload before idempotency
    ----------------------------------------------------------------

    v_canonical_payload :=
        private.canonicalize_transaction_group_payload(
            p_payload
        );

    ----------------------------------------------------------------
    -- 4. Begin idempotency request
    --
    -- The normalized payload is hashed.
    -- Replay must happen before current business validation.
    ----------------------------------------------------------------

    SELECT
        request_result.is_replay,
        request_result.response_payload
    INTO
        v_is_replay,
        v_previous_snapshot
    FROM private.begin_idempotency_request(
        p_user_id,
        p_request_id,
        'save_transaction_group',
        v_canonical_payload
    ) AS request_result;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'idempotency_request_unavailable'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 5. Return the historical snapshot on replay
    ----------------------------------------------------------------

    IF v_is_replay THEN
        RETURN pg_catalog.jsonb_build_object(
            'ok', TRUE,
            'operation', 'save_transaction_group',
            'replayed', TRUE,
            'data', v_previous_snapshot
        );
    END IF;

    ----------------------------------------------------------------
    -- 6. Validate current business rules for new requests only
    ----------------------------------------------------------------

    v_validated_payload :=
        private.validate_transaction_group_payload(
            p_user_id,
            v_canonical_payload
        );

    v_group_id := (v_validated_payload ->> 'id')::UUID;

    v_item_count := pg_catalog.jsonb_array_length(
        v_validated_payload -> 'items'
    );

    ----------------------------------------------------------------
    -- 7. Reject UUID collisions without revealing ownership
    ----------------------------------------------------------------

    IF EXISTS (
        SELECT 1
        FROM public.transaction_groups AS tg
        WHERE tg.id = v_group_id
    )
    OR EXISTS (
        SELECT 1
        FROM public.transaction_items AS ti
        WHERE ti.id IN (
            SELECT (item.value ->> 'id')::UUID
            FROM pg_catalog.jsonb_array_elements(
                v_validated_payload -> 'items'
            ) AS item(value)
        )
    )
    THEN
        RAISE EXCEPTION 'id_conflict'
            USING ERRCODE = '23505';
    END IF;

    ----------------------------------------------------------------
    -- 8. Check display counter exhaustion before incrementing
    ----------------------------------------------------------------

    IF v_current_group_seq >= 2147483647
       OR (
           v_current_item_seq::BIGINT + v_item_count
       ) > 2147483647
    THEN
        RAISE EXCEPTION 'display_no_exhausted'
            USING ERRCODE = '22003';
    END IF;

    ----------------------------------------------------------------
    -- 9. Allocate display numbers atomically
    ----------------------------------------------------------------

    UPDATE public.profiles AS p
    SET
        group_seq = p.group_seq + 1,
        item_seq = (
            p.item_seq::BIGINT + v_item_count
        )::INTEGER
    WHERE p.user_id = p_user_id
    RETURNING
        p.group_seq,
        p.item_seq
    INTO
        v_group_display_no,
        v_last_item_display_no;

    v_first_item_display_no :=
        v_last_item_display_no::BIGINT
        - v_item_count
        + 1;

    ----------------------------------------------------------------
    -- 10. Insert group and items atomically
    ----------------------------------------------------------------

    BEGIN
        INSERT INTO public.transaction_groups (
            id,
            user_id,
            display_no,
            type,
            total_amount,
            transaction_date,
            title,
            notes
        )
        VALUES (
            v_group_id,
            p_user_id,
            v_group_display_no,
            v_validated_payload ->> 'type',
            (v_validated_payload ->> 'total_amount')::BIGINT,
            (v_validated_payload ->> 'transaction_date')::DATE,
            v_validated_payload ->> 'title',
            v_validated_payload ->> 'notes'
        );

        ------------------------------------------------------------
        -- Insert items in the original payload order
        ------------------------------------------------------------

        FOR v_item_record IN
            SELECT
                item.value,
                item.ordinality
            FROM pg_catalog.jsonb_array_elements(
                v_validated_payload -> 'items'
            ) WITH ORDINALITY AS item(value, ordinality)
            ORDER BY item.ordinality
        LOOP
            v_item_id := (
                v_item_record.value ->> 'id'
            )::UUID;

            v_item_display_no := (
                v_first_item_display_no
                + v_item_record.ordinality
                - 1
            )::INTEGER;

            INSERT INTO public.transaction_items (
                id,
                group_id,
                user_id,
                display_no,
                description,
                amount,
                category
            )
            VALUES (
                v_item_id,
                v_group_id,
                p_user_id,
                v_item_display_no,
                v_item_record.value ->> 'description',
                (v_item_record.value ->> 'amount')::BIGINT,
                v_item_record.value ->> 'category'
            );

            v_items_snapshot :=
                v_items_snapshot
                || pg_catalog.jsonb_build_array(
                    pg_catalog.jsonb_build_object(
                        'id', v_item_id,
                        'display_no', v_item_display_no,
                        'description',
                            v_item_record.value ->> 'description',
                        'amount',
                            (v_item_record.value ->> 'amount')::BIGINT,
                        'category',
                            v_item_record.value ->> 'category'
                    )
                );
        END LOOP;

    EXCEPTION
        WHEN unique_violation THEN
            GET STACKED DIAGNOSTICS
                v_constraint_name = CONSTRAINT_NAME;

            IF v_constraint_name IN (
                'transaction_groups_pkey',
                'transaction_items_pkey'
            )
            THEN
                RAISE EXCEPTION 'id_conflict'
                    USING ERRCODE = '23505';
            END IF;

            RAISE;
    END;

    ----------------------------------------------------------------
    -- 11. Build the successful operation snapshot
    ----------------------------------------------------------------

    v_snapshot := pg_catalog.jsonb_build_object(
        'id', v_group_id,
        'display_no', v_group_display_no,
        'type', v_validated_payload ->> 'type',
        'total_amount',
            (v_validated_payload ->> 'total_amount')::BIGINT,
        'transaction_date',
            v_validated_payload ->> 'transaction_date',
        'title',
            v_validated_payload ->> 'title',
        'notes',
            v_validated_payload -> 'notes',
        'items',
            v_items_snapshot
    );

    ----------------------------------------------------------------
    -- 12. Complete idempotency request with the snapshot
    ----------------------------------------------------------------

    PERFORM private.complete_idempotency_request(
        p_user_id,
        p_request_id,
        v_snapshot
    );

    ----------------------------------------------------------------
    -- 13. Return the success envelope
    ----------------------------------------------------------------

    RETURN pg_catalog.jsonb_build_object(
        'ok', TRUE,
        'operation', 'save_transaction_group',
        'replayed', FALSE,
        'data', v_snapshot
    );
END;
$function$;

-- Restrict direct execution to the trusted API owner.
REVOKE ALL ON FUNCTION
    private.core_save_transaction_group(UUID, UUID, JSONB)
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    private.core_save_transaction_group(UUID, UUID, JSONB)
    TO fintrack_api_owner;

COMMIT;
