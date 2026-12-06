-- Create profiles table
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users (id),
  full_name TEXT,
  avatar_url TEXT,
  ai_credits INT DEFAULT 12
);

-- Create categories table
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE
);

-- Create products table
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES categories (id),
  title TEXT NOT NULL,
  description TEXT,
  price NUMERIC NOT NULL,
  unit_type TEXT CHECK (unit_type IN ('piece', 'sqm')),
  style_tags TEXT[],
  dimensions_cm JSONB,
  model_3d_url TEXT,
  texture_albedo_url TEXT,
  texture_normal_url TEXT,
  texture_roughness_url TEXT,
  in_stock BOOLEAN DEFAULT TRUE
);

-- Create ai_bundles table
CREATE TABLE ai_bundles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  style TEXT NOT NULL,
  total_price NUMERIC NOT NULL,
  preview_image_url TEXT,
  product_ids UUID[]
);

-- Create room_scans table
CREATE TABLE room_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles (id),
  room_name TEXT NOT NULL,
  area_sqm NUMERIC NOT NULL,
  wall_area_sqm NUMERIC NOT NULL,
  scan_data JSONB,
  thumbnail_url TEXT
);

-- Create orders table
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles (id),
  items JSONB,
  total_amount NUMERIC NOT NULL,
  status TEXT CHECK (status IN ('pending', 'paid', 'shipped'))
);

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_bundles ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Define RLS policies
CREATE POLICY "Enable insert for authenticated users only" ON profiles FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Enable select for all users" ON profiles FOR SELECT USING (true);
CREATE POLICY "Enable update for users themselves" ON profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Enable insert for authenticated users only" ON categories FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Enable select for all users" ON categories FOR SELECT USING (true);
CREATE POLICY "Enable update for authenticated users only" ON categories FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Enable insert for authenticated users only" ON products FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Enable select for all users" ON products FOR SELECT USING (true);
CREATE POLICY "Enable update for authenticated users only" ON products FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Enable insert for authenticated users only" ON ai_bundles FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Enable select for all users" ON ai_bundles FOR SELECT USING (true);
CREATE POLICY "Enable update for authenticated users only" ON ai_bundles FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Enable insert for authenticated users only" ON room_scans FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Enable select for all users" ON room_scans FOR SELECT USING (true);
CREATE POLICY "Enable update for authenticated users only" ON room_scans FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Enable insert for authenticated users only" ON orders FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Enable select for all users" ON orders FOR SELECT USING (true);
CREATE POLICY "Enable update for authenticated users only" ON orders FOR UPDATE USING (auth.role() = 'authenticated');
