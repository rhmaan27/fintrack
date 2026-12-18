BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE FUNCTION private.canonicalize_transaction_group_payload(
    p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_result JSONB := p_payload;

    v_text TEXT;
    v_numeric NUMERIC;

    v_item JSONB;
    v_items JSONB := '[]'::JSONB;
    v_item_record RECORD;
BEGIN
    ----------------------------------------------------------------
    -- 1. Preserve invalid top-level payload for the main validator
    ----------------------------------------------------------------

    IF p_payload IS NULL
       OR pg_catalog.jsonb_typeof(p_payload) <> 'object'
    THEN
        RETURN p_payload;
    END IF;

    ----------------------------------------------------------------
    -- 2. Canonicalize group UUID
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(v_result -> 'id') = 'string'
       AND (v_result ->> 'id') ~*
           '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN
        v_result := pg_catalog.jsonb_set(
            v_result,
            '{id}',
            pg_catalog.to_jsonb(
                ((v_result ->> 'id')::UUID)::TEXT
            ),
            TRUE
        );
    END IF;

    ----------------------------------------------------------------
    -- 3. Canonicalize group amount
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(v_result -> 'total_amount') = 'number'
    THEN
        BEGIN
            v_numeric := (v_result ->> 'total_amount')::NUMERIC;

            IF v_numeric = pg_catalog.trunc(v_numeric)
               AND v_numeric BETWEEN 1 AND 9007199254740991
            THEN
                v_result := pg_catalog.jsonb_set(
                    v_result,
                    '{total_amount}',
                    pg_catalog.to_jsonb(v_numeric::BIGINT),
                    TRUE
                );
            END IF;

        EXCEPTION
            WHEN invalid_text_representation
              OR numeric_value_out_of_range
            THEN
                NULL;
        END;
    END IF;

    ----------------------------------------------------------------
    -- 4. Normalize group title
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(v_result -> 'title') = 'string'
    THEN
        BEGIN
            v_text := private.normalize_transaction_text(
                v_result ->> 'title'
            );

        EXCEPTION
            WHEN SQLSTATE '22023' THEN
                IF SQLERRM = 'transaction_text_control_character' THEN
                    v_text := v_result ->> 'title';
                ELSE
                    RAISE;
                END IF;
        END;

        v_result := pg_catalog.jsonb_set(
            v_result,
            '{title}',
            pg_catalog.to_jsonb(v_text),
            TRUE
        );
    END IF;

    ----------------------------------------------------------------
    -- 5. Normalize group notes
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(v_result -> 'notes') = 'string'
    THEN
        BEGIN
            v_text := private.normalize_transaction_text(
                v_result ->> 'notes'
            );

        EXCEPTION
            WHEN SQLSTATE '22023' THEN
                IF SQLERRM = 'transaction_text_control_character' THEN
                    v_text := v_result ->> 'notes';
                ELSE
                    RAISE;
                END IF;
        END;

        -- Empty or whitespace-only notes become JSON null.
        IF pg_catalog.char_length(v_text) = 0 THEN
            v_result := pg_catalog.jsonb_set(
                v_result,
                '{notes}',
                'null'::JSONB,
                TRUE
            );
        ELSE
            v_result := pg_catalog.jsonb_set(
                v_result,
                '{notes}',
                pg_catalog.to_jsonb(v_text),
                TRUE
            );
        END IF;
    END IF;

    ----------------------------------------------------------------
    -- 6. Canonicalize items while preserving their order
    ----------------------------------------------------------------

    IF pg_catalog.jsonb_typeof(v_result -> 'items') = 'array'
    THEN
        FOR v_item_record IN
            SELECT item.value
            FROM pg_catalog.jsonb_array_elements(
                v_result -> 'items'
            ) AS item(value)
        LOOP
            v_item := v_item_record.value;

            IF pg_catalog.jsonb_typeof(v_item) = 'object'
            THEN
                ----------------------------------------------------
                -- 6.1 Canonicalize item UUID
                ----------------------------------------------------

                IF pg_catalog.jsonb_typeof(v_item -> 'id') = 'string'
                   AND (v_item ->> 'id') ~*
                       '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                THEN
                    v_item := pg_catalog.jsonb_set(
                        v_item,
                        '{id}',
                        pg_catalog.to_jsonb(
                            ((v_item ->> 'id')::UUID)::TEXT
                        ),
                        TRUE
                    );
                END IF;

                ----------------------------------------------------
                -- 6.2 Canonicalize item amount
                ----------------------------------------------------

                IF pg_catalog.jsonb_typeof(v_item -> 'amount') = 'number'
                THEN
                    BEGIN
                        v_numeric := (v_item ->> 'amount')::NUMERIC;

                        IF v_numeric = pg_catalog.trunc(v_numeric)
                           AND v_numeric BETWEEN 1 AND 9007199254740991
                        THEN
                            v_item := pg_catalog.jsonb_set(
                                v_item,
                                '{amount}',
                                pg_catalog.to_jsonb(v_numeric::BIGINT),
                                TRUE
                            );
                        END IF;

                    EXCEPTION
                        WHEN invalid_text_representation
                          OR numeric_value_out_of_range
                        THEN
                            NULL;
                    END;
                END IF;

                ----------------------------------------------------
                -- 6.3 Normalize item description
                ----------------------------------------------------

                IF pg_catalog.jsonb_typeof(
                    v_item -> 'description'
                ) = 'string'
                THEN
                    BEGIN
                        v_text := private.normalize_transaction_text(
                            v_item ->> 'description'
                        );

                    EXCEPTION
                        WHEN SQLSTATE '22023' THEN
                            IF SQLERRM = 'transaction_text_control_character' THEN
                                v_text := v_item ->> 'description';
                            ELSE
                                RAISE;
                            END IF;
                    END;

                    v_item := pg_catalog.jsonb_set(
                        v_item,
                        '{description}',
                        pg_catalog.to_jsonb(v_text),
                        TRUE
                    );
                END IF;
            END IF;

            -- Preserve all items, including invalid entries.
            -- The main validator will handle invalid structures.
            v_items := v_items
                || pg_catalog.jsonb_build_array(v_item);
        END LOOP;

        v_result := pg_catalog.jsonb_set(
            v_result,
            '{items}',
            v_items,
            TRUE
        );
    END IF;

    RETURN v_result;
END;
$function$;

-- Only the trusted core owner may execute this function.
REVOKE ALL ON FUNCTION
    private.canonicalize_transaction_group_payload(JSONB)
    FROM PUBLIC, anon, authenticated, service_role, fintrack_api_owner;

COMMIT;
