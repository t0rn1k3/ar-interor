import { buildOrder } from '../cart/checkout';
import { AI_BUNDLES } from '../data/aiBundles';
import { DEFAULT_AI_CREDITS, LOCAL_CATALOG } from '../data/featuredCatalog';
import type { StudioBackend } from './studioBackend';

let credits = DEFAULT_AI_CREDITS;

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
};
