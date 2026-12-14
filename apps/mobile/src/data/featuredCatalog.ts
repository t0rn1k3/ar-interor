import type { Category, CategorySlug, DimensionsCm, Product } from '@ar-interior/shared-types';

/** Matches `profiles.ai_credits` default in the database schema. */
export const DEFAULT_AI_CREDITS = 12;

const CREATED_AT = '2026-01-01T00:00:00.000Z';

const category = (id: string, name: string, slug: CategorySlug): Category => ({
  id,
  name,
  slug,
  created_at: CREATED_AT,
});

export const FEATURED_CATEGORIES: readonly Category[] = [
  category('11111111-1111-4111-8111-111111111101', 'Wallpaper', 'wallpaper'),
  category('11111111-1111-4111-8111-111111111102', 'Flooring', 'flooring'),
  category('11111111-1111-4111-8111-111111111103', 'Sofa', 'sofa'),
  category('11111111-1111-4111-8111-111111111104', 'Lighting', 'lighting'),
  category('11111111-1111-4111-8111-111111111105', 'Decor', 'decor'),
];

const dimensions = (width: number, height: number, depth: number): DimensionsCm => ({
  width,
  height,
  depth,
});

const listing = (
  id: string,
  categorySlug: CategorySlug,
  title: string,
  description: string,
  price: number,
  unitType: Product['unit_type'],
  size: DimensionsCm,
): FeaturedListing => {
  const categoryId = FEATURED_CATEGORIES.find((item) => item.slug === categorySlug)?.id;
  if (categoryId === undefined) {
    throw new Error(`Missing featured category: ${categorySlug}`);
  }

  return {
    swatch: swatchForCategory(categorySlug),
    product: {
      id,
      category_id: categoryId,
      title,
      description,
      price,
      unit_type: unitType,
      style_tags: ['scandinavian', 'minimalist'],
      dimensions_cm: size,
      model_3d_url: null,
      texture_albedo_url: null,
      texture_normal_url: null,
      texture_roughness_url: null,
      in_stock: true,
      created_at: CREATED_AT,
    },
  };
};

export interface FeaturedListing {
  product: Product;
  /** Flat color stand-in until catalog photos are hosted. */
  swatch: string;
}

export interface Catalog {
  categories: readonly Category[];
  listings: readonly FeaturedListing[];
}

const CATEGORY_SWATCHES: Record<CategorySlug, string> = {
  wallpaper: '#8FA396',
  flooring: '#C4A574',
  sofa: '#E4DDD4',
  lighting: '#F3E6C4',
  decor: '#D9CFC4',
};

export const swatchForCategory = (slug: CategorySlug): string => CATEGORY_SWATCHES[slug];

/** Same five Scandinavian products, titles, and prices as backend/supabase/seed.sql. */
export const FEATURED_LISTINGS: readonly FeaturedListing[] = [
  listing(
    '22222222-2222-4222-8222-222222222201',
    'wallpaper',
    'Sage Wallpaper',
    'A beautiful sage green wallpaper with a minimalist design.',
    25.99,
    'sqm',
    dimensions(100, 100, 0),
  ),
  listing(
    '22222222-2222-4222-8222-222222222202',
    'flooring',
    'Oak Flooring',
    'High-quality oak flooring with a natural finish.',
    79.99,
    'sqm',
    dimensions(100, 100, 0),
  ),
  listing(
    '22222222-2222-4222-8222-222222222203',
    'sofa',
    'Minimalist Sofa',
    'A comfortable and stylish minimalist sofa.',
    399.99,
    'piece',
    dimensions(180, 80, 80),
  ),
  listing(
    '22222222-2222-4222-8222-222222222204',
    'lighting',
    'Pendant Lamp',
    'A modern pendant lamp with a sleek design.',
    99.99,
    'piece',
    dimensions(30, 100, 30),
  ),
  listing(
    '22222222-2222-4222-8222-222222222205',
    'decor',
    'Wool Rug',
    'A soft and cozy wool rug with a minimalist design.',
    149.99,
    'sqm',
    dimensions(150, 150, 0),
  ),
];

/** Used when Supabase is not configured. */
export const LOCAL_CATALOG: Catalog = {
  categories: FEATURED_CATEGORIES,
  listings: FEATURED_LISTINGS,
};
