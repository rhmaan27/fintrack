BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE OR REPLACE FUNCTION private.core_update_profile_settings(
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
    v_key TEXT;

    v_display_name_input TEXT;
    v_display_name_supplied BOOLEAN := FALSE;

    v_opening_balance_text TEXT;
    v_opening_balance_numeric NUMERIC;
    v_opening_balance_input BIGINT;
    v_opening_balance_supplied BOOLEAN := FALSE;

    v_tracking_date_text TEXT;
    v_tracking_start_date_input DATE;
    v_tracking_start_date_supplied BOOLEAN := FALSE;

    v_year INTEGER;
    v_month INTEGER;
    v_day INTEGER;
    v_today DATE;

    v_confirm_opening_balance BOOLEAN := FALSE;

    v_current_display_name TEXT;
    v_current_opening_balance BIGINT;
    v_current_tracking_start_date DATE;
    v_onboarded_at TIMESTAMPTZ;

    v_effective_display_name TEXT;
    v_effective_opening_balance BIGINT;
    v_effective_tracking_start_date DATE;

    v_oldest_active_transaction DATE;

    v_total_income NUMERIC := 0;
    v_total_expenses NUMERIC := 0;
    v_current_balance NUMERIC := 0;
    v_current_balance_bigint BIGINT;

    v_updated_at TIMESTAMPTZ;
    v_final_onboarded_at TIMESTAMPTZ;

    v_canonical_payload JSONB;
    v_is_replay BOOLEAN;
    v_previous_snapshot JSONB;
    v_snapshot JSONB;

    v_required_keys CONSTANT TEXT[] := ARRAY[]::TEXT[];

    v_allowed_keys CONSTANT TEXT[] := ARRAY[
        'display_name',
        'opening_balance',
        'tracking_start_date',
        'confirm_opening_balance'
    ];

    v_forbidden_keys CONSTANT TEXT[] := ARRAY[
        'user_id', 'userId',
        'p_user_id',
        'request_id', 'requestId',
        'p_request_id',
        'displayName',
        'openingBalance',
        'trackingStartDate',
        'confirmOpeningBalance',
        'onboarded_at', 'onboardedAt',
        'created_at', 'createdAt',
        'updated_at', 'updatedAt',
        'group_seq', 'groupSeq',
        'item_seq', 'itemSeq',
        'current_balance', 'currentBalance'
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

    ----------------------------------------------------------------
    -- 3. Validate and normalize display name
    --
    -- Missing or JSON null means unchanged.
    ----------------------------------------------------------------

    IF p_payload ? 'display_name'
       AND pg_catalog.jsonb_typeof(p_payload->'display_name')
            IS DISTINCT FROM 'null' THEN

        IF pg_catalog.jsonb_typeof(p_payload->'display_name')
                IS DISTINCT FROM 'string' THEN
            RAISE EXCEPTION 'text_invalid'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"display_name"}';
        END IF;

        BEGIN
            v_display_name_input :=
                private.normalize_transaction_text(
                    p_payload->>'display_name'
                );

        EXCEPTION
            WHEN SQLSTATE '22023' THEN
                IF SQLERRM = 'transaction_text_control_character' THEN
                    RAISE EXCEPTION 'text_control_character'
                        USING ERRCODE = '22023',
                        DETAIL = '{"field":"display_name"}';
                END IF;

                RAISE;
        END;

        IF pg_catalog.char_length(v_display_name_input) = 0 THEN
            RAISE EXCEPTION 'text_empty'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"display_name"}';
        END IF;

        IF pg_catalog.char_length(v_display_name_input) > 50 THEN
            RAISE EXCEPTION 'text_too_long'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"display_name"}';
        END IF;

        v_display_name_supplied := TRUE;
    END IF;

    ----------------------------------------------------------------
    -- 4. Validate opening balance
    --
    -- Valid range: 0 to MAX_SAFE_INTEGER.
    ----------------------------------------------------------------

    IF p_payload ? 'opening_balance' THEN

        IF pg_catalog.jsonb_typeof(p_payload->'opening_balance')
                IS DISTINCT FROM 'number' THEN
            RAISE EXCEPTION 'amount_invalid'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"opening_balance"}';
        END IF;

        v_opening_balance_text :=
            p_payload->>'opening_balance';

        IF v_opening_balance_text IS NULL
           OR v_opening_balance_text !~ '^(0|[1-9][0-9]*)$' THEN
            RAISE EXCEPTION 'amount_invalid'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"opening_balance"}';
        END IF;

        IF pg_catalog.char_length(v_opening_balance_text) > 16 THEN
            RAISE EXCEPTION 'amount_out_of_range'
                USING ERRCODE = '22003',
                DETAIL = '{"field":"opening_balance"}';
        END IF;

        v_opening_balance_numeric :=
            v_opening_balance_text::NUMERIC;

        IF v_opening_balance_numeric > 9007199254740991::NUMERIC THEN
            RAISE EXCEPTION 'amount_out_of_range'
                USING ERRCODE = '22003',
                DETAIL = '{"field":"opening_balance"}';
        END IF;

        v_opening_balance_input :=
            v_opening_balance_numeric::BIGINT;

        v_opening_balance_supplied := TRUE;
    END IF;

    ----------------------------------------------------------------
    -- 5. Validate tracking start date
    --
    -- Required format: YYYY-MM-DD.
    ----------------------------------------------------------------

    IF p_payload ? 'tracking_start_date' THEN

        IF pg_catalog.jsonb_typeof(p_payload->'tracking_start_date')
                IS DISTINCT FROM 'string' THEN
            RAISE EXCEPTION 'date_invalid'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"tracking_start_date"}';
        END IF;

        v_tracking_date_text :=
            p_payload->>'tracking_start_date';

        IF v_tracking_date_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
            RAISE EXCEPTION 'date_invalid'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"tracking_start_date"}';
        END IF;

        v_year :=
            pg_catalog.substring(v_tracking_date_text, 1, 4)::INTEGER;

        v_month :=
            pg_catalog.substring(v_tracking_date_text, 6, 2)::INTEGER;

        v_day :=
            pg_catalog.substring(v_tracking_date_text, 9, 2)::INTEGER;

        BEGIN
            v_tracking_start_date_input := pg_catalog.make_date(
                v_year,
                v_month,
                v_day
            );

        EXCEPTION
            WHEN SQLSTATE '22008' THEN
                RAISE EXCEPTION 'date_invalid'
                    USING ERRCODE = '22023',
                    DETAIL = '{"field":"tracking_start_date"}';
        END;

        v_tracking_start_date_supplied := TRUE;
    END IF;

    ----------------------------------------------------------------
    -- 6. Validate explicit opening balance confirmation
    ----------------------------------------------------------------

    IF p_payload ? 'confirm_opening_balance' THEN

        IF pg_catalog.jsonb_typeof(p_payload->'confirm_opening_balance')
                IS DISTINCT FROM 'boolean' THEN
            RAISE EXCEPTION 'confirmation_invalid'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"confirm_opening_balance"}';
        END IF;

        v_confirm_opening_balance :=
            (p_payload->>'confirm_opening_balance')::BOOLEAN;
    END IF;

    ----------------------------------------------------------------
    -- 7. Require at least one actual setting to update
    ----------------------------------------------------------------

    IF NOT v_display_name_supplied
       AND NOT v_opening_balance_supplied
       AND NOT v_tracking_start_date_supplied THEN
        RAISE EXCEPTION 'payload_empty'
            USING ERRCODE = '22023';
    END IF;

    ----------------------------------------------------------------
    -- 8. Build canonical payload for idempotency
    --
    -- Presence flags distinguish an omitted field from an explicit
    -- business value. Confirmation defaults to FALSE.
    ----------------------------------------------------------------

    v_canonical_payload := pg_catalog.jsonb_build_object(
        'display_name_supplied', v_display_name_supplied,
        'display_name', v_display_name_input,
        'opening_balance_supplied', v_opening_balance_supplied,
        'opening_balance', v_opening_balance_input,
        'tracking_start_date_supplied', v_tracking_start_date_supplied,
        'tracking_start_date', v_tracking_start_date_input,
        'confirm_opening_balance', v_confirm_opening_balance
    );

    ----------------------------------------------------------------
    -- 9. Lock profile and read current values
    ----------------------------------------------------------------

    SELECT
        pr.display_name,
        pr.opening_balance,
        pr.tracking_start_date,
        pr.onboarded_at
    INTO
        v_current_display_name,
        v_current_opening_balance,
        v_current_tracking_start_date,
        v_onboarded_at
    FROM public.profiles AS pr
    WHERE pr.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'profile_not_found'
            USING ERRCODE = 'P0002';
    END IF;

    ----------------------------------------------------------------
    -- 10. Begin idempotency request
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
        'update_profile_settings',
        v_canonical_payload
    ) AS r;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'idempotency_request_unavailable'
            USING ERRCODE = '55000';
    END IF;

    ----------------------------------------------------------------
    -- 11. Replay returns the historical snapshot
    ----------------------------------------------------------------

    IF v_is_replay THEN
        RETURN pg_catalog.jsonb_build_object(
            'ok', TRUE,
            'operation', 'update_profile_settings',
            'replayed', TRUE,
            'data', v_previous_snapshot
        );
    END IF;

    ----------------------------------------------------------------
    -- 12. Complete onboarding requires opening balance and date
    ----------------------------------------------------------------

    IF v_onboarded_at IS NULL
       AND (
           NOT v_opening_balance_supplied
           OR NOT v_tracking_start_date_supplied
       ) THEN
        RAISE EXCEPTION 'onboarding_fields_required'
            USING ERRCODE = '22023';
    END IF;

    ----------------------------------------------------------------
    -- 13. Resolve effective profile values
    ----------------------------------------------------------------

    v_effective_display_name :=
        CASE
            WHEN v_display_name_supplied
            THEN v_display_name_input
            ELSE v_current_display_name
        END;

    v_effective_opening_balance :=
        CASE
            WHEN v_opening_balance_supplied
            THEN v_opening_balance_input
            ELSE v_current_opening_balance
        END;

    v_effective_tracking_start_date :=
        CASE
            WHEN v_tracking_start_date_supplied
            THEN v_tracking_start_date_input
            ELSE v_current_tracking_start_date
        END;

    ----------------------------------------------------------------
    -- 14. Determine today's date using Asia/Jakarta
    ----------------------------------------------------------------

    v_today := pg_catalog.timezone(
        'Asia/Jakarta',
        pg_catalog.statement_timestamp()
    )::DATE;

    IF v_effective_tracking_start_date > v_today THEN
        RAISE EXCEPTION 'date_in_future'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"tracking_start_date"}';
    END IF;

    ----------------------------------------------------------------
    -- 15. Moving the tracking date backward requires:
    --     - a newly supplied opening balance
    --     - explicit confirmation
    ----------------------------------------------------------------

    IF v_effective_tracking_start_date < v_current_tracking_start_date THEN

        IF NOT v_opening_balance_supplied
           OR NOT v_confirm_opening_balance THEN
            RAISE EXCEPTION 'opening_balance_confirmation_required'
                USING ERRCODE = '22023';
        END IF;
    END IF;

    ----------------------------------------------------------------
    -- 16. The start date cannot pass the oldest active transaction
    --
    -- Deleted groups are excluded from this validation.
    ----------------------------------------------------------------

    SELECT pg_catalog.min(tg.transaction_date)
    INTO v_oldest_active_transaction
    FROM public.transaction_groups AS tg
    WHERE tg.user_id = p_user_id
      AND tg.deleted_at IS NULL;

    IF v_oldest_active_transaction IS NOT NULL
       AND v_effective_tracking_start_date > v_oldest_active_transaction THEN
        RAISE EXCEPTION 'tracking_start_date_after_oldest_transaction'
            USING ERRCODE = '22023',
            DETAIL = pg_catalog.jsonb_build_object(
                'field', 'tracking_start_date',
                'oldest_active_transaction',
                v_oldest_active_transaction
            )::TEXT;
    END IF;

    ----------------------------------------------------------------
    -- 17. Calculate active income and expense aggregates
    --
    -- All arithmetic uses NUMERIC before safe-range validation.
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
      AND tg.deleted_at IS NULL;

    ----------------------------------------------------------------
    -- 18. Validate safe aggregate limits
    ----------------------------------------------------------------

    IF v_total_income > 9007199254740991::NUMERIC
       OR v_total_expenses > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003';
    END IF;

    ----------------------------------------------------------------
    -- 19. Calculate actual balance using the proposed opening balance
    ----------------------------------------------------------------

    v_current_balance :=
        v_effective_opening_balance::NUMERIC
        + v_total_income
        - v_total_expenses;

    IF pg_catalog.abs(v_current_balance)
            > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003';
    END IF;

    v_current_balance_bigint := v_current_balance::BIGINT;

    ----------------------------------------------------------------
    -- 20. Atomically update profile settings
    --
    -- The timestamp trigger updates updated_at automatically.
    -- Onboarding is completed only after all validations succeed.
    ----------------------------------------------------------------

    UPDATE public.profiles AS pr
    SET
        display_name = v_effective_display_name,
        opening_balance = v_effective_opening_balance,
        tracking_start_date = v_effective_tracking_start_date,
        onboarded_at = COALESCE(
            pr.onboarded_at,
            pg_catalog.statement_timestamp()
        )
    WHERE pr.user_id = p_user_id
    RETURNING
        pr.display_name,
        pr.updated_at,
        pr.onboarded_at
    INTO
        v_effective_display_name,
        v_updated_at,
        v_final_onboarded_at;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'profile_not_found'
            USING ERRCODE = 'P0002';
    END IF;

    ----------------------------------------------------------------
    -- 21. Build operation snapshot
    ----------------------------------------------------------------

    v_snapshot := pg_catalog.jsonb_build_object(
        'display_name', v_effective_display_name,
        'opening_balance', v_effective_opening_balance,
        'tracking_start_date', v_effective_tracking_start_date,
        'onboarded_at', v_final_onboarded_at,
        'current_balance', v_current_balance_bigint,
        'updated_at', v_updated_at
    );

    ----------------------------------------------------------------
    -- 22. Complete idempotency record in the same transaction
    ----------------------------------------------------------------

    PERFORM private.complete_idempotency_request(
        p_user_id,
        p_request_id,
        v_snapshot
    );

    ----------------------------------------------------------------
    -- 23. Return success envelope
    ----------------------------------------------------------------

    RETURN pg_catalog.jsonb_build_object(
        'ok', TRUE,
        'operation', 'update_profile_settings',
        'replayed', FALSE,
        'data', v_snapshot
    );
END;
$function$;

REVOKE ALL ON FUNCTION
    private.core_update_profile_settings(UUID, UUID, JSONB)
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    private.core_update_profile_settings(UUID, UUID, JSONB)
    TO fintrack_api_owner;

COMMIT;
