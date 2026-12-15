// Shared domain types. These mirror the tables in
// backend/supabase/migrations/001_init.sql — keep the two in sync.
// Columns that are nullable in the database are typed `| null` here.

export type UnitType = 'piece' | 'sqm';

export type OrderStatus = 'pending' | 'paid' | 'shipped';

export type CategorySlug = 'wallpaper' | 'flooring' | 'sofa' | 'lighting' | 'decor';

/** Any JSON-serializable value, as stored in a JSONB column. */
export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json };

export interface PBRTextures {
  albedo: string;
  normal: string;
  roughness: string;
}

export interface DimensionsCm {
  width: number;
  height: number;
  depth: number;
}

export interface Category {
  id: string;
  name: string;
  slug: CategorySlug;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string;
  title: string;
  description: string | null;
  price: number;
  unit_type: UnitType;
  style_tags: string[];
  dimensions_cm: DimensionsCm | null;
  model_3d_url: string | null;
  texture_albedo_url: string | null;
  texture_normal_url: string | null;
  texture_roughness_url: string | null;
  in_stock: boolean;
  created_at: string;
}

export interface AIBundle {
  id: string;
  title: string;
  style: string;
  total_price: number;
  preview_image_url: string | null;
  product_ids: string[];
  created_at: string;
}

export type DesignStyle = 'scandinavian' | 'japandi' | 'minimalist';

/** Response of the `deduct-credit` Edge Function. */
export interface DeductCreditResponse {
  ai_credits: number;
}

/** Request body of the `generate-bundle` Edge Function. */
export interface GenerateBundleRequest {
  style: DesignStyle;
}

/** Response of the `generate-bundle` Edge Function. */
export interface GenerateBundleResponse {
  bundle: AIBundle;
  /** Balance after the credit for this bundle was spent. */
  ai_credits: number;
}

/** Error body returned by every Edge Function on a non-2xx status. */
export interface EdgeFunctionError {
  error: 'unauthorized' | 'invalid_request' | 'insufficient_credits' | 'no_products' | 'internal';
  message: string;
}

export interface RoomScan {
  id: string;
  user_id: string;
  room_name: string;
  area_sqm: number;
  wall_area_sqm: number;
  scan_data: { [key: string]: Json } | null;
  thumbnail_url: string | null;
  created_at: string;
}

export interface WallSize {
  width_m: number;
  height_m: number;
  area_sqm: number;
}

export interface FloorSize {
  width_m: number;
  length_m: number;
  area_sqm: number;
}

/**
 * Room sizes estimated from a video by the AI worker. Mirrors `RoomMeasurement`
 * in services/ai-3d-worker/main.py — keep the two in sync. Areas are raw: the
 * app adds the waste margin when it quotes and bills.
 */
export interface RoomMeasurement {
  walls: WallSize[];
  wall_area_sqm: number;
  floor: FloorSize;
  ceiling_height_m: number;
}

export type MeasureRoomStatus = 'processing' | 'completed' | 'failed';

/** Response of the AI worker's `POST /measure-room` and `GET /measure-room/{job_id}`. */
export interface MeasureRoomJob {
  job_id: string;
  status: MeasureRoomStatus;
  /** Set once `status` is `completed`. */
  result: RoomMeasurement | null;
  /** Set once `status` is `failed`; safe to show to the user. */
  error: string | null;
}

/** Columns the client sends when saving a scan; the database fills in the rest. */
export type NewRoomScan = Pick<RoomScan, 'room_name' | 'area_sqm' | 'wall_area_sqm' | 'scan_data'>;

export interface UserProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  ai_credits: number;
  created_at: string;
}

/** One line of an order, as stored in the `orders.items` JSONB array. */
export interface OrderItem {
  product_id: string;
  title: string;
  unit_type: UnitType;
  /** Number of pieces, or square meters for `sqm` products. */
  quantity: number;
  unit_price: number;
}

export interface Order {
  id: string;
  user_id: string;
  items: OrderItem[];
  total_amount: number;
  status: OrderStatus;
  created_at: string;
}
