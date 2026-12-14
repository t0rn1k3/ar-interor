/// <reference lib="deno.ns" />
import type {
  DesignStyle,
  GenerateBundleResponse,
} from '../../../../packages/shared-types/index.ts';
import {
  authenticatedUserId,
  createServiceClient,
  errorResponse,
  json,
  servePost,
} from '../_shared/http.ts';

const BUNDLE_TITLES: Record<DesignStyle, string> = {
  scandinavian: 'Scandinavian Living Room',
  japandi: 'Japandi Quiet Room',
  minimalist: 'Minimalist Essentials',
};

const isDesignStyle = (value: unknown): value is DesignStyle =>
  typeof value === 'string' && Object.hasOwn(BUNDLE_TITLES, value);

const readStyle = async (req: Request): Promise<DesignStyle | null> => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return null;
  }
  if (typeof body !== 'object' || body === null || !('style' in body)) {
    return null;
  }
  return isDesignStyle(body.style) ? body.style : null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isBundleResponse = (value: unknown): value is GenerateBundleResponse =>
  isRecord(value) &&
  typeof value.ai_credits === 'number' &&
  isRecord(value.bundle) &&
  typeof value.bundle.id === 'string' &&
  typeof value.bundle.total_price === 'number' &&
  Array.isArray(value.bundle.product_ids);

interface ProductRow {
  id: string;
  category_id: string;
}

const isProductRow = (value: unknown): value is ProductRow =>
  isRecord(value) && typeof value.id === 'string' && typeof value.category_id === 'string';

/** One in-stock product per category, oldest first, so the same catalog always yields the same bundle. */
const pickProductIds = (rows: readonly ProductRow[]): string[] => {
  const byCategory = new Map<string, string>();
  for (const row of rows) {
    if (!byCategory.has(row.category_id)) {
      byCategory.set(row.category_id, row.id);
    }
  }
  return [...byCategory.values()];
};

servePost(async (req) => {
  const supabase = createServiceClient();
  const userId = await authenticatedUserId(req, supabase);
  if (userId === null) {
    return errorResponse(401, 'unauthorized', 'Sign in to generate a bundle.');
  }

  const style = await readStyle(req);
  if (style === null) {
    return errorResponse(
      400,
      'invalid_request',
      'Body must be { "style": "scandinavian" | "japandi" | "minimalist" }.',
    );
  }

  const { data: rows, error: productsError } = await supabase
    .from('products')
    .select('id, category_id')
    .eq('in_stock', true)
    .contains('style_tags', [style])
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (productsError !== null) {
    throw productsError;
  }

  const productIds = pickProductIds((rows ?? []).filter(isProductRow));
  if (productIds.length === 0) {
    return errorResponse(404, 'no_products', `No in-stock products match the ${style} style.`);
  }

  const { data, error } = await supabase.rpc('create_ai_bundle', {
    p_user_id: userId,
    p_title: BUNDLE_TITLES[style],
    p_style: style,
    p_product_ids: productIds,
  });
  if (error !== null) {
    if (error.message.includes('insufficient_credits')) {
      return errorResponse(402, 'insufficient_credits', 'You have no AI credits left.');
    }
    if (error.message.includes('product_unavailable')) {
      return errorResponse(409, 'no_products', 'A product went out of stock. Try again.');
    }
    throw error;
  }
  if (!isBundleResponse(data)) {
    throw new Error('create_ai_bundle returned an unexpected shape');
  }

  return json<GenerateBundleResponse>(data);
});
