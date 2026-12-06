export interface PBRTextures {
  albedo: string;
  normal: string;
  roughness: string;
}

export interface Product {
  id: string;
  category_id: string;
  title: string;
  description: string;
  price: number;
  unit_type: 'piece' | 'sqm';
  style_tags: string[];
  dimensions_cm: { width: number; height: number; depth: number };
  model_3d_url: string;
  texture_albedo_url: string;
  texture_normal_url: string;
  texture_roughness_url: string;
  in_stock: boolean;
}

export interface AIBundle {
  id: string;
  title: string;
  style: string;
  total_price: number;
  preview_image_url: string;
  product_ids: string[];
}

export interface RoomScan {
  id: string;
  user_id: string;
  room_name: string;
  area_sqm: number;
  wall_area_sqm: number;
  scan_data: Record<string, any>;
  thumbnail_url: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  avatar_url: string;
  ai_credits: number;
}

export interface Order {
  id: string;
  user_id: string;
  items: Record<string, any>;
  total_amount: number;
  status: 'pending' | 'paid' | 'shipped';
}
