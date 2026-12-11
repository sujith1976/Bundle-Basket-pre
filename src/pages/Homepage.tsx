import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  ShoppingBasket,
  Gift,
  Sparkles,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import type { Category, Purpose, SmartBasket, Vendor } from '@/types';
import { ProductRow, BasketCard, SectionHeader } from '@/components/shared';
import { useCatalog } from '@/store/CatalogContext';

interface OutletCtx {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
}

const heroImg =
  'https://images.pexels.com/photos/7879965/pexels-photo-7879965.jpeg?auto=compress&cs=tinysrgb&w=1200';

export function Homepage() {
  const { setSearchQuery } = useOutletContext<OutletCtx>();
  const { categories, purposes, products, smartBaskets, vendors } = useCatalog();
  const featuredBasket = smartBaskets.find((basket) => basket.name === 'Weekly Home Basket');

  return (
    <div>
      <Hero featuredBasket={featuredBasket} />
      <PurposeStrip purposes={purposes.slice(0, 10)} />
      <ProductRow
        id="trending"
        eyebrow="Hot right now"
        title="Trending Products"
        subtitle="What everyone is adding to their basket this week."
        linkTo="/shop"
        linkLabel="Shop all"
        items={products.filter((p) => p.trending)}
        background="bg-white"
      />
      <SmartBasketsSection baskets={smartBaskets.slice(0, 5)} />
      <ProductRow
        id="weekly"
        eyebrow="Restock day"
        title="Weekly Essentials"
        subtitle="Fresh produce and pantry staples, delivered on your schedule."
        linkTo="/collection/weekly-essentials"
        linkLabel="See all"
        items={products.filter((p) => p.weeklyEssential)}
        background="bg-ink-50/60"
      />
      <CategoryGrid categories={categories} />
      <ProductRow
        id="bestsellers"
        eyebrow="Community favourites"
        title="Best Sellers"
        subtitle="Tried, tested and loved by thousands of households."
        linkTo="/shop"
        linkLabel="Shop all"
        items={products.filter((p) => p.bestSeller)}
        background="bg-white"
      />
      <ProductRow
        id="festival"
        eyebrow="Season's cheer"
        title="Festival Collections"
        subtitle="Diyas, lights and decor to make every celebration glow."
        linkTo="/collection/festivals"
        linkLabel="Explore"
        items={products.filter((p) => p.festival)}
        background="bg-gradient-to-b from-amber-50/70 to-white"
      />
      <VendorStrip vendors={vendors} />
      <PromoBand />
    </div>
  );
}

