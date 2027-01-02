
BEGIN;

SET LOCAL ROLE fintrack_core_owner;

SELECT plan(3);

-- Kategori pertama berhasil dimasukkan.
SELECT lives_ok(
    $$
        INSERT INTO public.categories (name, type)
        VALUES ('DB08 Test Category', 'income')
    $$,
    'Kategori pertama berhasil dibuat'
);

-- Kombinasi nama dan tipe yang sama harus ditolak.
SELECT throws_ok(
    $$
        INSERT INTO public.categories (name, type)
        VALUES ('DB08 Test Category', 'income')
    $$,
    '23505',
    NULL,
    'Kategori dengan nama dan tipe yang sama harus ditolak'
);

-- Nama yang sama dengan tipe berbeda tetap diperbolehkan.
SELECT lives_ok(
    $$
        INSERT INTO public.categories (name, type)
        VALUES ('DB08 Test Category', 'expense')
    $$,
    'Nama kategori yang sama dengan tipe berbeda diperbolehkan'
);

SELECT * FROM finish(true);

ROLLBACK;
