import type { CartLine } from '../state/StudioState';

/** Extra material billed for per-sqm products (wallpaper, flooring) to cover cutting waste. */
export const WASTE_MARGIN_PERCENT = 10;

/** Quantity actually charged: sqm products include the waste margin. */
export const billedQuantity = (item: CartLine): number =>
  item.unitType === 'sqm' ? (item.quantity * (100 + WASTE_MARGIN_PERCENT)) / 100 : item.quantity;

/** Line total in integer cents, so sums never pick up floating-point drift. */
export const lineTotalCents = (item: CartLine): number =>
  Math.round(Math.round(item.unitPrice * 100) * billedQuantity(item));

export const formatPrice = (cents: number): string => {
  const [whole, fraction] = (cents / 100).toFixed(2).split('.');
  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
};