function Hero({ featuredBasket }: { featuredBasket?: SmartBasket }) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-brand-50 via-white to-emerald-50">
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-amber-100/50 blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 lg:grid-cols-2 lg:py-20">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-brand-700 shadow-sm">
            <Sparkles className="h-3.5 w-3.5" />
            Everything you need. One basket.
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold leading-[1.15] tracking-tight text-ink-900 sm:text-5xl lg:text-6xl">
            Your needs.
            <br />
            Your basket.
            <br />
            <span className="bg-gradient-to-r from-brand-600 to-emerald-500 bg-clip-text text-transparent">
              Your way.
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-500 sm:text-lg">
            Discover everything you need for everyday life, special occasions, and new
            beginnings—all in one place.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/baskets"
              className="group flex items-center gap-2 rounded-2xl bg-brand-600 px-6 py-3.5 text-sm font-bold text-white shadow-hero transition-all hover:bg-brand-700 hover:shadow-xl active:scale-95"
            >
              <ShoppingBasket className="h-4.5 w-4.5" />
              Explore Baskets
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/shop"
              className="rounded-2xl border border-ink-200 bg-white px-6 py-3.5 text-sm font-bold text-ink-800 shadow-sm transition-all hover:border-brand-300 hover:text-brand-700 active:scale-95"
            >
              Start Shopping
            </Link>
          </div>
          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-ink-600">
            <span className="flex items-center gap-2">
              <Truck className="h-4.5 w-4.5 text-brand-600" /> Same-day delivery
            </span>
            <span className="flex items-center gap-2">
              <BadgeCheck className="h-4.5 w-4.5 text-brand-600" /> Verified vendors
            </span>
            <span className="flex items-center gap-2">
              <Star className="h-4.5 w-4.5 fill-amber-400 text-amber-400" /> 4.8 average rating
            </span>
          </div>
        </div>
        <div className="relative animate-fade-up [animation-delay:150ms]">
          <div className="overflow-hidden rounded-[2rem] shadow-hero">
            <img src={heroImg} alt="A basket filled with fresh groceries" className="aspect-[4/3] w-full object-cover" />
          </div>
          {featuredBasket && (
            <div className="absolute -bottom-5 -left-2 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-card backdrop-blur sm:left-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <ShoppingBasket className="h-5.5 w-5.5" />
              </span>
              <span>
                <span className="block text-sm font-bold text-ink-900">{featuredBasket.name}</span>
                <span className="block text-xs text-ink-500">
                  {featuredBasket.items.length} items · curated for you
                </span>
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function PurposeStrip({ purposes: items }: { purposes: Purpose[] }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-14">
      <SectionHeader
        eyebrow="Shop by Purpose"
        title="What are you shopping for?"
        subtitle="Tell us the occasion—we'll build the basket. From weekly restocks to brand-new beginnings."
        linkTo="/purposes"
        linkLabel="All purposes"
      />
      {items.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((p) => (
            <Link
              key={p.id}
              to={`/purpose/${p.id}`}
              className="group relative overflow-hidden rounded-2xl shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
            >
              <img src={p.image} alt={p.name} loading="lazy" className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              <div className={`absolute inset-0 bg-gradient-to-t ${p.accent} opacity-60 mix-blend-multiply transition-opacity group-hover:opacity-45`} />
              <div className="absolute inset-x-0 bottom-0 p-4">
                <h3 className="text-sm font-bold leading-snug text-white drop-shadow">{p.name}</h3>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-white/80">{p.description}</p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 px-6 py-10 text-center text-sm text-ink-500">
          No active shopping purposes are available yet.
        </p>
      )}
    </section>
  );
}

function SmartBasketsSection({ baskets }: { baskets: SmartBasket[] }) {
  return (
    <section className="bg-gradient-to-b from-brand-50/80 to-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
        <SectionHeader
          eyebrow="Smart Baskets"
          title="Ready-made baskets for real life"
          subtitle="Curated bundles with everything you need—review, tweak, and check out in one go."
          linkTo="/baskets"
          linkLabel="All baskets"
        />
        {baskets.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {baskets.map((b) => (
              <BasketCard key={b.id} basket={b} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-ink-200 bg-white/70 px-6 py-10 text-center text-sm text-ink-500">
            No published Smart Baskets are available yet.
          </p>
        )}
      </div>
    </section>
  );
}

function CategoryGrid({ categories: items }: { categories: Category[] }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
      <SectionHeader
        eyebrow="Shop by Category"
        title="Browse every aisle"
        subtitle="Fifteen categories covering life at home, work, study and play."
        linkTo="/categories"
        linkLabel="All categories"
      />
      {items.length > 0 ? (
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-5">
          {items.map((c) => (
            <Link
              key={c.id}
              to={`/category/${c.id}`}
              className="group flex flex-col items-center overflow-hidden rounded-2xl border border-ink-100 bg-white p-4 text-center shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-card-hover"
            >
              <span className="block h-16 w-16 overflow-hidden rounded-full border-2 border-brand-100 shadow-inner sm:h-20 sm:w-20">
                <img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
              </span>
              <span className="mt-3 text-xs font-semibold leading-snug text-ink-800 transition-colors group-hover:text-brand-700 sm:text-sm">
                {c.name}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 px-6 py-10 text-center text-sm text-ink-500">
          No active categories are available yet.
        </p>
      )}
    </section>
  );
}

function VendorStrip({ vendors }: { vendors: Vendor[] }) {
  return (
    <section className="bg-ink-50/60">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
        <SectionHeader
          eyebrow="Our Sellers"
          title="Featured Vendors"
          subtitle="Independent shops and brands we've verified for quality and service."
          linkTo="/vendor"
          linkLabel="Become a vendor"
        />
        {vendors.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {vendors.slice(0, 6).map((v) => (
              <div
                key={v.id}
                className="group flex items-center gap-4 rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover"
              >
                <img src={v.image} alt={v.name} loading="lazy" className="h-16 w-16 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 text-sm font-bold text-ink-900">
                    {v.name}
                    <BadgeCheck className="h-4 w-4 shrink-0 text-brand-600" />
                  </p>
                  <p className="truncate text-xs text-ink-500">{v.tagline}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-ink-700">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {v.rating.toFixed(1)}
                    <span className="font-normal text-ink-400">· {v.productCount} products · {v.location}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-ink-200 bg-white px-6 py-10 text-center text-sm text-ink-500">
            No approved vendors are available yet.
          </p>
        )}
      </div>
    </section>
  );
}

function PromoBand() {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-4 pt-12">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand-700 via-brand-600 to-emerald-600 px-6 py-12 sm:px-12">
        <div className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-100">
              <Gift className="h-4 w-4" /> Sell with us
            </p>
            <h2 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
              Grow your shop with BundleBasket
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-brand-50/90 sm:text-base">
              Reach thousands of basket-ready shoppers every day. Simple fees, seller tools and
              logistics support built in.
            </p>
          </div>
          <Link
            to="/vendor"
            className="flex shrink-0 items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-brand-800 shadow-lg transition-all hover:bg-brand-50 active:scale-95"
          >
            <Store className="h-4.5 w-4.5" />
            Become a Vendor
          </Link>
        </div>
      </div>
    </section>
  );
}
