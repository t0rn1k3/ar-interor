import type {
  DesignStyle,
  GenerateBundleResponse,
  NewRoomScan,
  Order,
  RoomScan,
} from '@ar-interior/shared-types';
import type { Catalog } from '../data/featuredCatalog';
import type { CartLine } from '../state/StudioState';
import { localBackend } from './localBackend';
import { isSupabaseConfigured } from './supabase';
import { supabaseBackend } from './supabaseBackend';

/** Everything the screens need from a data source, so they never know which one is active. */
export interface StudioBackend {
  source: 'supabase' | 'local';
  loadCatalog: () => Promise<Catalog>;
  loadCredits: () => Promise<number>;
  /** Spends one credit. Rejects with a user-facing message when no credit was spent. */
  generateBundle: (style: DesignStyle) => Promise<GenerateBundleResponse>;
  /** Stores a pending order for the cart and returns it. */
  submitOrder: (items: readonly CartLine[]) => Promise<Order>;
  saveRoomScan: (scan: NewRoomScan) => Promise<RoomScan>;
  /** The user's most recent scan, or `null` when they have none. */
  loadLatestRoomScan: () => Promise<RoomScan | null>;
}

export const studioBackend: StudioBackend = isSupabaseConfigured ? supabaseBackend : localBackend;
