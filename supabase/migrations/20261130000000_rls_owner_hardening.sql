-- ==============================================================================
-- ARTISAN MARKETPLACE: PHASE 4 RLS OWNER HARDENING MIGRATION
-- File: supabase/migrations/20261130000000_rls_owner_hardening.sql
-- ==============================================================================
-- Adds owner_id referencing auth.users(id), replaces permissive RLS policies,
-- and restricts INSERT / UPDATE / DELETE to authenticated owners (auth.uid()).
-- ==============================================================================

-- 1. Add owner_id columns safely
ALTER TABLE public.artisans
    ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_artisans_owner_id ON public.artisans (owner_id);
CREATE INDEX IF NOT EXISTS idx_products_owner_id ON public.products (owner_id);

-- 2. Drop overly permissive policies from initial schema
DROP POLICY IF EXISTS "Artisans can create or update profiles" ON public.artisans;
DROP POLICY IF EXISTS "Artisans can update own profile" ON public.artisans;
DROP POLICY IF EXISTS "Public can view artisan profiles" ON public.artisans;

DROP POLICY IF EXISTS "Public can view listed products" ON public.products;
DROP POLICY IF EXISTS "Artisans can insert products" ON public.products;
DROP POLICY IF EXISTS "Artisans can update own products" ON public.products;

-- 3. Strict owner-scoped policies on artisans
CREATE POLICY "Public can view artisan profiles"
    ON public.artisans
    FOR SELECT
    USING (true);

CREATE POLICY "Authenticated owner can insert artisan profile"
    ON public.artisans
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Authenticated owner can update artisan profile"
    ON public.artisans
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = owner_id)
    WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Authenticated owner can delete artisan profile"
    ON public.artisans
    FOR DELETE
    TO authenticated
    USING (auth.uid() = owner_id);

-- 4. Strict owner-scoped & published-only policies on products
CREATE POLICY "Public can view published products or owner drafts"
    ON public.products
    FOR SELECT
    USING (
        is_published = true
        OR status IN ('listed', 'sold', 'processing', 'in_bank_account')
        OR auth.uid() = owner_id
    );

CREATE POLICY "Authenticated owner can insert products"
    ON public.products
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Authenticated owner can update own products"
    ON public.products
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = owner_id)
    WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Authenticated owner can delete own products"
    ON public.products
    FOR DELETE
    TO authenticated
    USING (auth.uid() = owner_id);
