
BEGIN;

-- Gunakan hak akses pemilik tabel untuk pengujian constraint.
SET LOCAL ROLE fintrack_core_owner;

SELECT plan(3);

-- Type kategori yang tidak valid harus ditolak.
SELECT throws_ok(
    $$
        INSERT INTO public.categories (name, type)
        VALUES ('Test Invalid Category', 'invalid')
    $$,
    '23514',
    NULL,
    'Kategori dengan type invalid harus ditolak'
);

-- Kategori income harus diterima.
SELECT lives_ok(
    $$
        INSERT INTO public.categories (name, type)
        VALUES ('Test Income Category', 'income')
    $$,
    'Kategori dengan type income diterima'
);

-- Kategori expense harus diterima.
SELECT lives_ok(
    $$
        INSERT INTO public.categories (name, type)
        VALUES ('Test Expense Category', 'expense')
    $$,
    'Kategori dengan type expense diterima'
);

SELECT * FROM finish(true);

ROLLBACK;
