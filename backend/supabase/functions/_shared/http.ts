import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0';
import type { EdgeFunctionError } from '../../../../packages/shared-types/index.ts';

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = <T>(body: T, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

export const errorResponse = (
  status: number,
  error: EdgeFunctionError['error'],
  message: string,
): Response => json<EdgeFunctionError>({ error, message }, status);

const requireEnv = (name: string): string => {
  const value = Deno.env.get(name);
  if (value === undefined || value === '') {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
};

/** Bypasses RLS. Never return this client's raw results without checking ownership. */
export const createServiceClient = (): SupabaseClient =>
  createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Returns the id of the user whose JWT is in the Authorization header, or null. */
export const authenticatedUserId = async (
  req: Request,
  client: SupabaseClient,
): Promise<string | null> => {
  const header = req.headers.get('Authorization');
  if (header === null || !header.startsWith('Bearer ')) {
    return null;
  }
  const { data, error } = await client.auth.getUser(header.slice('Bearer '.length));
  if (error !== null || data.user === null) {
    return null;
  }
  return data.user.id;
};

type Handler = (req: Request) => Promise<Response>;

/** Handles CORS preflight, rejects non-POST methods, and turns thrown errors into 500s. */
export const servePost = (handler: Handler): void => {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }
    if (req.method !== 'POST') {
      return errorResponse(405, 'invalid_request', 'Use POST.');
    }
    try {
      return await handler(req);
    } catch (err) {
      console.error(err);
      return errorResponse(500, 'internal', 'Something went wrong.');
    }
  });
};
