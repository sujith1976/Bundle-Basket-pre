import { useMemo, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { ChevronDown, SlidersHorizontal, X, Search } from 'lucide-react';
import type { Product } from '@/types';
import { ProductCard, SkeletonGrid, EmptyState, SectionHeader } from '@/components/shared';
import { useCatalog } from '@/store/CatalogContext';

interface OutletCtx {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
}

type SortKey = 'popular' | 'price-asc' | 'price-desc' | 'rating' | 'discount';

const sortOptions: { key: SortKey; label: string }[] = [
  { key: 'popular', label: 'Most Popular' },
  { key: 'price-asc', label: 'Price: Low to High' },
  { key: 'price-desc', label: 'Price: High to Low' },
  { key: 'rating', label: 'Highest Rated' },
  { key: 'discount', label: 'Biggest Discount' },
];

interface ProductBrowserProps {
  heading: string;
  subtitle: string;
  source: Product[];
  lockedCategoryId?: string;
  lockedPurposeId?: string;
}

export function ProductBrowser({ heading, subtitle, source, lockedCategoryId, lockedPurposeId }: ProductBrowserProps) {
  const { searchQuery, setSearchQuery } = useOutletContext<OutletCtx>();
  const { categories, purposes } = useCatalog();
  const [sort, setSort] = useState<SortKey>('popular');
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedPurposes, setSelectedPurposes] = useState<string[]>([]);
  const [minRating, setMinRating] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const priceCeiling = useMemo(
    () => Math.max(1000, Math.ceil(Math.max(...source.map((p) => p.price), 0) / 500) * 500),
    [source],
  );
  const effectiveMax = maxPrice || priceCeiling;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = source.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.tags.some((t) => t.includes(q))) return false;
      if (p.price > effectiveMax) return false;
      if (lockedCategoryId && !productHasCategory(p, lockedCategoryId)) return false;
      if (!lockedCategoryId && selectedCategories.length && !selectedCategories.some((id) => productHasCategory(p, id))) return false;
      if (lockedPurposeId && !productHasPurpose(p, lockedPurposeId)) return false;
      if (!lockedPurposeId && selectedPurposes.length && !selectedPurposes.some((id) => productHasPurpose(p, id))) return false;
      if (minRating && p.rating < minRating) return false;
      return true;
    });
    switch (sort) {
      case 'price-asc': list = [...list].sort((a, b) => a.price - b.price); break;
      case 'price-desc': list = [...list].sort((a, b) => b.price - a.price); break;
      case 'rating': list = [...list].sort((a, b) => b.rating - a.rating); break;
      case 'discount':
        list = [...list].sort(
          (a, b) => (b.originalPrice - b.price) / b.originalPrice - (a.originalPrice - a.price) / a.originalPrice,
        );
        break;
      default: list = [...list].sort((a, b) => b.reviewCount - a.reviewCount);
    }
    return list;
  }, [source, searchQuery, effectiveMax, selectedCategories, selectedPurposes, lockedCategoryId, lockedPurposeId, minRating, sort]);

  const toggleCat = (id: string) => {
    if (lockedCategoryId) return;
    setSelectedCategories((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };
  const togglePurpose = (id: string) => {
    if (lockedPurposeId) return;
    setSelectedPurposes((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const activeFilters =
    (maxPrice > 0 ? 1 : 0) +
    (lockedCategoryId ? 1 : selectedCategories.length) +
    (lockedPurposeId ? 1 : selectedPurposes.length) +
    (minRating ? 1 : 0);

  const filterPanel = (
    <div className="space-y-6">
      {!lockedCategoryId && (
        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-ink-500">Category</h4>
          <div className="max-h-52 space-y-1 overflow-y-auto pr-1">
            {categories.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-ink-700 hover:bg-ink-50">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(c.id)}
                  onChange={() => toggleCat(c.id)}
                  className="h-4 w-4 rounded border-ink-300 text-brand-600 accent-brand-600"
                />
                {c.name}
              </label>
            ))}
          </div>
        </div>
      )}
      {!lockedPurposeId && (
        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-ink-500">Purpose</h4>
          <div className="space-y-1">
            {purposes.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-ink-700 hover:bg-ink-50">
                <input
                  type="checkbox"
                  checked={selectedPurposes.includes(p.id)}
                  onChange={() => togglePurpose(p.id)}
                  className="h-4 w-4 rounded border-ink-300 text-brand-600 accent-brand-600"
                />
                {p.name}
              </label>
            ))}
          </div>
        </div>
      )}
      <div>
        <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-ink-500">Price</h4>
        <input
          type="range"
          min={100}
          max={priceCeiling}
          step={100}
          value={effectiveMax}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-brand-600"
        />
        <p className="mt-1 text-sm font-semibold text-ink-700">Up to ₹{effectiveMax.toLocaleString('en-IN')}</p>
      </div>
      <div>
        <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-ink-500">Rating</h4>
        <div className="flex flex-wrap gap-2">
          {[0, 4, 4.5, 4.8].map((r) => (
            <button
              key={r}
              onClick={() => setMinRating(r)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                minRating === r ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-brand-100'
              }`}
            >
              {r === 0 ? 'Any' : `${r}+`}
            </button>
          ))}
        </div>
      </div>
      {activeFilters > 0 && (
        <button
          onClick={() => {
            setMaxPrice(0);
            setSelectedCategories([]);
            setSelectedPurposes([]);
            setMinRating(0);
          }}
          className="w-full rounded-xl border border-ink-200 py-2.5 text-sm font-semibold text-ink-600 transition-colors hover:border-rose-300 hover:text-rose-600"
        >
          Clear all filters ({activeFilters})
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <SectionHeader title={heading} subtitle={subtitle} />
      <div className="flex gap-8">
        {/* Desktop filters */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-44 rounded-2xl border border-ink-100 bg-white p-5 shadow-card">{filterPanel}</div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Toolbar */}
          <div className="mb-6 flex items-center justify-between gap-3">
            <p className="text-sm text-ink-500">
              <span className="font-bold text-ink-900">{filtered.length}</span> products
              {searchQuery.trim() && (
                <span className="hidden sm:inline"> for “{searchQuery.trim()}”</span>
              )}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setFiltersOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm font-semibold text-ink-700 lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
                {activeFilters > 0 && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[10px] text-white">
                    {activeFilters}
                  </span>
                )}
              </button>
              <div className="relative">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="appearance-none rounded-xl border border-ink-200 bg-white py-2 pl-4 pr-9 text-sm font-semibold text-ink-700 outline-none transition-colors hover:border-brand-300 focus:border-brand-400"
                >
                  {sortOptions.map((o) => (
                    <option key={o.key} value={o.key}>{o.label}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title={source.length === 0 ? 'No products available yet' : 'No products found'}
              text={source.length === 0
                ? 'There are no published products in this collection right now.'
                : 'Try adjusting your search or clearing some filters to see more results.'}
              action={
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setMaxPrice(0);
                    setSelectedCategories([]);
                    setSelectedPurposes([]);
                    setMinRating(0);
                  }}
                  className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-700"
                >
                  Reset search & filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {filtered.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {filtersOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-ink-900/50 animate-fade-in" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-[85%] max-w-sm overflow-y-auto bg-white p-5 shadow-2xl animate-slide-up">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink-900">Filters</h3>
              <button onClick={() => setFiltersOpen(false)} className="rounded-lg p-2 text-ink-500 hover:bg-ink-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterPanel}
            <button
              onClick={() => setFiltersOpen(false)}
              className="mt-6 w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white"
            >
              Show {filtered.length} products
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ShopAllPage() {
  const { products } = useCatalog();

  return (
    <ProductBrowser
      heading="Shop All"
      subtitle="Every product from every verified vendor, in one scroll."
      source={products}
    />
  );
}

export function CategoryPage() {
  const { categoryId } = useParams();
  const { categoriesById, products } = useCatalog();
  const category = categoryId ? categoriesById.get(categoryId) : undefined;
  if (!category) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <EmptyState
          icon={Search}
          title="Category not found"
          text="The category you're looking for doesn't exist. Browse all categories instead."
          action={<Link to="/categories" className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white">All categories</Link>}
        />
      </div>
    );
  }
  return (
    <div>
      <div className="relative overflow-hidden bg-ink-900">
        <img src={category.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:py-20">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-300">Category</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">{category.name}</h1>
          <p className="mt-2 max-w-xl text-sm text-ink-200 sm:text-base">{category.description}</p>
        </div>
      </div>
      <ProductBrowser
        heading={`Browse ${category.name}`}
        subtitle={category.description}
        source={products.filter((product) => productHasCategory(product, category.id))}
        lockedCategoryId={category.id}
      />
    </div>
  );
}

export function PurposePage() {
  const { purposeId } = useParams();
  const { purposesById, products } = useCatalog();
  const purpose = purposeId ? purposesById.get(purposeId) : undefined;
  if (!purpose) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <EmptyState
          icon={Search}
          title="Purpose not found"
          text="The collection you're looking for doesn't exist."
          action={<Link to="/purposes" className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white">All purposes</Link>}
        />
      </div>
    );
  }
  return (
    <div>
      <div className="relative overflow-hidden">
        <img src={purpose.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className={`absolute inset-0 bg-gradient-to-r ${purpose.accent} opacity-70`} />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:py-20">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/80">Shop by Purpose</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">{purpose.name}</h1>
          <p className="mt-2 max-w-xl text-sm text-white/85 sm:text-base">{purpose.description}</p>
        </div>
      </div>
      <ProductBrowser
        heading={`Everything for: ${purpose.name}`}
        subtitle="Handpicked products that fit this moment perfectly."
        source={products.filter((product) => productHasPurpose(product, purpose.id))}
        lockedPurposeId={purpose.id}
      />
    </div>
  );
}

export function CategoriesPage() {
  const { categories, products } = useCatalog();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <SectionHeader
        title="All Categories"
        subtitle="Fifteen aisles, thousands of moments covered. More coming as vendors join."
      />
      {categories.length > 0 ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => {
          const count = products.filter((product) => productHasCategory(product, c.id)).length;
          return (
            <Link
              key={c.id}
              to={`/category/${c.id}`}
              className="group flex items-center gap-4 overflow-hidden rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-card-hover"
            >
              <img src={c.image} alt={c.name} loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
              <div>
                <h3 className="font-display text-base font-bold text-ink-900 transition-colors group-hover:text-brand-700">{c.name}</h3>
                <p className="mt-0.5 text-sm text-ink-500">{c.description}</p>
                <p className="mt-1.5 text-xs font-semibold text-brand-600">{count} products</p>
              </div>
            </Link>
          );
        })}
      </div> : <EmptyState icon={Search} title="No active categories" text="Categories will appear here when they are available." />}
    </div>
  );
}

export function PurposesPage() {
  const { purposes } = useCatalog();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <SectionHeader
        title="Shop by Purpose"
        subtitle="Whatever the moment, we've got a basket (and a checklist) for it."
      />
      {purposes.length > 0 ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {purposes.map((p) => (
          <Link
            key={p.id}
            to={`/purpose/${p.id}`}
            className="group relative overflow-hidden rounded-2xl shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
          >
            <img src={p.image} alt={p.name} loading="lazy" className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            <div className={`absolute inset-0 bg-gradient-to-t ${p.accent} opacity-60 mix-blend-multiply`} />
            <div className="absolute inset-x-0 bottom-0 p-4">
              <h3 className="text-sm font-bold leading-snug text-white drop-shadow">{p.name}</h3>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-white/80">{p.description}</p>
            </div>
          </Link>
        ))}
      </div> : <EmptyState icon={Search} title="No active purposes" text="Shopping purposes will appear here when they are available." />}
    </div>
  );
}

function productHasCategory(product: Product, categoryId: string): boolean {
  return product.categoryIds?.includes(categoryId) ?? product.categoryId === categoryId;
}

function productHasPurpose(product: Product, purposeId: string): boolean {
  return product.purposeIds?.includes(purposeId) ?? product.purposeId === purposeId;
}
