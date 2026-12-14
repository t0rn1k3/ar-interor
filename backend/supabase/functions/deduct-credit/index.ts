/// <reference lib="deno.ns" />
import type { DeductCreditResponse } from '../../../../packages/shared-types/index.ts';
import {
  authenticatedUserId,
  createServiceClient,
  errorResponse,
  json,
  servePost,
} from '../_shared/http.ts';

servePost(async (req) => {
  const supabase = createServiceClient();
  const userId = await authenticatedUserId(req, supabase);
  if (userId === null) {
    return errorResponse(401, 'unauthorized', 'Sign in to spend AI credits.');
  }

  const { data, error } = await supabase.rpc('deduct_ai_credit', { p_user_id: userId });
  if (error !== null) {
    throw error;
  }
  if (typeof data !== 'number') {
    return errorResponse(402, 'insufficient_credits', 'You have no AI credits left.');
  }

  return json<DeductCreditResponse>({ ai_credits: data });
});
