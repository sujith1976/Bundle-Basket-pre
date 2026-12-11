# Project memory

## Product intent & audience

- **BundleBasket** — multi-vendor e-commerce site; tagline "Everything you need. One basket."
- Sells individual products plus curated "Smart Baskets" grouped by life-purpose (10 purposes: weekly home shopping, new home, school/college, job interview, first job, travel, festival, wedding, new parent, housewarming) and 15 categories (essentials, home, kitchen, education, office, travel, festivals, wedding, baby, lifestyle, fashion, fitness, books, gifts).
- Audience: everyday shoppers preparing for life events/new beginnings; vendors are a second audience (vendor registration page exists; vendor dashboard is future scope).
- Architecture intentionally frontend-only: local sample data shaped to later swap in Supabase (Postgres, auth, storage, vendor dashboards, multi-vendor orders). No fake payment or auth — auth pages are labelled early-access waitlist; checkout shown as "coming soon".

## Brand personality & voice

- Premium, warm, startup-quality — aspirational but practical; NOT a generic template feel.
- Voice: personal and empowering ("Your needs. Your basket. Your way."), encouraging discovery across everyday and occasion shopping.

## Visual design & UX direction

- Clean white/light-neutral backgrounds; fresh green primary brand color; Sora + Inter typography.
- Rounded product cards, subtle shadows, hover lift effects, smooth animations; real product photography (Pexels).
- Header pattern: logo (shopping basket + bundled products mark), delivery location placeholder, live search with suggestions, login link, wishlist + cart icon counters, categories dropdown, mobile menu.
- Hero: headline, subheading, dual CTAs (Explore Baskets, Start Shopping) over premium shopping imagery.
- Homepage sections: Shop by Purpose cards, Trending, Smart Baskets preview, Weekly Essentials, category grid, Best Sellers, Festival Collections, Featured Vendors, vendor promo band.
- Product card (reusable): image, name, price, discount price, rating, vendor, add-to-cart + wishlist buttons.
- Discovery UI: category/purpose filters, price slider, rating filter, five sort options, mobile filter drawer.
- Cart UX: quantity steppers, subtotal, discount savings shown, free-delivery threshold, friendly empty state.
- Fully responsive desktop/tablet/mobile; loading and empty states throughout.

## Decisions, constraints & rationale

- Stack: Vite + React + TypeScript, Tailwind, React Router, lucide-react only (per `.bolt/prompt` global rules — no extra UI/icon packages).
- `@/` path alias for all project imports (`.bolt/prompt`).
- Reusable component architecture; shared types (CartLine reused across contexts); catalog data separated from UI to ease Supabase migration.
- Cart/wishlist are temporary client-side state (not persisted yet) — honestly labelled, no simulated backend.
- Build passes typecheck; several import-path/shared-export fixes were needed during the initial build — watch for this pattern when adding files.

## Open questions & assumptions

- Cart/wishlist persistence approach (localStorage vs Supabase user records) undecided.
- No real auth, vendor dashboard, admin panel, or payment flow yet — future phases.
- Sample vendors/products are placeholders; vendor onboarding flow beyond the registration form is undefined.
- Delivery location is a placeholder; real geo/logistics behavior unknown.
- Category taxonomy may need expansion (categories "expandable in the future" per original spec).