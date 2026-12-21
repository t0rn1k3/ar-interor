import type { CategorySlug } from '@ar-interior/shared-types';
import type { SurfaceKind } from '../ar/roomScan';
import { FEATURED_CATEGORIES, type FeaturedListing } from './featuredCatalog';

export type WallpaperStyle = 'linen' | 'plaster' | 'stripe' | 'brick' | 'trellis' | 'paint';

/** Wall coverings split into printed finishes and solid paint colours. */
export type WallFinish = 'wallpaper' | 'paint';

/** Drawn procedurally over the camera so a wall can be previewed without texture files. */
export interface WallpaperPattern {
  style: WallpaperStyle;
  /** Second color of the print; the swatch is the background. */
  accent: string;
  /** Pattern repeat in metres, so it stays true to scale on the wall. */
  repeatM: number;
}

export type SurfaceProduct = FeaturedListing & { kind: SurfaceKind; pattern: WallpaperPattern | null };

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
  pattern: WallpaperPattern | null = null,
): SurfaceProduct => {
  const categorySlug = CATEGORY_SLUG_BY_KIND[kind];
  const categoryId = FEATURED_CATEGORIES.find((item) => item.slug === categorySlug)?.id;
  if (categoryId === undefined) {
    throw new Error(`Missing featured category: ${categorySlug}`);
  }

  return {
    kind,
    swatch,
    pattern,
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

/** Solid paint colours kept in storage, each with the hex code shown in the picker. */
const PAINTS: readonly { id: string; title: string; hex: string }[] = [
  { id: '33333333-3333-4333-8333-333333333321', title: 'Chalk White', hex: '#F7F4EF' },
  { id: '33333333-3333-4333-8333-333333333322', title: 'Warm Ivory', hex: '#E8DCC8' },
  { id: '33333333-3333-4333-8333-333333333323', title: 'Sand', hex: '#D4C4A8' },
  { id: '33333333-3333-4333-8333-333333333324', title: 'Greige', hex: '#B7A99A' },
  { id: '33333333-3333-4333-8333-333333333325', title: 'Sage', hex: '#8E9A86' },
  { id: '33333333-3333-4333-8333-333333333326', title: 'Olive', hex: '#6C7348' },
  { id: '33333333-3333-4333-8333-333333333327', title: 'Sky Blue', hex: '#8AA4B8' },
  { id: '33333333-3333-4333-8333-333333333328', title: 'Terracotta', hex: '#C46A4A' },
  { id: '33333333-3333-4333-8333-333333333329', title: 'Blush', hex: '#D9A598' },
  { id: '33333333-3333-4333-8333-333333333330', title: 'Ink', hex: '#2C3340' },
];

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
    '33333333-3333-4333-8333-333333333311',
    'wall',
    'Garden Trellis Sample',
    'Cream wallpaper with a sage diamond trellis , two diamonds across each 53 cm roll.',
    32.99,
    '#EFE8D8',
    { style: 'trellis', accent: '#5E7D6C', repeatM: 0.265 },
  ),
  surfaceProduct(
    '22222222-2222-4222-8222-222222222201',
    'wall',
    'Sage Wallpaper',
    'A beautiful sage green wallpaper with a minimalist design.',
    25.99,
    '#8FA396',
    { style: 'linen', accent: '#7A8F81', repeatM: 0.012 },
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333312',
    'wall',
    'Linen Beige',
    'Textured linen-effect wallpaper in a soft beige.',
    22.99,
    '#D8CCB8',
    { style: 'linen', accent: '#BFAF93', repeatM: 0.008 },
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333313',
    'wall',
    'Terracotta Plaster',
    'Hand-troweled lime plaster in an earthy terracotta.',
    44.99,
    '#C06A4B',
    { style: 'plaster', accent: '#A4553A', repeatM: 0.9 },
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333314',
    'wall',
    'Navy Stripe',
    'Deep navy wallpaper with a fine tonal pinstripe.',
    29.99,
    '#2F3E5C',
    { style: 'stripe', accent: '#5A6B8F', repeatM: 0.06 },
  ),
  surfaceProduct(
    '33333333-3333-4333-8333-333333333315',
    'wall',
    'White Brick',
    'Painted white brick-effect wall panels.',
    39.99,
    '#F1EFEA',
    { style: 'brick', accent: '#C9C4B8', repeatM: 0.075 },
  ),
  ...PAINTS.map((paint) =>
    surfaceProduct(
      paint.id,
      'wall',
      paint.title,
      `Matte interior paint. Colour code ${paint.hex}.`,
      12.99,
      paint.hex,
      { style: 'paint', accent: paint.hex, repeatM: 1 },
    ),
  ),
];

export const isPaint = (product: SurfaceProduct): boolean => product.pattern?.style === 'paint';

export const surfaceProductsFor = (
  kind: SurfaceKind,
  finish: WallFinish | null = null,
): readonly SurfaceProduct[] =>
  SURFACE_PRODUCTS.filter((item) => {
    if (item.kind !== kind) {
      return false;
    }
    if (kind !== 'wall' || finish === null) {
      return true;
    }
    return finish === 'paint' ? isPaint(item) : !isPaint(item);
  });
