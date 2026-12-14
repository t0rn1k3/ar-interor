import type { AIBundle, DesignStyle } from '@ar-interior/shared-types';
import { FEATURED_LISTINGS, type FeaturedListing } from './featuredCatalog';

export type { DesignStyle };

export const DESIGN_STYLES: readonly { id: DesignStyle; label: string }[] = [
  { id: 'scandinavian', label: 'Scandinavian' },
  { id: 'japandi', label: 'Japandi' },
  { id: 'minimalist', label: 'Minimalist' },
];

const CREATED_AT = '2026-01-01T00:00:00.000Z';

const listingByTitle = (title: string): FeaturedListing => {
  const found = FEATURED_LISTINGS.find((item) => item.product.title === title);
  if (found === undefined) {
    throw new Error(`Missing catalog product: ${title}`);
  }
  return found;
};

const sage = listingByTitle('Sage Wallpaper');
const oak = listingByTitle('Oak Flooring');
const sofa = listingByTitle('Minimalist Sofa');
const lamp = listingByTitle('Pendant Lamp');
const rug = listingByTitle('Wool Rug');

const totalPrice = (listings: readonly FeaturedListing[]): number => {
  const cents = listings.reduce((sum, item) => sum + Math.round(item.product.price * 100), 0);
  return cents / 100;
};

const bundle = (
  id: string,
  title: string,
  style: DesignStyle,
  listings: readonly FeaturedListing[],
): AIBundle => ({
  id,
  title,
  style,
  total_price: totalPrice(listings),
  preview_image_url: null,
  product_ids: listings.map((item) => item.product.id),
  created_at: CREATED_AT,
});

/** Scandinavian includes every catalog piece, matching the seed bundle's product set. */
export const AI_BUNDLES: Record<DesignStyle, AIBundle> = {
  scandinavian: bundle(
    '33333333-3333-4333-8333-333333333301',
    'Scandinavian Living Room',
    'scandinavian',
    [sage, oak, sofa, lamp, rug],
  ),
  japandi: bundle(
    '33333333-3333-4333-8333-333333333302',
    'Japandi Quiet Room',
    'japandi',
    [oak, sofa, lamp, rug],
  ),
  minimalist: bundle(
    '33333333-3333-4333-8333-333333333303',
    'Minimalist Essentials',
    'minimalist',
    [sage, sofa, lamp],
  ),
};

export const listingsForBundle = (
  bundleItem: AIBundle,
  listings: readonly FeaturedListing[],
): FeaturedListing[] =>
  bundleItem.product_ids.flatMap((productId) => {
    const found = listings.find((item) => item.product.id === productId);
    return found === undefined ? [] : [found];
  });
