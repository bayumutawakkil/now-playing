-- ============================================================================
-- Migration: 001_franchise.sql
-- Deskripsi : Skema katalog Franchise Tracker (franchises & franchise_entries),
--             kebijakan RLS (SELECT khusus role authenticated; tulis via service_role),
--             serta memastikan kolom pencocokan koleksi pada public.media_items.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Pastikan kolom pencocokan pada public.media_items tersedia
--    (media_items.type sudah ada pada schema.sql dengan nilai 'movie' & 'tv',
--     sedangkan external_id belum didefinisikan pada schema.sql awal)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'media_items'
          AND column_name = 'type'
    ) THEN
        ALTER TABLE public.media_items
            ADD COLUMN type TEXT NOT NULL DEFAULT 'movie'
            CHECK (type IN ('game', 'anime', 'movie', 'tv', 'book', 'comic', 'lifestyle'));
    END IF;
END $$;

ALTER TABLE public.media_items
    ADD COLUMN IF NOT EXISTS external_id TEXT;

CREATE INDEX IF NOT EXISTS idx_media_items_user_type_external_id
    ON public.media_items (user_id, type, external_id);

-- 2. Tabel master franchise
CREATE TABLE IF NOT EXISTS public.franchises (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    tmdb_company_id INTEGER
);

-- 3. Tabel katalog entri franchise (hanya movie & tv dari TMDB)
CREATE TABLE IF NOT EXISTS public.franchise_entries (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    franchise_id UUID NOT NULL REFERENCES public.franchises(id) ON DELETE CASCADE,
    tmdb_id INTEGER NOT NULL,
    media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'tv')),
    title TEXT NOT NULL,
    group_name TEXT,
    sort_order INTEGER,
    release_date DATE,
    poster_path TEXT,
    synced_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, now()),
    CONSTRAINT franchise_entries_franchise_media_tmdb_key UNIQUE (franchise_id, media_type, tmdb_id)
);

CREATE INDEX IF NOT EXISTS idx_franchise_entries_franchise_sort
    ON public.franchise_entries (franchise_id, sort_order, release_date);

-- 4. Row Level Security (RLS)
--    Hanya mengizinkan SELECT bagi user terautentikasi.
--    Tidak ada policy INSERT/UPDATE/DELETE untuk user biasa; sinkronisasi katalog
--    dilakukan dari server menggunakan SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE public.franchises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.franchise_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Pengguna terautentikasi dapat melihat daftar franchise" ON public.franchises;
CREATE POLICY "Pengguna terautentikasi dapat melihat daftar franchise"
    ON public.franchises
    FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Pengguna terautentikasi dapat melihat katalog franchise_entries" ON public.franchise_entries;
CREATE POLICY "Pengguna terautentikasi dapat melihat katalog franchise_entries"
    ON public.franchise_entries
    FOR SELECT
    TO authenticated
    USING (true);
