BEGIN;

-- Temporarily allow the core owner to receive ownership.
GRANT CREATE ON SCHEMA public
    TO fintrack_core_owner;

-- Transfer ownership of core tables.
ALTER TABLE public.profiles
    OWNER TO fintrack_core_owner;

ALTER TABLE public.categories
    OWNER TO fintrack_core_owner;

ALTER TABLE public.transaction_groups
    OWNER TO fintrack_core_owner;

ALTER TABLE public.transaction_items
    OWNER TO fintrack_core_owner;

-- Transfer ownership of core trigger functions.
ALTER FUNCTION public.handle_updated_at()
    OWNER TO fintrack_core_owner;

ALTER FUNCTION public.prevent_display_no_update()
    OWNER TO fintrack_core_owner;

ALTER FUNCTION public.validate_transaction_item_category()
    OWNER TO fintrack_core_owner;

ALTER FUNCTION public.prevent_active_item_in_deleted_group()
    OWNER TO fintrack_core_owner;

ALTER FUNCTION public.prevent_soft_delete_reversal()
    OWNER TO fintrack_core_owner;

ALTER FUNCTION public.prevent_group_soft_delete_with_active_items()
    OWNER TO fintrack_core_owner;

ALTER FUNCTION public.prevent_transaction_group_type_update()
    OWNER TO fintrack_core_owner;

ALTER FUNCTION public.prevent_profile_counter_decrease()
    OWNER TO fintrack_core_owner;

-- Remove temporary CREATE privilege.
REVOKE CREATE ON SCHEMA public
    FROM fintrack_core_owner;

COMMIT;