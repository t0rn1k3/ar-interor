import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Order, UnitType } from '@ar-interior/shared-types';
import { buildOrder } from '../cart/checkout';
import { DEFAULT_AI_CREDITS } from '../data/featuredCatalog';

export type CartLine = {
  id: string;
  title: string;
  swatch: string;
  unitPrice: number;
  unitType: UnitType;
  /** Pieces, or measured square meters for `sqm` products (before waste margin). */
  quantity: number;
};

type StudioStateValue = {
  credits: number;
  items: readonly CartLine[];
  lastOrder: Order | null;
  spendCredit: () => boolean;
  addLines: (lines: readonly CartLine[]) => void;
  changeQuantity: (id: string, delta: number) => void;
  placeOrder: () => Order | null;
};

const StudioStateContext = createContext<StudioStateValue | null>(null);

export const StudioStateProvider = ({ children }: { children: ReactNode }) => {
  const [credits, setCredits] = useState(DEFAULT_AI_CREDITS);
  const [items, setItems] = useState<CartLine[]>([]);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  const spendCredit = (): boolean => {
    if (credits < 1) {
      return false;
    }
    setCredits((current) => Math.max(0, current - 1));
    return true;
  };

  const addLines = (lines: readonly CartLine[]) => {
    setItems((current) => {
      const next = [...current];
      for (const line of lines) {
        if (next.some((item) => item.id === line.id)) {
          continue;
        }
        next.push(line);
      }
      return next;
    });
  };

  const changeQuantity = (id: string, delta: number) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item,
      ),
    );
  };

  const placeOrder = (): Order | null => {
    if (items.length === 0) {
      return null;
    }
    const order = buildOrder(items);
    setItems([]);
    setLastOrder(order);
    return order;
  };

  return (
    <StudioStateContext.Provider
      value={{ credits, items, lastOrder, spendCredit, addLines, changeQuantity, placeOrder }}
    >
      {children}
    </StudioStateContext.Provider>
  );
};

export const useStudioState = (): StudioStateValue => {
  const value = useContext(StudioStateContext);
  if (value === null) {
    throw new Error('useStudioState must be used within StudioStateProvider');
  }
  return value;
};
