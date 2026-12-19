BEGIN;

SET LOCAL ROLE fintrack_core_owner;

CREATE OR REPLACE FUNCTION private.core_update_group_total(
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
    v_total_text TEXT;

    v_onboarded_at TIMESTAMPTZ;
    v_opening_balance BIGINT;

    v_total_income NUMERIC := 0;
    v_total_expenses NUMERIC := 0;
    v_current_balance NUMERIC := 0;

    v_group_deleted_at TIMESTAMPTZ;
    v_display_no INTEGER;
    v_group_type TEXT;
    v_transaction_date DATE;
    v_title TEXT;
    v_notes TEXT;

    v_new_total_numeric NUMERIC;
    v_new_total BIGINT;
    v_updated_total BIGINT;
    v_active_items_total NUMERIC := 0;
    v_unallocated_amount BIGINT;
    v_updated_at TIMESTAMPTZ;

    v_canonical_payload JSONB;
    v_is_replay BOOLEAN;
    v_previous_snapshot JSONB;
    v_snapshot JSONB;

    v_key TEXT;

    v_required_keys CONSTANT TEXT[] := ARRAY[
        'id',
        'total_amount'
    ];

    v_allowed_keys CONSTANT TEXT[] := ARRAY[
        'id',
        'total_amount'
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
        'totalAmount',
        'transaction_date', 'transactionDate',
        'type',
        'title',
        'notes',
        'items',
        'unallocated_amount', 'unallocatedAmount'
    ];

BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'user_id_invalid'
            USING ERRCODE = '22023';
    END IF;

    -- 1. Payload wajib berupa JSON object.
    IF p_payload IS NULL
       OR pg_catalog.jsonb_typeof(p_payload)
            IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'payload_invalid'
            USING ERRCODE = '22023';
    END IF;

    -- 2. Tolak field terlarang dan field yang tidak dikenal.
    FOR v_key IN
        SELECT pg_catalog.jsonb_object_keys(p_payload)
    LOOP
        IF v_key = ANY(v_forbidden_keys) THEN
            RAISE EXCEPTION 'payload_field_forbidden'
                USING ERRCODE = '22023';
        ELSIF NOT (v_key = ANY(v_allowed_keys)) THEN
            RAISE EXCEPTION 'payload_key_unknown'
                USING ERRCODE = '22023';
        END IF;
    END LOOP;

    -- 3. Pastikan semua field wajib tersedia.
    FOREACH v_key IN ARRAY v_required_keys
    LOOP
        IF NOT (p_payload ? v_key) THEN
            RAISE EXCEPTION 'payload_key_missing'
                USING ERRCODE = '22023';
        END IF;
    END LOOP;

    -- 4. Validasi UUID grup.
    IF pg_catalog.jsonb_typeof(p_payload->'id')
            IS DISTINCT FROM 'string' THEN
        RAISE EXCEPTION 'group_id_invalid'
            USING ERRCODE = '22023';
    END IF;

    v_id_text := p_payload->>'id';

    IF v_id_text IS NULL
       OR v_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
        RAISE EXCEPTION 'group_id_invalid'
            USING ERRCODE = '22023';
    END IF;

    v_group_id := v_id_text::UUID;

    -- 5. Validasi nominal utama.
    IF pg_catalog.jsonb_typeof(p_payload->'total_amount')
            IS DISTINCT FROM 'number' THEN
        RAISE EXCEPTION 'amount_invalid'
            USING ERRCODE = '22023';
    END IF;

    v_total_text := p_payload->>'total_amount';

    IF v_total_text IS NULL
       OR v_total_text !~ '^(0|[1-9][0-9]*)$' THEN
        RAISE EXCEPTION 'amount_invalid'
            USING ERRCODE = '22023';
    END IF;

    v_new_total_numeric := v_total_text::NUMERIC;

    IF v_new_total_numeric <= 0 THEN
        RAISE EXCEPTION 'amount_invalid'
            USING ERRCODE = '22023';
    END IF;

    IF v_new_total_numeric > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003';
    END IF;

    v_new_total := v_new_total_numeric::BIGINT;

    -- 6. Bentuk payload kanonis untuk idempotency.
    v_canonical_payload := pg_catalog.jsonb_build_object(
        'id', v_group_id,
        'total_amount', v_new_total
    );

    -- 7. Kunci profil lebih dahulu.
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

    -- 8. Mulai pemeriksaan idempotency.
    SELECT
        r.is_replay,
        r.response_payload
    INTO
        v_is_replay,
        v_previous_snapshot
    FROM private.begin_idempotency_request(
        p_user_id,
        p_request_id,
        'update_group_total',
        v_canonical_payload
    ) AS r;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'idempotency_request_unavailable'
            USING ERRCODE = '55000';
    END IF;

    -- 9. Replay mengembalikan snapshot historis.
    IF v_is_replay THEN
        RETURN pg_catalog.jsonb_build_object(
            'ok', TRUE,
            'operation', 'update_group_total',
            'replayed', TRUE,
            'data', v_previous_snapshot
        );
    END IF;

    -- 10. Periksa status onboarding untuk request baru.
    IF v_onboarded_at IS NULL THEN
        RAISE EXCEPTION 'onboarding_required'
            USING ERRCODE = '55000';
    END IF;

    -- 11. Kunci grup setelah profil.
    SELECT
        tg.deleted_at,
        tg.display_no,
        tg.type,
        tg.transaction_date,
        tg.title,
        tg.notes
    INTO
        v_group_deleted_at,
        v_display_no,
        v_group_type,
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
        RAISE EXCEPTION 'deleted'
            USING ERRCODE = '55000';
    END IF;

    -- 12. Hitung total item aktif menggunakan NUMERIC
    --     untuk menghindari overflow BIGINT saat agregasi.
    SELECT COALESCE(
        pg_catalog.sum(ti.amount::NUMERIC),
        0::NUMERIC
    )
    INTO v_active_items_total
    FROM public.transaction_items AS ti
    WHERE ti.group_id = v_group_id
      AND ti.user_id = p_user_id
      AND ti.deleted_at IS NULL;

    -- 13. Nominal grup tidak boleh lebih kecil
    --     daripada jumlah rincian aktif.
    IF v_active_items_total > v_new_total_numeric THEN
        RAISE EXCEPTION 'items_exceed_total'
            USING ERRCODE = '23514';
    END IF;

    -- 14. Hitung ulang total pemasukan dan pengeluaran
    --     setelah nominal grup baru diterapkan.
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

    -- Masukkan nominal grup yang sedang diperbarui.
    IF v_group_type = 'income' THEN
        v_total_income := v_total_income + v_new_total_numeric;
    ELSE
        v_total_expenses := v_total_expenses + v_new_total_numeric;
    END IF;

    -- Total pemasukan dan pengeluaran harus tetap safe integer.
    IF v_total_income > 9007199254740991::NUMERIC
       OR v_total_expenses > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003';
    END IF;

    -- Hitung saldo aktual dengan NUMERIC.
    v_current_balance :=
        v_opening_balance::NUMERIC
        + v_total_income
        - v_total_expenses;

    -- Nilai absolut saldo aktual juga harus tetap dalam batas aman.
    IF pg_catalog.abs(v_current_balance)
            > 9007199254740991::NUMERIC THEN
        RAISE EXCEPTION 'amount_out_of_range'
            USING ERRCODE = '22003';
    END IF;

    -- 15. Perbarui hanya nominal utama.
    UPDATE public.transaction_groups AS tg
    SET total_amount = v_new_total
    WHERE tg.id = v_group_id
      AND tg.user_id = p_user_id
      AND tg.deleted_at IS NULL
    RETURNING
        tg.total_amount,
        tg.updated_at
    INTO
        v_updated_total,
        v_updated_at;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'not_found'
            USING ERRCODE = 'P0002';
    END IF;

    -- 15. Hitung ulang Unallocated Amount.
    v_unallocated_amount :=
        (v_updated_total::NUMERIC - v_active_items_total)::BIGINT;

    -- 16. Bentuk snapshot hasil operasi.
    v_snapshot := pg_catalog.jsonb_build_object(
        'id', v_group_id,
        'display_no', v_display_no,
        'type', v_group_type,
        'total_amount', v_updated_total,
        'transaction_date', v_transaction_date,
        'title', v_title,
        'notes', v_notes,
        'unallocated_amount', v_unallocated_amount,
        'updated_at', v_updated_at
    );

    -- 17. Simpan hasil idempotency dalam transaksi yang sama.
    PERFORM private.complete_idempotency_request(
        p_user_id,
        p_request_id,
        v_snapshot
    );

    -- 18. Respons sukses.
    RETURN pg_catalog.jsonb_build_object(
        'ok', TRUE,
        'operation', 'update_group_total',
        'replayed', FALSE,
        'data', v_snapshot
    );
END;
$function$;

REVOKE ALL ON FUNCTION private.core_update_group_total(UUID, UUID, JSONB)
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION private.core_update_group_total(UUID, UUID, JSONB)
    TO fintrack_api_owner;

COMMIT;
