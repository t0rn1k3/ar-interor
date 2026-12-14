import { FunctionsHttpError } from '@supabase/supabase-js';
import type {
  Category,
  CategorySlug,
  EdgeFunctionError,
  GenerateBundleRequest,
  GenerateBundleResponse,
  Order,
  Product,
  RoomScan,
} from '@ar-interior/shared-types';
import { buildOrderItems, orderTotalAmount } from '../cart/checkout';
import { swatchForCategory, type FeaturedListing } from '../data/featuredCatalog';
import { ensureDevUserId, getSupabase } from './supabase';
import type { StudioBackend } from './studioBackend';

const CATEGORY_SLUGS: readonly CategorySlug[] = ['wallpaper', 'flooring', 'sofa', 'lighting', 'decor'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isCategory = (value: unknown): value is Category =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  CATEGORY_SLUGS.some((slug) => slug === value.slug);

const isProduct = (value: unknown): value is Product =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.category_id === 'string' &&
  typeof value.title === 'string' &&
  typeof value.price === 'number' &&
  (value.unit_type === 'piece' || value.unit_type === 'sqm') &&
  Array.isArray(value.style_tags);

const isOrder = (value: unknown): value is Order =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  Array.isArray(value.items) &&
  typeof value.total_amount === 'number' &&
  value.status === 'pending';

const isRoomScan = (value: unknown): value is RoomScan =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.room_name === 'string' &&
  typeof value.area_sqm === 'number' &&
  typeof value.wall_area_sqm === 'number';

const isBundleResponse = (value: unknown): value is GenerateBundleResponse =>
  isRecord(value) &&
  typeof value.ai_credits === 'number' &&
  isRecord(value.bundle) &&
  typeof value.bundle.id === 'string' &&
  typeof value.bundle.total_price === 'number' &&
  Array.isArray(value.bundle.product_ids);

const isEdgeFunctionError = (value: unknown): value is EdgeFunctionError =>
  isRecord(value) && typeof value.error === 'string' && typeof value.message === 'string';

/** Turns a failed Edge Function call into the message the function itself returned. */
const edgeFunctionMessage = async (error: unknown): Promise<string> => {
  if (error instanceof FunctionsHttpError) {
    const body: unknown = await error.context.json().catch(() => null);
    if (isEdgeFunctionError(body)) {
      return body.message;
    }
  }
  return 'Could not reach the AI designer. Try again.';
};

export const supabaseBackend: StudioBackend = {
  source: 'supabase',

  loadCatalog: async () => {
    const supabase = getSupabase();
    const [categoriesResult, productsResult] = await Promise.all([
      supabase.from('categories').select('*').order('created_at', { ascending: true }),
      supabase.from('products').select('*').order('created_at', { ascending: true }),
    ]);
    if (categoriesResult.error !== null) {
      throw new Error(`Could not load categories: ${categoriesResult.error.message}`);
    }
    if (productsResult.error !== null) {
      throw new Error(`Could not load products: ${productsResult.error.message}`);
    }

    const categories: Category[] = categoriesResult.data.filter(isCategory);
    const slugById = new Map(categories.map((category) => [category.id, category.slug]));
    const listings: FeaturedListing[] = productsResult.data.filter(isProduct).flatMap((product) => {
      const slug = slugById.get(product.category_id);
      return slug === undefined ? [] : [{ product, swatch: swatchForCategory(slug) }];
    });
    return { categories, listings };
  },

  loadCredits: async () => {
    const userId = await ensureDevUserId();
    const { data, error } = await getSupabase()
      .from('profiles')
      .select('ai_credits')
      .eq('id', userId)
      .single();
    if (error !== null) {
      throw new Error(`Could not load AI credits: ${error.message}`);
    }
    const credits: unknown = isRecord(data) ? data.ai_credits : undefined;
    if (typeof credits !== 'number') {
      throw new Error('Could not load AI credits.');
    }
    return credits;
  },

  generateBundle: async (style) => {
    await ensureDevUserId();
    const body: GenerateBundleRequest = { style };
    const { data, error } = await getSupabase().functions.invoke('generate-bundle', { body });
    if (error !== null) {
      throw new Error(await edgeFunctionMessage(error));
    }
    if (!isBundleResponse(data)) {
      throw new Error('The AI designer returned an unexpected response.');
    }
    return data;
  },

  submitOrder: async (items) => {
    const userId = await ensureDevUserId();
    const { data, error } = await getSupabase()
      .from('orders')
      .insert({
        user_id: userId,
        items: buildOrderItems(items),
        total_amount: orderTotalAmount(items),
        status: 'pending',
      })
      .select('*')
      .single();
    if (error !== null) {
      throw new Error(`Could not place the order: ${error.message}`);
    }
    if (!isOrder(data)) {
      throw new Error('The order was saved but came back in an unexpected shape.');
    }
    return data;
  },

  saveRoomScan: async (scan) => {
    const userId = await ensureDevUserId();
    const { data, error } = await getSupabase()
      .from('room_scans')
      .insert({ ...scan, user_id: userId })
      .select('*')
      .single();
    if (error !== null) {
      throw new Error(`Could not save the room scan: ${error.message}`);
    }
    if (!isRoomScan(data)) {
      throw new Error('The room scan was saved but came back in an unexpected shape.');
    }
    return data;
  },

  loadLatestRoomScan: async () => {
    const userId = await ensureDevUserId();
    const { data, error } = await getSupabase()
      .from('room_scans')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error !== null) {
      throw new Error(`Could not load the latest room scan: ${error.message}`);
    }
    return isRoomScan(data) ? data : null;
  },
};
