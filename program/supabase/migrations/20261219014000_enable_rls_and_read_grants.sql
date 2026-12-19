BEGIN;

-- Allow the table owner to use auth.uid() in RLS policies.
GRANT USAGE ON SCHEMA auth TO fintrack_core_owner;

SET LOCAL ROLE fintrack_core_owner;

-- Remove all direct table privileges from client/runtime roles.
REVOKE ALL PRIVILEGES ON TABLE
    public.categories,
    public.profiles,
    public.transaction_groups,
    public.transaction_items
FROM PUBLIC, anon, authenticated, service_role, fintrack_api_owner;

-- Enable Row Level Security.
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_items ENABLE ROW LEVEL SECURITY;

-- Categories: all authenticated users may read categories.
CREATE POLICY categories_select_authenticated
ON public.categories
FOR SELECT
TO authenticated
USING (TRUE);

-- Profiles: users may read only their own profile.
CREATE POLICY profiles_select_own
ON public.profiles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Transaction groups: only own active groups.
CREATE POLICY transaction_groups_select_own_active
ON public.transaction_groups
FOR SELECT
TO authenticated
USING (
    user_id = auth.uid()
    AND deleted_at IS NULL
);

-- Transaction items: only own active items whose parent group is active.
CREATE POLICY transaction_items_select_own_active
ON public.transaction_items
FOR SELECT
TO authenticated
USING (
    user_id = auth.uid()
    AND deleted_at IS NULL
    AND EXISTS (
        SELECT 1
        FROM public.transaction_groups AS tg
        WHERE tg.id = transaction_items.group_id
          AND tg.user_id = auth.uid()
          AND tg.deleted_at IS NULL
    )
);

-- Authenticated users receive read-only table access.
GRANT SELECT ON TABLE
    public.categories,
    public.profiles,
    public.transaction_groups,
    public.transaction_items
TO authenticated;

RESET ROLE;

COMMIT;