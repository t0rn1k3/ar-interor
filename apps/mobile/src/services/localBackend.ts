import type { RoomScan } from '@ar-interior/shared-types';
import { buildOrder, LOCAL_CHECKOUT_USER_ID, createLocalId } from '../cart/checkout';
import { AI_BUNDLES } from '../data/aiBundles';
import { DEFAULT_AI_CREDITS, LOCAL_CATALOG } from '../data/featuredCatalog';
import type { StudioBackend } from './studioBackend';

let credits = DEFAULT_AI_CREDITS;
let latestScan: RoomScan | null = null;

/** Bundled catalog and on-device credits; nothing leaves the phone. */
export const localBackend: StudioBackend = {
  source: 'local',
  loadCatalog: async () => LOCAL_CATALOG,
  loadCredits: async () => credits,
  generateBundle: async (style) => {
    if (credits < 1) {
      throw new Error('You have no AI credits left.');
    }
    credits -= 1;
    return { bundle: AI_BUNDLES[style], ai_credits: credits };
  },
  submitOrder: async (items) => buildOrder(items),
  saveRoomScan: async (scan) => {
    latestScan = {
      ...scan,
      id: createLocalId(),
      user_id: LOCAL_CHECKOUT_USER_ID,
      thumbnail_url: null,
      created_at: new Date().toISOString(),
    };
    return latestScan;
  },
  loadLatestRoomScan: async () => latestScan,
};
