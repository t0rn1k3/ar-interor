import type { CategorySlug } from '@ar-interior/shared-types';
import type { SurfaceKind } from '../ar/roomScan';
import { FEATURED_CATEGORIES, type FeaturedListing } from './featuredCatalog';

export type SurfaceProduct = FeaturedListing & { kind: SurfaceKind };

const CREATED_AT = '2026-01-01T00:00:00.000Z';

const CATEGORY_SLUG_BY_KIND: Record<SurfaceKind, CategorySlug> = {
  floor: 'flooring',
  wall: 'wallpaper',
};

const surfaceProduct = (
  id: string,
  kind: SurfaceKind,
  title: string,
  description: string,
  pricePerSqm: number,
  swatch: string,
): SurfaceProduct => {
  const categorySlug = CATEGORY_SLUG_BY_KIND[kind];
  const categoryId = FEATURED_CATEGORIES.find((item) => item.slug === categorySlug)?.id;
  if (categoryId === undefined) {
    throw new Error(`Missing featured category: ${categorySlug}`);
  }

  return {
    kind,
    swatch,
    product: {
      id,
      category_id: categoryId,
      title,
      description,
      price: pricePerSqm,
      unit_type: 'sqm',
      style_tags: ['scandinavian', 'minimalist'],
      dimensions_cm: { width: 100, height: 100, depth: 0 },
      model_3d_url: null,
      texture_albedo_url: null,
      texture_normal_url: null,
      texture_roughness_url: null,
      in_stock: true,
      created_at: CREATED_AT,
    },
  };
};

/** Dummy surface finishes; Sage Wallpaper and Oak Flooring share IDs with the featured catalog. */
export const SURFACE_PRODUCTS: readonly SurfaceProduct[] = [
  surfaceProduct(
    '22222222-2222-4222-8222-222222222202',
    'floor',
    'Oak Flooring',
    'High-quality oak flooring with a natural finish.',
    79.99,
    '#C4A574',
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333302',
    'floor',
    'Walnut Parquet',
    'Herringbone walnut parquet with a warm satin finish.',
    109.99,
    '#6B4A33',
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333303',
    'floor',
    'Grey Concrete Tile',
    'Large-format porcelain tile with a matte concrete look.',
    54.99,
    '#9A9A96',
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333304',
    'floor',
    'Marble Tile',
    'Polished white marble tile with soft grey veining.',
    139.99,
    '#E8E6E1',
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333305',
    'floor',
    'Vinyl Plank',
    'Waterproof vinyl plank in a light ash wood tone.',
    34.99,
    '#B8A48A',
  ),
  surfaceProduct(
    '22222222-2222-4222-8222-222222222201',
    'wall',
    'Sage Wallpaper',
    'A beautiful sage green wallpaper with a minimalist design.',
    25.99,
    '#8FA396',
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333312',
    'wall',
    'Linen Beige',
    'Textured linen-effect wallpaper in a soft beige.',
    22.99,
    '#D8CCB8',
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333313',
    'wall',
    'Terracotta Plaster',
    'Hand-troweled lime plaster in an earthy terracotta.',
    44.99,
    '#C06A4B',
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333314',
    'wall',
    'Navy Stripe',
    'Deep navy wallpaper with a fine tonal pinstripe.',
    29.99,
    '#2F3E5C',
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333315',
    'wall',
    'White Brick',
    'Painted white brick-effect wall panels.',
    39.99,
    '#F1EFEA',
  ),
];

export const surfaceProductsFor = (kind: SurfaceKind): readonly SurfaceProduct[] =>
  SURFACE_PRODUCTS.filter((item) => item.kind === kind);
