# Alpha Studio by Ashish

React / Vite / Express / tRPC storefront powered by **Supabase** (Auth, PostgreSQL, and Storage).

- `pnpm dev`: development server; honors `PORT` (default `3000`).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm check` / `pnpm test`: TypeScript check and Vitest suite.

## Supabase Setup

1. Create a Supabase project and copy your **Project URL**, **Anon Key**, and **Service Role Key** into `.env` (see `.env.example`).
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase **SQL Editor** to create the `orders` and `products` tables, RLS policies, and `product-images` storage bucket.
3. In **Authentication → Users**, create your admin user (matching `ALPHA_ADMIN_EMAIL`, or set `app_metadata.role = "admin"`).
4. Start the app with `pnpm dev` and sign in at `/admin`.
