-- =============================================================================
-- AI credit functions
--
-- Called only by Edge Functions using the service role. Each one runs as a
-- single statement or transaction, so two concurrent requests can never both
-- spend the same last credit.
-- =============================================================================

-- Subtracts one credit and returns the new balance, or NULL when the user has
-- no profile or no credits left.
CREATE FUNCTION public.deduct_ai_credit(p_user_id UUID)
RETURNS INT
LANGUAGE sql
SET search_path = ''
AS $$
  UPDATE public.profiles
  SET ai_credits = ai_credits - 1
  WHERE id = p_user_id AND ai_credits >= 1
  RETURNING ai_credits;
$$;

-- Spends one credit and stores a bundle in the same transaction: if the insert
-- fails, the credit is not spent. The total is computed here from current
-- prices rather than trusted from the caller.
CREATE FUNCTION public.create_ai_bundle(
  p_user_id UUID,
  p_title TEXT,
  p_style TEXT,
  p_product_ids UUID[]
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_credits INT;
  v_found INT;
  v_total NUMERIC;
  v_bundle public.ai_bundles;
BEGIN
  IF p_product_ids IS NULL OR cardinality(p_product_ids) = 0 THEN
    RAISE EXCEPTION 'no_products' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*), coalesce(sum(price), 0)
  INTO v_found, v_total
  FROM public.products
  WHERE id = ANY (p_product_ids) AND in_stock;

  IF v_found <> cardinality(p_product_ids) THEN
    RAISE EXCEPTION 'product_unavailable' USING ERRCODE = 'P0001';
  END IF;

  v_credits := public.deduct_ai_credit(p_user_id);
  IF v_credits IS NULL THEN
    RAISE EXCEPTION 'insufficient_credits' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.ai_bundles (title, style, total_price, product_ids)
  VALUES (p_title, p_style, v_total, p_product_ids)
  RETURNING * INTO v_bundle;

  RETURN jsonb_build_object('bundle', to_jsonb(v_bundle), 'ai_credits', v_credits);
END;
$$;

-- New functions are executable by PUBLIC by default, and Supabase also grants
-- anon/authenticated on the public schema. Lock both down to the service role.
REVOKE EXECUTE ON FUNCTION public.deduct_ai_credit(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_ai_bundle(UUID, TEXT, TEXT, UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.deduct_ai_credit(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_ai_bundle(UUID, TEXT, TEXT, UUID[]) TO service_role;
