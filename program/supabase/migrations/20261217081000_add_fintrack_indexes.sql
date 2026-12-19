BEGIN;

-- Active transaction groups by user and transaction date.
CREATE INDEX idx_transaction_groups_active_user_date
    ON public.transaction_groups (user_id, transaction_date DESC)
    WHERE deleted_at IS NULL;

-- Active transaction items by parent group.
CREATE INDEX idx_transaction_items_active_group
    ON public.transaction_items (group_id)
    WHERE deleted_at IS NULL;

COMMIT;
