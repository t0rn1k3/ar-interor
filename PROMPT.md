# Role & Project Objective
You are a Senior Full-Stack & Mobile Architect building a production-ready **AI & AR Interior Design + E-Commerce Monorepo Platform**.
Users can scan their rooms using a mobile camera (ARCore/ARKit), virtually place 3D furniture (`.glb`) and apply PBR textures (wallpaper, flooring) to walls/floors, generate AI interior redesign bundles, and purchase the linked products directly.

---

# 1. Tech Stack & Monorepo Architecture
Maintain strict separation of concerns using this exact monorepo structure:

- `package.json` — Root workspace configuration (`apps/mobile`, `packages/shared-types`).
- `packages/shared-types/` — Shared TypeScript interfaces (`PBRTextures`, `Product`, `AIBundle`, `RoomScan`, `UserProfile`, `Order`).
- `backend/supabase/`
  - `migrations/001_init.sql` — PostgreSQL schema with Row Level Security (RLS).
  - `seed.sql` — Realistic Scandinavian minimalist seed data.
  - `functions/` — Supabase Edge Functions (AI credit deduction, bundle generation).
- `services/ai-3d-worker/` — Python FastAPI microservice for 2D-to-3D `.glb` generation and room layout analysis.
- `apps/mobile/` — React Native (Expo, TypeScript) mobile application targeting Android (Pixel 8 Pro, API 35, ARCore) and iOS.

---

# 2. UI/UX & Design System (Scandinavian Minimalist)
Strictly follow this visual identity across all mobile screens:
- **Primary Background:** `#F8F7F4` (Warm Off-White / Sand)
- **Surface / Cards:** `#FFFFFF` with subtle borders (`#E8E6E1`) and soft elevation
- **Primary CTA / Accent:** `#4A6B5D` (Deep Sage / Forest Green)
- **Text Primary:** `#1C1C1C` (Charcoal)
- **Text Secondary:** `#6E6D6A` (Muted Stone)
- **Style:** Generous whitespace, rounded corners (`12px`–`16px`), clean sans-serif typography, minimalist icons, floating glassmorphic controls over the AR camera feed.

---

# 3. Database Schema (Supabase PostgreSQL)
All tables must have `UUID` primary keys, `created_at` timestamps, and **RLS enabled**:
1. `profiles` — `id` (references `auth.users`), `full_name`, `avatar_url`, `ai_credits` (INT, default `12`).
2. `categories` — `id`, `name`, `slug` (`wallpaper`, `flooring`, `sofa`, `lighting`, `decor`).
3. `products` — `id`, `category_id`, `title`, `description`, `price` (NUMERIC), `unit_type` (`'piece' | 'sqm'`), `style_tags` (TEXT[]), `dimensions_cm` (JSONB: `{width, height, depth}`), `model_3d_url` (TEXT, `.glb`), `texture_albedo_url`, `texture_normal_url`, `texture_roughness_url`, `in_stock` (BOOLEAN).
4. `ai_bundles` — `id`, `title`, `style`, `total_price`, `preview_image_url`, `product_ids` (UUID[]).
5. `room_scans` — `id`, `user_id`, `room_name`, `area_sqm`, `wall_area_sqm`, `scan_data` (JSONB), `thumbnail_url`.
6. `orders` — `id`, `user_id`, `items` (JSONB), `total_amount`, `status` (`'pending' | 'paid' | 'shipped'`).

---

# 4. Core Mobile App Features (`apps/mobile`)
1. **HomeScreen:** Minimalist header with user's AI Credits badge, category pills, featured Scandinavian products grid, and "Start AR Room Scan" primary CTA (`#4A6B5D`).
2. **ARStudioScreen:** Camera/AR viewport with floating toolbar to toggle between:
   - **3D Furniture Placement** (`.glb` models with scale/rotate controls)
   - **Surface Materials** (Wallpaper & Flooring PBR textures with automatic sqm price calculator)
   - **AI Redesign Trigger** button
3. **AIDesignerBottomSheet:** Interactive bottom sheet where users pick a style (Scandinavian, Japandi, Minimalist), spend 1 AI credit, and receive a curated `AIBundle` with "Add All to Cart".
4. **Cart & Checkout:** Supports both `piece` quantities and `sqm` (square meter) calculations with 10% waste margin for wallpaper/flooring.

---

# 5. Python 3D Microservice (`services/ai-3d-worker`)
- FastAPI app (`main.py`) with `requirements.txt`.
- Endpoints:
  - `GET /health`
  - `POST /generate-3d` (accepts product image URL, returns task status and `.glb` output URL stub).

---

# 6. Coding Standards & Rules
- Use **strict TypeScript** — no `any` types.
- Write complete, runnable code — **never** leave `// TODO` or truncated placeholders.
- Keep components modular (`src/components/`, `src/screens/`, `src/theme/`, `src/services/`).
- Every file must be properly typed using `packages/shared-types`.

---

# 7. Immediate First Task (Execute Step-by-Step)
Do not try to build the entire app in one response. Start with **Phase 1**:
1. Create the root `package.json` with workspace definitions.
2. Create `packages/shared-types/index.ts` with all TypeScript interfaces.
3. Create `backend/supabase/migrations/001_init.sql` with all tables and RLS policies.
4. Create `backend/supabase/seed.sql` with 5 Scandinavian products (sage wallpaper, oak flooring, minimalist sofa, pendant lamp, wool rug) and 1 AI Bundle.
5. Create `services/ai-3d-worker/main.py` and `services/ai-3d-worker/requirements.txt`.

Confirm when Phase 1 is complete so we can proceed to Phase 2 (Expo Mobile App UI & Theme).