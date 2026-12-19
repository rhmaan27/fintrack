BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.validate_transaction_group_payload(
    p_user_id UUID,
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_group_id UUID;
    v_item_id UUID;
    v_item_ids UUID[] := ARRAY[]::UUID[];

    v_type TEXT;
    v_total_numeric NUMERIC;
    v_total_amount BIGINT;
    v_item_numeric NUMERIC;
    v_item_amount BIGINT;
    v_remaining BIGINT;
    v_excess_amount NUMERIC := 0;

    v_date_text TEXT;
    v_transaction_date DATE;
    v_today DATE;
    v_tracking_start_date DATE;
    v_year INTEGER;
    v_month INTEGER;
    v_day INTEGER;

    v_title TEXT;
    v_notes TEXT;
    v_description TEXT;
    v_category TEXT;

    v_normalized_items JSONB := '[]'::JSONB;
    v_normalized_item JSONB;
    v_item JSONB;
    v_item_record RECORD;

    v_key TEXT;
    v_item_index BIGINT;
    v_detail TEXT;

    v_required_group_keys CONSTANT TEXT[] := ARRAY[
        'id',
        'type',
        'total_amount',
        'transaction_date',
        'title',
        'notes',
        'items'
    ];

    v_allowed_group_keys CONSTANT TEXT[] := ARRAY[
        'id',
        'type',
        'total_amount',
        'transaction_date',
        'title',
        'notes',
        'items'
    ];

    v_required_item_keys CONSTANT TEXT[] := ARRAY[
        'id',
        'description',
        'amount',
        'category'
    ];

    v_allowed_item_keys CONSTANT TEXT[] := ARRAY[
        'id',
        'description',
        'amount',
        'category'
    ];

    v_forbidden_keys CONSTANT TEXT[] := ARRAY[
        'user_id',
        'userId',
        'display_no',
        'displayNo',
        'display_id',
        'displayId',
        'group_id',
        'groupId',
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
    -- 1. Validate trusted user context
    ----------------------------------------------------------------

    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'user_context_required'
            USING ERRCODE = '22023';
    END IF;

    ----------------------------------------------------------------
    -- 2. Validate top-level JSON payload
    ----------------------------------------------------------------

    IF p_payload IS NULL
       OR pg_catalog.jsonb_typeof(p_payload) <> 'object'
    THEN
        RAISE EXCEPTION 'payload_invalid'
            USING ERRCODE = '22023';
    END IF;

    -- Reject forbidden and unknown top-level fields.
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

        IF NOT (v_key = ANY(v_allowed_group_keys)) THEN
            RAISE EXCEPTION 'unknown_field'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field', v_key
                )::TEXT;
        END IF;
    END LOOP;

    -- Require all group fields.
    FOREACH v_key IN ARRAY v_required_group_keys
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
    -- 3. Validate group UUID
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'id') <> 'string'
       OR (p_payload ->> 'id') !~*
          '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN
        RAISE EXCEPTION 'id_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"id"}';
    END IF;

    v_group_id := (p_payload ->> 'id')::UUID;

    ----------------------------------------------------------------
    -- 4. Validate transaction type
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'type') <> 'string' THEN
        RAISE EXCEPTION 'type_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"type"}';
    END IF;

    v_type := p_payload ->> 'type';

    IF v_type NOT IN ('income', 'expense') THEN
        RAISE EXCEPTION 'type_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"type"}';
    END IF;

    ----------------------------------------------------------------
    -- 5. Validate main transaction amount
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'total_amount') <> 'number' THEN
        RAISE EXCEPTION 'amount_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"total_amount"}';
    END IF;

    BEGIN
        v_total_numeric := (p_payload ->> 'total_amount')::NUMERIC;
    EXCEPTION
        WHEN invalid_text_representation OR numeric_value_out_of_range THEN
            RAISE EXCEPTION 'amount_invalid'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"total_amount"}';
    END;

    IF v_total_numeric < 1
       OR v_total_numeric <> pg_catalog.trunc(v_total_numeric)
    THEN
        RAISE EXCEPTION 'amount_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"total_amount"}';
    END IF;

    IF v_total_numeric > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003',
            DETAIL = '{"field":"total_amount"}';
    END IF;

    v_total_amount := v_total_numeric::BIGINT;
    v_remaining := v_total_amount;

    ----------------------------------------------------------------
    -- 6. Validate transaction date
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'transaction_date') <> 'string' THEN
        RAISE EXCEPTION 'date_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"transaction_date"}';
    END IF;

    v_date_text := p_payload ->> 'transaction_date';

    IF v_date_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
        RAISE EXCEPTION 'date_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"transaction_date"}';
    END IF;

    v_year := pg_catalog.substring(v_date_text, 1, 4)::INTEGER;
    v_month := pg_catalog.substring(v_date_text, 6, 2)::INTEGER;
    v_day := pg_catalog.substring(v_date_text, 9, 2)::INTEGER;

    BEGIN
        v_transaction_date := pg_catalog.make_date(
            v_year,
            v_month,
            v_day
        );
    EXCEPTION
        WHEN SQLSTATE '22008' THEN
            RAISE EXCEPTION 'date_invalid'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"transaction_date"}';
    END;

    -- Determine today's date using Asia/Jakarta.
    v_today := pg_catalog.timezone(
        'Asia/Jakarta',
        pg_catalog.statement_timestamp()
    )::DATE;

    -- Read the user's tracking start date.
    SELECT p.tracking_start_date
    INTO v_tracking_start_date
    FROM public.profiles AS p
    WHERE p.user_id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'profile_not_found'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_transaction_date > v_today THEN
        RAISE EXCEPTION 'date_in_future'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"transaction_date"}';
    END IF;

    IF v_transaction_date < v_tracking_start_date THEN
        RAISE EXCEPTION 'date_before_tracking_start'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"transaction_date"}';
    END IF;

    ----------------------------------------------------------------
    -- 7. Validate and normalize title
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'title') <> 'string' THEN
        RAISE EXCEPTION 'text_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"title"}';
    END IF;

    BEGIN
        v_title := private.normalize_transaction_text(
            p_payload ->> 'title'
        );
    EXCEPTION
        WHEN SQLSTATE '22023' THEN
            IF SQLERRM = 'transaction_text_control_character' THEN
                RAISE EXCEPTION 'text_control_character'
                    USING ERRCODE = '22023',
                    DETAIL = '{"field":"title"}';
            END IF;
            RAISE;
    END;

    IF pg_catalog.char_length(v_title) = 0 THEN
        RAISE EXCEPTION 'text_empty'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"title"}';
    END IF;

    IF pg_catalog.char_length(v_title) > 100 THEN
        RAISE EXCEPTION 'text_too_long'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"title"}';
    END IF;

    ----------------------------------------------------------------
    -- 8. Validate and normalize notes
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'notes') = 'null' THEN
        v_notes := NULL;

    ELSIF pg_catalog.jsonb_typeof(p_payload -> 'notes') = 'string' THEN

        BEGIN
            v_notes := private.normalize_transaction_text(
                p_payload ->> 'notes'
            );
        EXCEPTION
            WHEN SQLSTATE '22023' THEN
                IF SQLERRM = 'transaction_text_control_character' THEN
                    RAISE EXCEPTION 'text_control_character'
                        USING ERRCODE = '22023',
                        DETAIL = '{"field":"notes"}';
                END IF;
                RAISE;
        END;

        -- Empty or whitespace-only notes become NULL.
        IF pg_catalog.char_length(v_notes) = 0 THEN
            v_notes := NULL;
        ELSIF pg_catalog.char_length(v_notes) > 500 THEN
            RAISE EXCEPTION 'text_too_long'
                USING ERRCODE = '22023',
                DETAIL = '{"field":"notes"}';
        END IF;

    ELSE
        RAISE EXCEPTION 'text_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"notes"}';
    END IF;

    ----------------------------------------------------------------
    -- 9. Validate items array
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(p_payload -> 'items') <> 'array' THEN
        RAISE EXCEPTION 'items_invalid'
            USING ERRCODE = '22023',
            DETAIL = '{"field":"items"}';
    END IF;

    FOR v_item_record IN
        SELECT
            item.value,
            item.ordinality
        FROM pg_catalog.jsonb_array_elements(
            p_payload -> 'items'
        ) WITH ORDINALITY AS item(value, ordinality)
    LOOP
        v_item := v_item_record.value;
        v_item_index := v_item_record.ordinality - 1;

        IF pg_catalog.jsonb_typeof(v_item) <> 'object' THEN
            RAISE EXCEPTION 'item_invalid'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format('items[%s]', v_item_index)
                )::TEXT;
        END IF;

        -- Reject forbidden and unknown item fields.
        FOR v_key IN
            SELECT pg_catalog.jsonb_object_keys(v_item)
        LOOP
            v_detail := pg_catalog.format(
                'items[%s].%s',
                v_item_index,
                v_key
            );

            IF v_key = ANY(v_forbidden_keys) THEN
                RAISE EXCEPTION 'forbidden_field'
                    USING ERRCODE = '22023',
                    DETAIL = pg_catalog.jsonb_build_object(
                        'field', v_detail
                    )::TEXT;
            END IF;

            IF NOT (v_key = ANY(v_allowed_item_keys)) THEN
                RAISE EXCEPTION 'unknown_field'
                    USING ERRCODE = '22023',
                    DETAIL = pg_catalog.jsonb_build_object(
                        'field', v_detail
                    )::TEXT;
            END IF;
        END LOOP;

        -- Require all item fields.
        FOREACH v_key IN ARRAY v_required_item_keys
        LOOP
            IF NOT (v_item ? v_key) THEN
                RAISE EXCEPTION 'payload_field_missing'
                    USING ERRCODE = '22023',
                    DETAIL = pg_catalog.jsonb_build_object(
                        'field',
                        pg_catalog.format(
                            'items[%s].%s',
                            v_item_index,
                            v_key
                        )
                    )::TEXT;
            END IF;
        END LOOP;

        ------------------------------------------------------------
        -- 9.1 Validate item UUID and uniqueness
        ------------------------------------------------------------

        IF pg_catalog.jsonb_typeof(v_item -> 'id') <> 'string'
           OR (v_item ->> 'id') !~*
              '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN
            RAISE EXCEPTION 'id_invalid'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format('items[%s].id', v_item_index)
                )::TEXT;
        END IF;

        v_item_id := (v_item ->> 'id')::UUID;

        IF v_item_id = ANY(v_item_ids) THEN
            RAISE EXCEPTION 'duplicate_item_id'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format('items[%s].id', v_item_index)
                )::TEXT;
        END IF;

        v_item_ids := pg_catalog.array_append(
            v_item_ids,
            v_item_id
        );

        ------------------------------------------------------------
        -- 9.2 Validate item description
        ------------------------------------------------------------

        IF pg_catalog.jsonb_typeof(v_item -> 'description') <> 'string' THEN
            RAISE EXCEPTION 'text_invalid'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format(
                        'items[%s].description',
                        v_item_index
                    )
                )::TEXT;
        END IF;

        BEGIN
            v_description := private.normalize_transaction_text(
                v_item ->> 'description'
            );
        EXCEPTION
            WHEN SQLSTATE '22023' THEN
                IF SQLERRM = 'transaction_text_control_character' THEN
                    RAISE EXCEPTION 'text_control_character'
                        USING ERRCODE = '22023',
                        DETAIL = pg_catalog.jsonb_build_object(
                            'field',
                            pg_catalog.format(
                                'items[%s].description',
                                v_item_index
                            )
                        )::TEXT;
                END IF;
                RAISE;
        END;

        IF pg_catalog.char_length(v_description) = 0 THEN
            RAISE EXCEPTION 'text_empty'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format(
                        'items[%s].description',
                        v_item_index
                    )
                )::TEXT;
        END IF;

        IF pg_catalog.char_length(v_description) > 100 THEN
            RAISE EXCEPTION 'text_too_long'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format(
                        'items[%s].description',
                        v_item_index
                    )
                )::TEXT;
        END IF;

        ------------------------------------------------------------
        -- 9.3 Validate item amount
        ------------------------------------------------------------

        IF pg_catalog.jsonb_typeof(v_item -> 'amount') <> 'number' THEN
            RAISE EXCEPTION 'amount_invalid'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format(
                        'items[%s].amount',
                        v_item_index
                    )
                )::TEXT;
        END IF;

        BEGIN
            v_item_numeric := (v_item ->> 'amount')::NUMERIC;
        EXCEPTION
            WHEN invalid_text_representation OR numeric_value_out_of_range THEN
                RAISE EXCEPTION 'amount_invalid'
                    USING ERRCODE = '22023',
                    DETAIL = pg_catalog.jsonb_build_object(
                        'field',
                        pg_catalog.format(
                            'items[%s].amount',
                            v_item_index
                        )
                    )::TEXT;
        END;

        IF v_item_numeric < 1
           OR v_item_numeric <> pg_catalog.trunc(v_item_numeric)
        THEN
            RAISE EXCEPTION 'amount_invalid'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format(
                        'items[%s].amount',
                        v_item_index
                    )
                )::TEXT;
        END IF;

        IF v_item_numeric > 9007199254740991::NUMERIC THEN
            RAISE EXCEPTION 'amount_out_of_range'
                USING ERRCODE = '22003',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format(
                        'items[%s].amount',
                        v_item_index
                    )
                )::TEXT;
        END IF;

        v_item_amount := v_item_numeric::BIGINT;

        ------------------------------------------------------------
        -- 9.4 Validate category against the group type
        ------------------------------------------------------------

        IF pg_catalog.jsonb_typeof(v_item -> 'category') <> 'string' THEN
            RAISE EXCEPTION 'category_invalid'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format(
                        'items[%s].category',
                        v_item_index
                    )
                )::TEXT;
        END IF;

        v_category := v_item ->> 'category';

        IF NOT EXISTS (
            SELECT 1
            FROM public.categories AS c
            WHERE c.name = v_category
              AND c.type = v_type
        ) THEN
            RAISE EXCEPTION 'category_invalid'
                USING ERRCODE = '22023',
                DETAIL = pg_catalog.jsonb_build_object(
                    'field',
                    pg_catalog.format(
                        'items[%s].category',
                        v_item_index
                    )
                )::TEXT;
        END IF;

        ------------------------------------------------------------
        -- 9.5 Check remaining amount without BIGINT sum overflow
        ------------------------------------------------------------

        IF v_item_amount > v_remaining THEN
            v_excess_amount := v_excess_amount
                + (v_item_amount - v_remaining);

            v_remaining := 0;
        ELSE
            v_remaining := v_remaining - v_item_amount;
        END IF;

        ------------------------------------------------------------
        -- 9.6 Build normalized item
        ------------------------------------------------------------

        v_normalized_item := pg_catalog.jsonb_build_object(
            'id', v_item_id,
            'description', v_description,
            'amount', v_item_amount,
            'category', v_category
        );

        v_normalized_items := v_normalized_items
            || pg_catalog.jsonb_build_array(v_normalized_item);

    END LOOP;

    ----------------------------------------------------------------
    -- 10. Reject item total exceeding the main transaction amount
    ----------------------------------------------------------------

    IF v_excess_amount > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003',
            DETAIL = '{"field":"items"}';
    END IF;

    IF v_excess_amount > 0 THEN
        RAISE EXCEPTION 'items_exceed_total'
            USING ERRCODE = '22023',
            DETAIL = pg_catalog.jsonb_build_object(
                'field', 'items',
                'excess_amount', v_excess_amount
            )::TEXT;
    END IF;

    ----------------------------------------------------------------
    -- 11. Return normalized payload
    ----------------------------------------------------------------

    RETURN pg_catalog.jsonb_build_object(
        'id', v_group_id,
        'type', v_type,
        'total_amount', v_total_amount,
        'transaction_date', v_date_text,
        'title', v_title,
        'notes', v_notes,
        'items', v_normalized_items
    );

END;
$function$;

-- Restrict execution to the trusted core owner.
REVOKE ALL ON FUNCTION
    private.validate_transaction_group_payload(UUID, JSONB)
    FROM PUBLIC, anon, authenticated, service_role, fintrack_api_owner;

COMMIT;