import type { Order, OrderItem } from '@ar-interior/shared-types';
import type { CartLine } from '../state/StudioState';
import { billedQuantity, lineTotalCents } from './pricing';

/** Local checkout has no signed-in account yet. Orders stay on the device. */
const LOCAL_CHECKOUT_USER_ID = '00000000-0000-4000-8000-000000000001';

export const buildOrder = (items: readonly CartLine[]): Order => {
  const orderItems: OrderItem[] = items.map((item) => ({
    product_id: item.id,
    title: item.title,
    unit_type: item.unitType,
    quantity: billedQuantity(item),
    unit_price: item.unitPrice,
  }));
  const totalCents = items.reduce((sum, item) => sum + lineTotalCents(item), 0);

  return {
    id: createOrderId(),
    user_id: LOCAL_CHECKOUT_USER_ID,
    items: orderItems,
    total_amount: totalCents / 100,
    status: 'pending',
    created_at: new Date().toISOString(),
  };
};

const createOrderId = (): string =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
