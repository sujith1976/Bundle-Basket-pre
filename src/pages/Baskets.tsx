import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Minus, Plus, Search, ShoppingBasket, ShoppingCart } from 'lucide-react';import type { Product } from '@/types';
import { BasketCard, EmptyState, SectionHeader, formatINR } from '@/components/shared';
import { ProductCard } from '@/components/ProductCard';
import { useCart } from '@/store/ShopContext';
import {
  basketOriginalPrice,
  basketPrice,
  getProduct,
  getPurpose,
  getVendorName,
  smartBaskets,
} from '@/data/catalog';

export function SmartBasketsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <SectionHeader
        eyebrow="Smart Baskets"
        title="Baskets built for every moment"
        subtitle="Each basket bundles the essentials for a real-life purpose. Open one to review every item, adjust quantities, and add the whole bundle to your cart in a single tap."
      />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {smartBaskets.map((b) => (
          <BasketCard key={b.id} basket={b} />
        ))}
      </div>
    </div>
  );
}

export function BasketDetailPage() {
  const { basketId } = useParams();
  const navigate = useNavigate();
  const { addBasketToCart } = useCart();
  const basket = smartBaskets.find((b) => b.id === basketId);

  if (!basket) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <EmptyState
          icon={ShoppingBasket}
          title="Basket not found"
          text="This basket doesn't exist or was removed."
          action={
            <Link to="/baskets" className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white">
              All smart baskets
            </Link>
          }
        />
      </div>
    );
  }

  const price = basketPrice(basket);
  const original = basketOriginalPrice(basket);
  const purpose = getPurpose(basket.purposeId);
  const lines = basket.items
    .map((i) => ({ item: i, product: getProduct(i.productId) }))
    .filter((x): x is { item: { productId: string; quantity: number }; product: Product } => Boolean(x.product));
  const related = smartBaskets.filter((b) => b.id !== basket.id && b.purposeId === basket.purposeId);
  const fallback = smartBaskets.filter((b) => b.id !== basket.id).slice(0, 3);
  const alsoRelated = related.length > 0 ? related : fallback;

  const handleAddAll = () => {
    addBasketToCart(basket);
    navigate('/cart');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <button
        onClick={() => navigate(-1)}
        className="mb-6 flex items-center gap-1.5 text-sm font-semibold text-ink-500 transition-colors hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="overflow-hidden rounded-3xl shadow-card">
          <img src={basket.image} alt={basket.name} className="aspect-[4/3] w-full object-cover" />
        </div>
        <div className="flex flex-col justify-center">
          {purpose && (
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">
              {purpose.name}
            </p>
          )}
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
            {basket.name}
          </h1>
          <p className="mt-3 leading-relaxed text-ink-500">{basket.description}</p>

          <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50/60 p-5">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Basket total</p>
                <p className="mt-1 text-3xl font-bold text-ink-900">
                  {formatINR(price)}
                  {original > price && (
                    <span className="ml-2.5 text-base font-medium text-ink-400 line-through">
                      {formatINR(original)}
                    </span>
                  )}
                </p>
              </div>
              {original > price && (
                <span className="rounded-full bg-brand-600 px-3 py-1.5 text-xs font-bold text-white">
                  You save {formatINR(original - price)}
                </span>
              )}
            </div>
            <button
              onClick={handleAddAll}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-700 active:scale-[0.98]"
            >
              <ShoppingCart className="h-4.5 w-4.5" />
              Add all {basket.items.length} items to cart
            </button>
          </div>

          <div className="mt-6">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-ink-500">
              What's inside ({basket.items.length} items)
            </h3>
            <ul className="space-y-2.5">
              {lines.map(({ item, product }) => (
                <li key={item.productId} className="flex items-center gap-3 rounded-xl border border-ink-100 bg-white p-3">
                  <img src={product.image} alt="" className="h-11 w-11 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/product/${product.id}`} className="block truncate text-sm font-semibold text-ink-800 hover:text-brand-700">
                      {product.name}
                    </Link>
                    <p className="text-xs text-ink-400">
                      {item.quantity} × {formatINR(product.price)} · {getVendorName(product.vendorId)}
                    </p>
                  </div>
                  <Check className="h-4 w-4 shrink-0 text-brand-600" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-16">
        <SectionHeader title="Products in this basket" subtitle="Each item can also be bought individually." />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {lines.map(({ product }) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>

      <div className="mt-16">
        <SectionHeader title="You may also like" subtitle="More baskets for similar moments." linkTo="/baskets" linkLabel="All baskets" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {alsoRelated.slice(0, 3).map((b) => (
            <BasketCard key={b.id} basket={b} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function QuantityStepper({
  quantity,
  onChange,
  small,
}: {
  quantity: number;
  onChange: (q: number) => void;
  small?: boolean;
}) {
  const btn = small ? 'h-7 w-7' : 'h-9 w-9';
  return (
    <div className={`flex items-center gap-1 rounded-xl border border-ink-200 bg-white ${small ? 'p-0.5' : 'p-1'}`}>
      <button
        onClick={() => onChange(quantity - 1)}
        aria-label="Decrease quantity"
        className={`flex ${btn} items-center justify-center rounded-lg text-ink-600 transition-colors hover:bg-ink-100`}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className={`min-w-[2rem] text-center text-sm font-bold text-ink-900 ${small ? '' : 'text-base'}`}>
        {quantity}
      </span>
      <button
        onClick={() => onChange(quantity + 1)}
        aria-label="Increase quantity"
        className={`flex ${btn} items-center justify-center rounded-lg text-ink-600 transition-colors hover:bg-brand-50 hover:text-brand-700`}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
