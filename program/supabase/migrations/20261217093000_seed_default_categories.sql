BEGIN;

INSERT INTO public.categories (name, type)
VALUES
    ('Makanan', 'expense'),
    ('Transportasi', 'expense'),
    ('Hiburan', 'expense'),
    ('Kebutuhan Pribadi', 'expense'),
    ('Pendidikan', 'expense'),
    ('Kesehatan', 'expense'),
    ('Tagihan', 'expense'),
    ('Belum Dikategorikan', 'expense'),
    ('Gaji', 'income'),
    ('Bonus', 'income'),
    ('Hadiah', 'income'),
    ('Bisnis', 'income'),
    ('Investasi', 'income'),
    ('Lainnya', 'income')
ON CONFLICT (name, type) DO NOTHING;

COMMIT;
