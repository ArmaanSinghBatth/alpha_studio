# Alpha Studio by Ashish — IDE setup and hosting guide

This project is a React/Vite storefront with an Express server, tRPC, Drizzle, and a production Node entry point. The main commands are already defined in `package.json`.

## 1. Download the project into your IDE

### Option A — Clone with Git

1. Install **Git**, **Node.js 22 or newer**, and **pnpm 10** on your computer.
2. Open VS Code, Cursor, WebStorm, or another IDE.
3. Open the IDE terminal and run:

```bash
git clone <REPOSITORY_URL> alpha-studio
cd alpha-studio
corepack enable
corepack prepare pnpm@10.18.0 --activate
pnpm install
```

Replace `<REPOSITORY_URL>` with the repository URL shown by your Git provider. If you have access to the existing checkout, the exact URL can be copied with:

```bash
git remote -v
```

### Option B — Download a ZIP

1. Open the project repository in your Git provider.
2. Choose **Code → Download ZIP**.
3. Extract the ZIP.
4. Open the extracted `alpha-studio` folder in your IDE.
5. Open the integrated terminal in that folder and run:

```bash
corepack enable
corepack prepare pnpm@10.18.0 --activate
pnpm install
```

Do not open only the `client` folder. The server, database configuration, media files, and root `package.json` are required.

## 2. Run it locally

From the project root:

```bash
pnpm dev
```

The development server normally runs at:

```text
http://localhost:3000
```

To use another port:

```bash
PORT=4000 pnpm dev
```

On Windows PowerShell:

```powershell
$env:PORT=4000
pnpm dev
```

Useful checks:

```bash
pnpm check       # TypeScript validation
pnpm build       # Production client and server build
pnpm test        # Application tests, if present
```

## 3. Environment variables

Create a `.env` file in the project root for local development (see `.env.example`). Never commit this file.

```dotenv
NODE_ENV=development
PORT=3000

SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

ALPHA_ADMIN_EMAIL=ashish@alpha.std
```

Before running in production, execute [`supabase/schema.sql`](supabase/schema.sql) in your Supabase SQL Editor and create the admin user under **Authentication → Users**. Use the real values supplied by Supabase. Do not place `SUPABASE_SERVICE_ROLE_KEY` in React files, `VITE_*` variables, `client/public`, or the Git repository.

## 4. Production build and local production test

Build the frontend and bundled server:

```bash
pnpm build
```

Start the production server:

```bash
NODE_ENV=production pnpm start
```

Then open `http://localhost:3000`. The production server serves the built frontend from `dist/public` and runs the bundled server from `dist/index.js`.

## 5. Recommended hosting options

This application needs a Node server because it includes Express routes, admin authentication, and online-order endpoints. Use a Node/Docker host rather than a static-only host unless you split the API into a separate service.

Suitable providers include Render, Railway, Fly.io, a VPS, or another host that can run Node 22 or Docker.

### Node deployment settings

Use these settings in a managed Node service:

```text
Build command: pnpm install --frozen-lockfile && pnpm build
Start command: pnpm start
Node version: 22 or newer
Port: use the provider's PORT value; the app reads PORT automatically
```

Add the environment variables from the previous section in the host's private environment-variable settings.

### Docker deployment

The repository already contains a `Dockerfile`.

Build the image:

```bash
docker build -t alpha-studio .
```

Run it locally:

```bash
docker run --name alpha-studio \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e PORT=3000 \
  -e SUPABASE_URL='https://your-project-ref.supabase.co' \
  -e SUPABASE_ANON_KEY='your-supabase-anon-key' \
  -e SUPABASE_SERVICE_ROLE_KEY='your-supabase-service-role-key' \
  -e ALPHA_ADMIN_EMAIL='ashish@alpha.std' \
  alpha-studio
```

Open `http://localhost:3000` to test the container.

For a VPS, install Docker, copy the repository to the server, build the image, run it behind an HTTPS reverse proxy such as Caddy or Nginx, and point your domain DNS record to the server. Keep port 3000 private behind the reverse proxy.

## 6. Domain and HTTPS checklist

1. Deploy the Node service and confirm its temporary URL works.
2. Add an `A` or `CNAME` DNS record for your domain.
3. Configure the hosting provider's custom domain feature.
4. Enable HTTPS. Render, Railway, Fly.io, and Caddy can provision TLS certificates.
5. Test:
   - `/`
   - `/admin`
   - `/category/shirts`
   - Product quick view and checkout
   - Admin login
   - Online order submission
   - WhatsApp ordering
   - Loading video and hero image

## 7. Data persistence (Supabase + local fallback)

Orders and products are backed by Supabase (`orders` and `products` tables in `supabase/schema.sql`). If Supabase is not configured yet, the storefront still renders the curated catalog using browser `localStorage` fallback until Supabase credentials and schema are in place.

## 8. Updating the hosted website

After making changes in your IDE:

```bash
git add .
git commit -m "Describe the change"
git push origin main
```

If the host is connected to the repository, it should build and redeploy automatically. Otherwise, pull the changes on the server and rebuild:

```bash
git pull origin main
pnpm install --frozen-lockfile
pnpm build
sudo systemctl restart alpha-studio
```

The exact restart command depends on whether the service is managed by Docker, systemd, PM2, or the hosting provider.

## 9. Admin access

Open:

```text
https://your-domain.example/admin
```

Use the Supabase Auth email and password matching `ALPHA_ADMIN_EMAIL` (or a Supabase user with `app_metadata.role = "admin"`). Customers do not need accounts to browse or place orders.
