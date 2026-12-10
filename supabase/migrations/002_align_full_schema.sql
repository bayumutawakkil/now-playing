-- ============================================================================
-- Migration: 002_align_full_schema.sql
-- Deskripsi : Menyelaraskan seluruh tabel, kolom, constraint, indeks, dan RLS
--             pada database Supabase agar 100% sesuai dengan seluruh fitur
--             aplikasi NowPlaying (Active Tracker, History/Dropped, Analytics,
--             Session Timer, dan Franchise Tracker).
--             Bersifat idempoten (aman dijalankan berulang kali tanpa merusak data).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Tabel public.profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    full_name TEXT,
    avatar_url TEXT,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, now())
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Pengguna dapat melihat profil mereka sendiri" ON public.profiles;
CREATE POLICY "Pengguna dapat melihat profil mereka sendiri"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Pengguna dapat memperbarui profil mereka sendiri" ON public.profiles;
CREATE POLICY "Pengguna dapat memperbarui profil mereka sendiri"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, avatar_url)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        NEW.raw_user_meta_data->>'avatar_url'
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. Tabel public.media_items & Penyelarasan Kolom / Constraint Status
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.media_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('game', 'anime', 'movie', 'tv', 'book', 'comic', 'lifestyle')),
    status TEXT NOT NULL CHECK (status IN ('playing', 'backlog', 'completed', 'dropped')),
    progress TEXT,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    cover_url TEXT,
    external_id TEXT,
    units_completed NUMERIC DEFAULT 0,
    time_invested NUMERIC DEFAULT 0,
    genre TEXT,
    review_text TEXT,
    start_date TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, now()),
    end_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, now()) NOT NULL
);

ALTER TABLE public.media_items
    ADD COLUMN IF NOT EXISTS external_id TEXT,
    ADD COLUMN IF NOT EXISTS units_completed NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS time_invested NUMERIC DEFAULT 0,
    ADD COLUMN IF NOT EXISTS genre TEXT,
    ADD COLUMN IF NOT EXISTS review_text TEXT,
    ADD COLUMN IF NOT EXISTS start_date TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, now()),
    ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ;

-- Perbarui constraint status agar mendukung status 'dropped' dari ArchiveModal
DO $$
DECLARE
    constraint_rec RECORD;
BEGIN
    FOR constraint_rec IN
        SELECT con.conname
        FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
        WHERE nsp.nspname = 'public'
          AND rel.relname = 'media_items'
          AND con.contype = 'c'
          AND pg_get_constraintdef(con.oid) ILIKE '%status%'
    LOOP
        EXECUTE format('ALTER TABLE public.media_items DROP CONSTRAINT IF EXISTS %I', constraint_rec.conname);
    END LOOP;

    ALTER TABLE public.media_items
        ADD CONSTRAINT media_items_status_check
        CHECK (status IN ('playing', 'backlog', 'completed', 'dropped'));
END $$;

CREATE INDEX IF NOT EXISTS idx_media_items_user_type_external_id
    ON public.media_items (user_id, type, external_id);

ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Pengguna dapat melihat data media mereka sendiri" ON public.media_items;
CREATE POLICY "Pengguna dapat melihat data media mereka sendiri"
    ON public.media_items FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Pengguna dapat membuat data media mereka sendiri" ON public.media_items;
CREATE POLICY "Pengguna dapat membuat data media mereka sendiri"
    ON public.media_items FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Pengguna dapat memperbarui data media mereka sendiri" ON public.media_items;
CREATE POLICY "Pengguna dapat memperbarui data media mereka sendiri"
    ON public.media_items FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Pengguna dapat menghapus data media mereka sendiri" ON public.media_items;
CREATE POLICY "Pengguna dapat menghapus data media mereka sendiri"
    ON public.media_items FOR DELETE
    USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. Tabel public.session_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.session_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    media_id UUID REFERENCES public.media_items(id) ON DELETE CASCADE NOT NULL,
    units_added NUMERIC DEFAULT 0,
    time_added_seconds INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_session_logs_user_created_at
    ON public.session_logs (user_id, created_at DESC);

ALTER TABLE public.session_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Pengguna dapat melihat log sesi mereka sendiri" ON public.session_logs;
CREATE POLICY "Pengguna dapat melihat log sesi mereka sendiri"
    ON public.session_logs FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Pengguna dapat mencatat log sesi mereka sendiri" ON public.session_logs;
CREATE POLICY "Pengguna dapat mencatat log sesi mereka sendiri"
    ON public.session_logs FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. Tabel public.franchises & public.franchise_entries
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.franchises (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    tmdb_company_id INTEGER
);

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
