# BundleBasket

BundleBasket is a purpose-led shopping storefront designed to make everyday and occasion-based shopping easier. It organizes products around customer needs and pairs the catalogue with ready-made Smart Baskets.

The current application includes a Supabase-backed catalogue, customer authentication, account-specific cart and wishlist persistence, and customer delivery-address management. Checkout, payments, orders, vendor dashboards, and admin tools are not implemented.

## Implemented Features

- Product browsing, search, categories, and shopping purposes.
- Supabase catalogue queries for active categories and purposes, approved vendors, published products, product relationships, and published Smart Baskets.
- Smart Basket detail pages with stock-aware bulk-add and feedback for unavailable products.
- Customer email/password signup and login, logout, session restoration, and account display-name updates using Supabase Auth metadata.
- Customer-specific cart and wishlist persistence protected by PostgreSQL Row Level Security (RLS), after the shopping-data migration has been applied.
- Customer address listing, add/edit/delete actions, default-address selection, and user-scoped RLS, after the customer-address migration has been applied.
- Guest cart and wishlist items are merged into the signed-in customer’s saved data when possible. Guest state and pending synchronization operations are held in browser memory and are not durable across a page reload or tab close.

Vendor registration is currently a frontend-only form; submissions are not stored.

## Technology Stack

- React 18 and TypeScript
- Vite
- Tailwind CSS
- Supabase JavaScript client
- Supabase Auth
- Supabase PostgreSQL and RLS

## Project Structure

```text
src/
  components/   Shared UI, navigation, layout, product cards, and catalogue boundary
  data/         Original static sample catalogue definitions; not used as a Supabase fallback
  lib/          Reusable Supabase client
  pages/        Homepage, browsing, product, basket, cart, account, and informational pages
  services/     Supabase catalogue, cart/wishlist, and customer-address services
  store/        Auth, catalogue, cart, and wishlist React context providers
  types/        Application models and Supabase database typings
supabase/
  migrations/   Catalogue, customer shopping-data, and customer-address migrations
  seed.sql      Initial catalogue seed data
```

The active catalogue is loaded through `src/services/catalogService.ts`. The reusable Supabase client is in `src/lib/supabase.ts`; authentication state is managed in `src/store/AuthContext.tsx`; shopping state and synchronization are managed in `src/store/ShopContext.tsx`.

## Installation and Local Development

### Requirements

- Node.js and npm
- A Supabase project for catalogue and authenticated shopping-data features

### Set up the project

```sh
git clone https://github.com/sujith1976/Bundle-Basket-pre.git
cd Bundle-Basket-pre
npm install
```

Create a `.env.local` file in the project root:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Replace the placeholders with the project URL and publishable key from your Supabase project. `.env.local` is ignored by Git. Never put a service-role key or other privileged secret in frontend environment variables.

Start the development server:

```sh
npm run dev
```

## Supabase Setup

For a new Supabase project, complete these steps in order:

1. Create a Supabase project and configure the local environment variables above.
2. In the Supabase SQL Editor, apply `supabase/migrations/20261211130000_create_catalog_foundation.sql`.
3. Run `supabase/seed.sql` to insert the initial catalogue data.
4. Apply `supabase/migrations/20261211150000_create_customer_shopping_data.sql` to create the customer cart and wishlist tables and their RLS policies.
5. Apply `supabase/migrations/20261211170000_create_customer_addresses.sql` to create customer addresses and their RLS policies.
6. In Supabase Auth settings, enable the email/password provider. Configure the Site URL and email confirmation behavior for your development and production environments.

Apply migrations only once, in order. The migrations enable RLS and define the policies required by the storefront; keep RLS enabled and review policies whenever database access changes. The frontend uses the publishable key and does not bypass RLS. Cart rows are subject to stock checks but do not reserve inventory; stock must be revalidated by any future checkout flow.

## Commands

```sh
npm install
npm run dev
npm run typecheck
npm run build
git diff --check
```

## Current Status and Roadmap

### Implemented

- Supabase-backed catalogue, categories, purposes, vendors, product relationships, and Smart Baskets.
- Customer authentication and account display-name management.
- Account-specific persistent cart and wishlist, with RLS and stock-aware cart validation.
- Account address management with a database-enforced single default address per customer.
- Existing product browsing and shopping interfaces.

### Planned

- Checkout, payment integration, order management, and order tracking.
- Vendor onboarding workflows and vendor dashboards.
- Admin dashboard.
- Catalogue enrichment and production vendor/product management.
- Delivery and inventory management.

These roadmap items are not currently functional features.
