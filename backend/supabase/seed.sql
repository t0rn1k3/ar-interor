-- Insert categories
INSERT INTO categories (name, slug) VALUES
('Wallpaper', 'wallpaper'),
('Flooring', 'flooring'),
('Sofa', 'sofa'),
('Lighting', 'lighting'),
('Decor', 'decor');

-- Insert products
INSERT INTO products (category_id, title, description, price, unit_type, style_tags, dimensions_cm, model_3d_url, texture_albedo_url, texture_normal_url, texture_roughness_url, in_stock) VALUES
(
  (SELECT id FROM categories WHERE slug = 'wallpaper'),
  'Sage Wallpaper',
  'A beautiful sage green wallpaper with a minimalist design.',
  25.99,
  'sqm',
  ARRAY['scandinavian', 'minimalist'],
  '{"width": 100, "height": 100, "depth": 0}',
  'https://example.com/models/sage_wallpaper.glb',
  'https://example.com/textures/sage_wallpaper_albedo.png',
  'https://example.com/textures/sage_wallpaper_normal.png',
  'https://example.com/textures/sage_wallpaper_roughness.png',
  TRUE
),
(
  (SELECT id FROM categories WHERE slug = 'flooring'),
  'Oak Flooring',
  'High-quality oak flooring with a natural finish.',
  79.99,
  'sqm',
  ARRAY['scandinavian', 'minimalist', 'japandi'],
  '{"width": 100, "height": 100, "depth": 0}',
  'https://example.com/models/oak_flooring.glb',
  'https://example.com/textures/oak_flooring_albedo.png',
  'https://example.com/textures/oak_flooring_normal.png',
  'https://example.com/textures/oak_flooring_roughness.png',
  TRUE
),
(
  (SELECT id FROM categories WHERE slug = 'sofa'),
  'Minimalist Sofa',
  'A comfortable and stylish minimalist sofa.',
  399.99,
  'piece',
  ARRAY['scandinavian', 'minimalist', 'japandi'],
  '{"width": 180, "height": 80, "depth": 80}',
  'https://example.com/models/minimalist_sofa.glb',
  'https://example.com/textures/minimalist_sofa_albedo.png',
  'https://example.com/textures/minimalist_sofa_normal.png',
  'https://example.com/textures/minimalist_sofa_roughness.png',
  TRUE
),
(
  (SELECT id FROM categories WHERE slug = 'lighting'),
  'Pendant Lamp',
  'A modern pendant lamp with a sleek design.',
  99.99,
  'piece',
  ARRAY['scandinavian', 'minimalist', 'japandi'],
  '{"width": 30, "height": 100, "depth": 30}',
  'https://example.com/models/pendant_lamp.glb',
  'https://example.com/textures/pendant_lamp_albedo.png',
  'https://example.com/textures/pendant_lamp_normal.png',
  'https://example.com/textures/pendant_lamp_roughness.png',
  TRUE
),
(
  (SELECT id FROM categories WHERE slug = 'decor'),
  'Wool Rug',
  'A soft and cozy wool rug with a minimalist design.',
  149.99,
  'sqm',
  ARRAY['scandinavian', 'minimalist', 'japandi'],
  '{"width": 150, "height": 150, "depth": 0}',
  'https://example.com/models/wool_rug.glb',
  'https://example.com/textures/wool_rug_albedo.png',
  'https://example.com/textures/wool_rug_normal.png',
  'https://example.com/textures/wool_rug_roughness.png',
  TRUE
);

-- Insert AI Bundle
INSERT INTO ai_bundles (title, style, total_price, preview_image_url, product_ids) VALUES
(
  'Scandinavian Living Room Bundle',
  'scandinavian',
  899.99,
  'https://example.com/previews/scandinavian_living_room_bundle.png',
  ARRAY[
    (SELECT id FROM products WHERE title = 'Sage Wallpaper'),
    (SELECT id FROM products WHERE title = 'Oak Flooring'),
    (SELECT id FROM products WHERE title = 'Minimalist Sofa'),
    (SELECT id FROM products WHERE title = 'Pendant Lamp'),
    (SELECT id FROM products WHERE title = 'Wool Rug')
  ]
);
