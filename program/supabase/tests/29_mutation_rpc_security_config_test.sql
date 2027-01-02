BEGIN;

SELECT plan(17);

SET LOCAL ROLE postgres;

-- DB-29: Mutation RPC Security Configuration Test

-- SECURITY DEFINER
SELECT ok(
    (
        SELECT p.prosecdef
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'save_transaction_group'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'save_transaction_group menggunakan SECURITY DEFINER'
);

SELECT ok(
    (
        SELECT p.prosecdef
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'add_item'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'add_item menggunakan SECURITY DEFINER'
);

SELECT ok(
    (
        SELECT p.prosecdef
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'update_item'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'update_item menggunakan SECURITY DEFINER'
);

SELECT ok(
    (
        SELECT p.prosecdef
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'delete_item'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'delete_item menggunakan SECURITY DEFINER'
);

SELECT ok(
    (
        SELECT p.prosecdef
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'update_group_total'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'update_group_total menggunakan SECURITY DEFINER'
);

SELECT ok(
    (
        SELECT p.prosecdef
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'delete_group'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'delete_group menggunakan SECURITY DEFINER'
);

SELECT ok(
    (
        SELECT p.prosecdef
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'update_profile_settings'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'update_profile_settings menggunakan SECURITY DEFINER'
);

-- search_path harus kosong.
SELECT ok(
    (
        SELECT COALESCE(
            p.proconfig @> ARRAY['search_path=""'],
            false
        )
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'save_transaction_group'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'save_transaction_group memiliki search_path kosong'
);

SELECT ok(
    (
        SELECT COALESCE(
            p.proconfig @> ARRAY['search_path=""'],
            false
        )
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'add_item'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'add_item memiliki search_path kosong'
);

SELECT ok(
    (
        SELECT COALESCE(
            p.proconfig @> ARRAY['search_path=""'],
            false
        )
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'update_item'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'update_item memiliki search_path kosong'
);

SELECT ok(
    (
        SELECT COALESCE(
            p.proconfig @> ARRAY['search_path=""'],
            false
        )
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'delete_item'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'delete_item memiliki search_path kosong'
);

SELECT ok(
    (
        SELECT COALESCE(
            p.proconfig @> ARRAY['search_path=""'],
            false
        )
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'update_group_total'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'update_group_total memiliki search_path kosong'
);

SELECT ok(
    (
        SELECT COALESCE(
            p.proconfig @> ARRAY['search_path=""'],
            false
        )
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'delete_group'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'delete_group memiliki search_path kosong'
);

SELECT ok(
    (
        SELECT COALESCE(
            p.proconfig @> ARRAY['search_path=""'],
            false
        )
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'update_profile_settings'
          AND pg_get_function_identity_arguments(p.oid) =
              'p_request_id uuid, p_payload jsonb'
    ),
    'update_profile_settings memiliki search_path kosong'
);

-- Setiap fungsi harus menetapkan search_path secara eksplisit.
SELECT ok(
    (
        SELECT COUNT(*) = 7
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname IN (
              'save_transaction_group',
              'add_item',
              'update_item',
              'delete_item',
              'update_group_total',
              'delete_group',
              'update_profile_settings'
          )
          AND p.proconfig IS NOT NULL
          AND p.proconfig @> ARRAY['search_path=""']
    ),
    'Ketujuh RPC menetapkan search_path kosong secara eksplisit'
);

SELECT ok(
    (
        SELECT COUNT(*) = 7
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname IN (
              'save_transaction_group',
              'add_item',
              'update_item',
              'delete_item',
              'update_group_total',
              'delete_group',
              'update_profile_settings'
          )
          AND p.prosecdef
    ),
    'Ketujuh RPC menggunakan SECURITY DEFINER'
);

SELECT ok(
    (
        SELECT COUNT(*) = 7
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname IN (
              'save_transaction_group',
              'add_item',
              'update_item',
              'delete_item',
              'update_group_total',
              'delete_group',
              'update_profile_settings'
          )
          AND p.prosecdef
          AND p.proconfig @> ARRAY['search_path=""']
    ),
    'Ketujuh RPC memenuhi kedua konfigurasi keamanan'
);

SELECT * FROM finish(true);

ROLLBACK;
