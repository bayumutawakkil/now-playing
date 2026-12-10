-- ============================================================================
-- Migration: 002_align_full_schema.sql
-- Deskripsi : Menyelaraskan seluruh tabel, kolom, constraint, indeks, dan RLS
--             pada database Supabase agar 100% sesuai dengan seluruh fitur
--             aplikasi NowPlaying (Active Tracker, History/Dropped, Analytics,
--             Session Timer, dan Franchise Tracker).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Harden handle_new_user trigger function (explicit empty search_path)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- 2. Align public.media_items columns, types, status check constraint ('dropped'), and index
ALTER TABLE public.media_items
    ADD COLUMN IF NOT EXISTS external_id TEXT,
    ADD COLUMN IF NOT EXISTS units_completed REAL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS time_invested REAL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS genre TEXT,
    ADD COLUMN IF NOT EXISTS review_text TEXT,
    ADD COLUMN IF NOT EXISTS start_date TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, now()),
    ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ;

ALTER TABLE public.media_items
    ALTER COLUMN units_completed TYPE REAL USING COALESCE(units_completed, 0)::REAL,
    ALTER COLUMN units_completed SET DEFAULT 0;

ALTER TABLE public.media_items
    DROP CONSTRAINT IF EXISTS media_items_status_check;

ALTER TABLE public.media_items
    ADD CONSTRAINT media_items_status_check
    CHECK (status IN ('playing', 'backlog', 'completed', 'dropped'));

CREATE INDEX IF NOT EXISTS idx_media_items_user_type_external_id
    ON public.media_items (user_id, type, external_id);

-- 3. Align public.session_logs FK & query indexes
CREATE INDEX IF NOT EXISTS idx_session_logs_user_created_at
    ON public.session_logs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_session_logs_media_id
    ON public.session_logs (media_id);

-- 4. Create public.franchises & public.franchise_entries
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

-- 5. Enable RLS & grant read-only Data API access on franchise catalog tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.franchises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.franchise_entries ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.franchises, public.franchise_entries FROM anon, authenticated;
GRANT SELECT ON public.franchises, public.franchise_entries TO authenticated;

-- 6. Replace RLS policies cleanly (optimizing auth.uid() via InitPlan)
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN ('profiles', 'media_items', 'session_logs', 'franchises', 'franchise_entries')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

CREATE POLICY "Pengguna dapat melihat profil mereka sendiri"
    ON public.profiles FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = id);

CREATE POLICY "Pengguna dapat memperbarui profil mereka sendiri"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING ((select auth.uid()) = id)
    WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "Pengguna dapat melihat data media mereka sendiri"
    ON public.media_items FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = user_id);

CREATE POLICY "Pengguna dapat membuat data media mereka sendiri"
    ON public.media_items FOR INSERT
    TO authenticated
    WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Pengguna dapat memperbarui data media mereka sendiri"
    ON public.media_items FOR UPDATE
    TO authenticated
    USING ((select auth.uid()) = user_id)
    WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Pengguna dapat menghapus data media mereka sendiri"
    ON public.media_items FOR DELETE
    TO authenticated
    USING ((select auth.uid()) = user_id);

CREATE POLICY "Pengguna dapat melihat log sesi mereka sendiri"
    ON public.session_logs FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = user_id);

CREATE POLICY "Pengguna dapat mencatat log sesi mereka sendiri"
    ON public.session_logs FOR INSERT
    TO authenticated
    WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Pengguna dapat menghapus log sesi mereka sendiri"
    ON public.session_logs FOR DELETE
    TO authenticated
    USING ((select auth.uid()) = user_id);

CREATE POLICY "Pengguna terautentikasi dapat melihat daftar franchise"
    ON public.franchises FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Pengguna terautentikasi dapat melihat katalog franchise_entries"
    ON public.franchise_entries FOR SELECT
    TO authenticated
    USING (true);

NOTIFY pgrst, 'reload schema';
