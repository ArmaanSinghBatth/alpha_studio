# Alpha Studio by Ashish — Implementation Plan

## Product direction
Build a premium Mohali fashion storefront for Alpha Studio by Ashish with a cinematic opening, editorial shopping experience, WhatsApp ordering, and an admin-ready catalog. The first release is intentionally useful before product photography is added: it ships with image slots, clear catalog data structures, and a working discovery/purchase flow.

## Design

### Three possible styles
- Quiet luxury editorial — 0.06
- Dark streetwear gallery — 0.07
- Modern Indian atelier — 0.08

**Chosen direction: Quiet luxury editorial.**

**Design movement:** Scandinavian fashion editorial meets modern Indian luxury retail: generous negative space, gallery-like product cards, and restrained high-contrast typography.

**Core principles:** fewer, stronger elements; tactile material cues; clear purchase actions; premium without intimidating pricing.

**Color philosophy:** ink black and warm bone create a fashion-magazine base; a single saffron-orange accent nods to local warmth and makes WhatsApp/shop actions unmistakable.

**Layout paradigm:** asymmetric editorial bands rather than a centered dashboard grid: a large hero statement, offset category rail, and product cards that feel like catalog spreads.

**Signature elements:** thin rule lines, oversized italic serif headlines, and saffron micro-labels used like gallery captions.

**Interaction philosophy:** browsing should feel calm and intentional; hover reveals are subtle, search is immediate, and every product has a direct WhatsApp escape hatch.

**Animation:** the provided 6-second loading film plays once with a soft fade into the store; page entrances use short opacity/translate transitions; avoid noisy motion.

**Typography system:** Georgia/Times-style editorial serif for headlines and a neutral system sans for navigation, metadata, and prices. Uppercase micro-labels use generous tracking.

**Brand essence:** premium wardrobe staples and accessories for style-conscious shoppers in Mohali, Chandigarh, and Panchkula — curated quality at an attainable price. Personality: assured, warm, considered.

**Brand voice:** confident, concise, and locally grounded. Example lines: “The weekly edit, considered.” / “Premium pieces. More wearable prices.”

**Wordmark & logo:** typographic lockup with “ALPHA” in tracked uppercase, “STUDIO” beneath in smaller spacing, and “BY ASHISH” as a saffron rule-side caption. The current interface renders this as a text lockup until the supplied logo is uploaded.

**Signature brand color:** saffron orange `#E86A33`.

## Implementation approach
- React + Tailwind frontend with Wouter routing.
- Supplied `/home/ubuntu/upload/alphaProject.mp4` copied into `client/public/media/alphaProject.mp4` and used by a dismissible one-time loading screen.
- Product catalog represented by a typed seed collection with image slots, categories, brands, sizes, colors, price, availability, and WhatsApp link generation. The UI uses localStorage so the admin prototype can add/remove items immediately; the database schema and server route are prepared for durable catalog persistence.
- Admin surface at `/admin` uses the starter Manus OAuth session and only exposes catalog controls to authenticated users; unauthenticated users are sent through the real login flow.
- Online checkout is represented as a clear “Checkout coming soon” state while WhatsApp ordering is live now, avoiding invented payment credentials.
- Route manifest covers `/`, `/shop`, `/product/:id`, and `/admin`.

## Project structure
- `client/src/pages/Home.tsx`: storefront, loader, hero, filters, catalog, story, store contact.
- `client/src/pages/Admin.tsx`: authenticated catalog management surface.
- `client/src/lib/catalog.ts`: product types, seed collection, local catalog persistence, filter helpers.
- `client/src/App.tsx`: route map and shared providers.
- `client/src/index.css`: visual system and responsive treatment.
- `client/public/media/alphaProject.mp4`: supplied opening film.
- `drizzle/schema.ts`: users plus product table for future durable catalog operations.
- `server/routers.ts`: public catalog and protected admin mutation boundaries.
