-- =============================================================================
-- Tables
-- =============================================================================

-- One row per auth user. Created automatically by the on_auth_user_created
-- trigger below, so clients never insert into this table themselves.
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name TEXT,
  avatar_url TEXT,
  ai_credits INT NOT NULL DEFAULT 12 CHECK (ai_credits >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories (id),
  title TEXT NOT NULL,
  description TEXT,
  price NUMERIC NOT NULL CHECK (price >= 0),
  unit_type TEXT NOT NULL DEFAULT 'piece' CHECK (unit_type IN ('piece', 'sqm')),
  style_tags TEXT[] NOT NULL DEFAULT '{}',
  dimensions_cm JSONB,
  model_3d_url TEXT,
  texture_albedo_url TEXT,
  texture_normal_url TEXT,
  texture_roughness_url TEXT,
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ai_bundles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  style TEXT NOT NULL,
  total_price NUMERIC NOT NULL CHECK (total_price >= 0),
  preview_image_url TEXT,
  product_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE room_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES profiles (id) ON DELETE CASCADE,
  room_name TEXT NOT NULL,
  area_sqm NUMERIC NOT NULL CHECK (area_sqm >= 0),
  wall_area_sqm NUMERIC NOT NULL CHECK (wall_area_sqm >= 0),
  scan_data JSONB,
  thumbnail_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- No ON DELETE CASCADE here on purpose: orders are financial records and must
-- not silently disappear when an account is deleted.
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES profiles (id),
  items JSONB NOT NULL DEFAULT '[]',
  total_amount NUMERIC NOT NULL CHECK (total_amount >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'shipped')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX products_category_id_idx ON products (category_id);
CREATE INDEX room_scans_user_id_idx ON room_scans (user_id);
CREATE INDEX orders_user_id_idx ON orders (user_id);

-- =============================================================================
-- Profile bootstrap: create a profile whenever a user signs up
-- =============================================================================

CREATE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'avatar_url'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- Privileges
--
-- Start from nothing and grant only what the mobile client needs. Everything
-- else (catalog management, marking orders paid, changing AI credits) must go
-- through the service role, i.e. Edge Functions or the dashboard.
-- =============================================================================

REVOKE ALL ON profiles, categories, products, ai_bundles, room_scans, orders
  FROM anon, authenticated;

-- Public catalog: readable by everyone, writable by nobody on the client.
GRANT SELECT ON categories, products, ai_bundles TO anon, authenticated;

-- Profiles: users may only edit their display fields. ai_credits is
-- deliberately not updatable, otherwise users could grant themselves credits.
GRANT SELECT ON profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url) ON profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON room_scans TO authenticated;

-- Orders: users can create and read their own orders, never modify them.
GRANT SELECT, INSERT ON orders TO authenticated;

-- =============================================================================
-- Row Level Security
-- =============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_bundles ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- profiles: a user sees and edits only their own row.
CREATE POLICY "Users can view their own profile" ON profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- Catalog tables: read-only for everyone.
CREATE POLICY "Categories are readable by everyone" ON categories
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Products are readable by everyone" ON products
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "AI bundles are readable by everyone" ON ai_bundles
  FOR SELECT TO anon, authenticated
  USING (true);

-- room_scans: private to the owner.
CREATE POLICY "Users can view their own room scans" ON room_scans
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can create their own room scans" ON room_scans
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update their own room scans" ON room_scans
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete their own room scans" ON room_scans
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- orders: private to the owner; new orders always start as 'pending'.
CREATE POLICY "Users can view their own orders" ON orders
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can create their own pending orders" ON orders
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id AND status = 'pending');
