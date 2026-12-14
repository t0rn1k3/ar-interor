import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type {
  AIBundle,
  DesignStyle,
  NewRoomScan,
  Order,
  RoomScan,
  UnitType,
} from '@ar-interior/shared-types';
import type { Catalog } from '../data/featuredCatalog';
import { studioBackend } from '../services/studioBackend';

export type CartLine = {
  id: string;
  title: string;
  swatch: string;
  unitPrice: number;
  unitType: UnitType;
  /** Pieces, or measured square meters for `sqm` products (before waste margin). */
  quantity: number;
};

export type CatalogState =
  | { status: 'loading' }
  | { status: 'ready'; catalog: Catalog }
  | { status: 'error'; message: string };

type StudioStateValue = {
  catalogState: CatalogState;
  /** Ready catalog, or an empty one while loading or after an error. */
  catalog: Catalog;
  reloadCatalog: () => void;
  /** `null` until the balance has been loaded. */
  credits: number | null;
  items: readonly CartLine[];
  lastOrder: Order | null;
  /** Spends one credit. Rejects with a user-facing message when no credit was spent. */
  generateBundle: (style: DesignStyle) => Promise<AIBundle>;
  addLines: (lines: readonly CartLine[]) => void;
  changeQuantity: (id: string, delta: number) => void;
  /** Resolves to `null` when the cart is empty; rejects with a user-facing message on failure. */
  placeOrder: () => Promise<Order | null>;
  /** The most recently saved scan, loaded at startup. */
  roomScan: RoomScan | null;
  /** Rejects with a user-facing message on failure. */
  saveRoomScan: (scan: NewRoomScan) => Promise<RoomScan>;
};

const EMPTY_CATALOG: Catalog = { categories: [], listings: [] };

const messageOf = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message !== '' ? error.message : fallback;

const StudioStateContext = createContext<StudioStateValue | null>(null);

export const StudioStateProvider = ({ children }: { children: ReactNode }) => {
  const [catalogState, setCatalogState] = useState<CatalogState>({ status: 'loading' });
  const [credits, setCredits] = useState<number | null>(null);
  const [items, setItems] = useState<CartLine[]>([]);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [roomScan, setRoomScan] = useState<RoomScan | null>(null);

  const reloadCatalog = useCallback(() => {
    setCatalogState({ status: 'loading' });
    studioBackend
      .loadCatalog()
      .then((catalog) => setCatalogState({ status: 'ready', catalog }))
      .catch((error: unknown) =>
        setCatalogState({ status: 'error', message: messageOf(error, 'Could not load the catalog.') }),
      );
  }, []);

  const refreshCredits = useCallback(() => {
    studioBackend
      .loadCredits()
      .then(setCredits)
      .catch((error: unknown) => console.warn(messageOf(error, 'Could not load AI credits.')));
  }, []);

  useEffect(() => {
    reloadCatalog();
    refreshCredits();
    studioBackend
      .loadLatestRoomScan()
      .then(setRoomScan)
      .catch((error: unknown) => console.warn(messageOf(error, 'Could not load the last room scan.')));
  }, [reloadCatalog, refreshCredits]);

  const saveRoomScan = async (scan: NewRoomScan): Promise<RoomScan> => {
    try {
      const saved = await studioBackend.saveRoomScan(scan);
      setRoomScan(saved);
      return saved;
    } catch (error) {
      throw new Error(messageOf(error, 'Could not save the room scan.'));
    }
  };

  const generateBundle = async (style: DesignStyle): Promise<AIBundle> => {
    try {
      const result = await studioBackend.generateBundle(style);
      setCredits(result.ai_credits);
      return result.bundle;
    } catch (error) {
      refreshCredits();
      throw new Error(messageOf(error, 'Could not generate a bundle.'));
    }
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

  const placeOrder = async (): Promise<Order | null> => {
    if (items.length === 0) {
      return null;
    }
    try {
      const order = await studioBackend.submitOrder(items);
      setItems([]);
      setLastOrder(order);
      return order;
    } catch (error) {
      throw new Error(messageOf(error, 'Could not place the order.'));
    }
  };

  const catalog = catalogState.status === 'ready' ? catalogState.catalog : EMPTY_CATALOG;

  return (
    <StudioStateContext.Provider
      value={{
        catalogState,
        catalog,
        reloadCatalog,
        credits,
        items,
        lastOrder,
        generateBundle,
        addLines,
        changeQuantity,
        placeOrder,
        roomScan,
        saveRoomScan,
      }}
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
