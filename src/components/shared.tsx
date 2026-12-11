import { Link } from 'react-router-dom';
import { ArrowRight, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Product, SmartBasket } from '@/types';
import { ProductCard, formatINR } from '@/components/ProductCard';
import { useCatalog } from '@/store/CatalogContext';
import { getSmartBasketTotals } from '@/services/catalogService';

export { ProductCard, formatINR };

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  linkTo?: string;
  linkLabel?: string;
}

export function SectionHeader({ eyebrow, title, subtitle, linkTo, linkLabel }: SectionHeaderProps) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.2em] text-brand-600">{eyebrow}</p>
        )}
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-2 text-sm leading-relaxed text-ink-500 sm:text-base">{subtitle}</p>}
      </div>
      {linkTo && (
        <Link
          to={linkTo}
          className="group flex items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-4 py-2 text-sm font-semibold text-ink-700 transition-all hover:border-brand-300 hover:text-brand-700"
        >
          {linkLabel ?? 'View all'}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

interface ProductRowProps {
  id: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  linkTo?: string;
  linkLabel?: string;
  items: Product[];
  background?: string;
}

export function ProductRow({ id, eyebrow, title, subtitle, linkTo, linkLabel, items, background }: ProductRowProps) {
  return (
    <section id={id} className={background ? background : ''}>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
        <SectionHeader eyebrow={eyebrow} title={title} subtitle={subtitle} linkTo={linkTo} linkLabel={linkLabel} />
        {items.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {items.slice(0, 10).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 px-6 py-10 text-center text-sm text-ink-500">
            No products are available in this collection yet.
          </p>
        )}
      </div>
    </section>
  );
}

interface BasketCardProps {
  basket: SmartBasket;
}

export function BasketCard({ basket }: BasketCardProps) {
  const { productsById } = useCatalog();
  const preview = basket.items
    .map((item) => productsById.get(item.productId))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 4);
  const { price, originalPrice: original } = getSmartBasketTotals(basket, productsById);
  const discount = original > 0 ? Math.round(((original - price) / original) * 100) : 0;

  return (
    <Link
      to={`/basket/${basket.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <img src={basket.image} alt={basket.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900/60 via-transparent to-transparent" />
        <div className="absolute bottom-3 left-3 right-3">
          <span className="inline-block rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-brand-700">
            {basket.items.length} items bundled
          </span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-base font-bold text-ink-900 transition-colors group-hover:text-brand-700">
          {basket.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-ink-500">{basket.description}</p>
        <div className="mt-4 flex items-center -space-x-2">
          {preview.map((p) => (
            <img key={p.id} src={p.image} alt="" className="h-10 w-10 rounded-full border-2 border-white object-cover shadow-sm" />
          ))}
          {basket.items.length > 4 && (
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-brand-600 text-[10px] font-bold text-white shadow-sm">
              +{basket.items.length - 4}
            </span>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-ink-100 pt-4">
          <div>
            <span className="text-lg font-bold text-ink-900">{formatINR(price)}</span>
            {original > price && (
              <span className="ml-2 text-xs text-ink-400 line-through">{formatINR(original)}</span>
            )}
          </div>
          {discount > 0 && (
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
              Save {discount}%
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function RatingStars({ rating, count }: { rating: number; count?: number }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="flex items-center gap-0.5 rounded-md bg-brand-50 px-1.5 py-0.5 text-xs font-bold text-ink-800">
        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
        {rating.toFixed(1)}
      </span>
      {count !== undefined && <span className="text-xs text-ink-400">{count.toLocaleString('en-IN')} reviews</span>}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: typeof Star; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 px-6 py-16 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-ink-300 shadow-card">
        <Icon className="h-8 w-8" />
      </span>
      <h3 className="mt-5 font-display text-lg font-bold text-ink-900">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-ink-500">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function SkeletonGrid({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
          <div className="aspect-square animate-pulse bg-ink-100" />
          <div className="space-y-2 p-4">
            <div className="h-3 w-1/3 animate-pulse rounded bg-ink-100" />
            <div className="h-4 w-full animate-pulse rounded bg-ink-100" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-ink-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
