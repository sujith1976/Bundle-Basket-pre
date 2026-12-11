import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Minus, Plus, ShoppingBasket, ShoppingCart } from 'lucide-react';
import type { Product } from '@/types';
import { BasketCard, EmptyState, SectionHeader, formatINR } from '@/components/shared';
import { ProductCard } from '@/components/ProductCard';
import { useCart } from '@/store/ShopContext';
import { useCatalog } from '@/store/CatalogContext';
import { getSmartBasketTotals } from '@/services/catalogService';

export function SmartBasketsPage() {
  const { smartBaskets } = useCatalog();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <SectionHeader
        eyebrow="Smart Baskets"
        title="Baskets built for every moment"
        subtitle="Each basket bundles the essentials for a real-life purpose. Open one to review every item, adjust quantities, and add the whole bundle to your cart in a single tap."
      />
      {smartBaskets.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {smartBaskets.map((b) => (
            <BasketCard key={b.id} basket={b} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={ShoppingBasket}
          title="No Smart Baskets available"
          text="Published baskets will appear here when their products are available."
        />
      )}
    </div>
  );
}

export function BasketDetailPage() {
  const { basketId } = useParams();
  const navigate = useNavigate();
  const { addBasketToCart, isLoading: isCartLoading } = useCart();
  const { smartBaskets, smartBasketsById, productsById, purposesById, vendorsById } = useCatalog();
  const [basketAddFeedback, setBasketAddFeedback] = useState<{
    basketId: string;
    addedQuantity: number;
    unavailableItemNames: string[];
  } | null>(null);
  const currentBasketAddFeedback =
    basketAddFeedback?.basketId === basketId ? basketAddFeedback : null;
  const basket = basketId ? smartBasketsById.get(basketId) : undefined;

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

  const { price, originalPrice: original } = getSmartBasketTotals(basket, productsById);
  const purpose = purposesById.get(basket.purposeId);
  const lines = basket.items
    .map((item) => ({ item, product: productsById.get(item.productId) }))
    .filter((line): line is { item: { productId: string; quantity: number }; product: Product } =>
      Boolean(line.product),
    );
  const related = smartBaskets.filter((b) => b.id !== basket.id && b.purposeId === basket.purposeId);
  const fallback = smartBaskets.filter((b) => b.id !== basket.id).slice(0, 3);
  const alsoRelated = related.length > 0 ? related : fallback;

  const handleAddAll = () => {
    const result = addBasketToCart(basket);
    if (result.unavailableItemNames.length > 0) {
      setBasketAddFeedback({ basketId: basket.id, ...result });
      return;
    }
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
              disabled={currentBasketAddFeedback !== null || isCartLoading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              <ShoppingCart className="h-4.5 w-4.5" />
              {isCartLoading && !currentBasketAddFeedback
                ? 'Syncing cart…'
                : currentBasketAddFeedback
                ? currentBasketAddFeedback.addedQuantity > 0
                  ? 'Available items added'
                  : 'No available items to add'
                : `Add all ${basket.items.length} items to cart`}
            </button>
            {currentBasketAddFeedback && (
              <div role="status" aria-live="polite" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-semibold">
                  {currentBasketAddFeedback.addedQuantity > 0
                    ? `Added ${currentBasketAddFeedback.addedQuantity} available item${currentBasketAddFeedback.addedQuantity === 1 ? '' : 's'} to your cart.`
                    : 'No items were added to your cart.'}
                </p>
                <p className="mt-1">These unavailable items or quantities were not added:</p>
                <ul className="mt-1 list-inside list-disc">
                  {currentBasketAddFeedback.unavailableItemNames.map((name, index) => (
                    <li key={`${name}-${index}`}>{name}</li>
                  ))}
                </ul>
                {currentBasketAddFeedback.addedQuantity > 0 && (
                  <Link to="/cart" className="mt-2 inline-block font-semibold underline">
                    View cart
                  </Link>
                )}
              </div>
            )}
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
                      {item.quantity} × {formatINR(product.price)} · {vendorsById.get(product.vendorId)?.name ?? 'Marketplace'}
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
        {alsoRelated.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {alsoRelated.slice(0, 3).map((b) => (
              <BasketCard key={b.id} basket={b} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 px-6 py-10 text-center text-sm text-ink-500">
            No related baskets are available yet.
          </p>
        )}
      </div>
    </div>
  );
}

export function QuantityStepper({
  quantity,
  onChange,
  small,
  max,
  disabled = false,
}: {
  quantity: number;
  onChange: (q: number) => void;
  small?: boolean;
  max?: number;
  disabled?: boolean;
}) {
  const btn = small ? 'h-7 w-7' : 'h-9 w-9';
  return (
    <div className={`flex items-center gap-1 rounded-xl border border-ink-200 bg-white ${small ? 'p-0.5' : 'p-1'}`}>
      <button
        onClick={() => onChange(quantity - 1)}
        disabled={disabled}
        aria-label="Decrease quantity"
        className={`flex ${btn} items-center justify-center rounded-lg text-ink-600 transition-colors hover:bg-ink-100 disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className={`min-w-[2rem] text-center text-sm font-bold text-ink-900 ${small ? '' : 'text-base'}`}>
        {quantity}
      </span>
      <button
        onClick={() => onChange(quantity + 1)}
        disabled={disabled || (max !== undefined && quantity >= max)}
        aria-label="Increase quantity"
        className={`flex ${btn} items-center justify-center rounded-lg text-ink-600 transition-colors hover:bg-brand-50 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
