BEGIN;

-- 1. User profiles
CREATE TABLE public.profiles (
    user_id UUID PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,

    display_name TEXT
        CHECK (display_name IS NULL OR char_length(display_name) BETWEEN 1 AND 50),

    opening_balance BIGINT NOT NULL DEFAULT 0
        CHECK (opening_balance BETWEEN 0 AND 9007199254740991),

    tracking_start_date DATE NOT NULL,

    onboarded_at TIMESTAMPTZ,

    group_seq INTEGER NOT NULL DEFAULT 0
        CHECK (group_seq >= 0),

    item_seq INTEGER NOT NULL DEFAULT 0
        CHECK (item_seq >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Transaction categories
CREATE TABLE public.categories (
    name TEXT NOT NULL,
    type TEXT NOT NULL
        CHECK (type IN ('income', 'expense')),

    PRIMARY KEY (name, type)
);

-- 3. Transaction groups
CREATE TABLE public.transaction_groups (
    id UUID PRIMARY KEY,

    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    display_no INTEGER NOT NULL
        CHECK (display_no > 0),

    type TEXT NOT NULL
        CHECK (type IN ('income', 'expense')),

    total_amount BIGINT NOT NULL
        CHECK (total_amount BETWEEN 1 AND 9007199254740991),

    transaction_date DATE NOT NULL,

    title TEXT NOT NULL
        CHECK (char_length(title) BETWEEN 1 AND 100),

    notes TEXT
        CHECK (notes IS NULL OR char_length(notes) BETWEEN 1 AND 500),

    deleted_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT transaction_groups_user_display_no_unique
        UNIQUE (user_id, display_no),

    CONSTRAINT transaction_groups_id_user_unique
        UNIQUE (id, user_id)
);

-- 4. Transaction items
CREATE TABLE public.transaction_items (
    id UUID PRIMARY KEY,

    group_id UUID NOT NULL,
    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    display_no INTEGER NOT NULL
        CHECK (display_no > 0),

    description TEXT NOT NULL
        CHECK (char_length(description) BETWEEN 1 AND 100),

    amount BIGINT NOT NULL
        CHECK (amount BETWEEN 1 AND 9007199254740991),

    category TEXT NOT NULL,

    deleted_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT transaction_items_user_display_no_unique
        UNIQUE (user_id, display_no),

    CONSTRAINT transaction_items_group_user_fk
        FOREIGN KEY (group_id, user_id)
        REFERENCES public.transaction_groups(id, user_id)
        ON DELETE CASCADE
);

COMMIT;
