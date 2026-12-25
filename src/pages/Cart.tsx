import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BadgePercent, ShoppingBag, ShoppingBasket, ShoppingCart, Trash2 } from 'lucide-react';
import { EmptyState, formatINR } from '@/components/shared';
import { QuantityStepper } from '@/pages/Baskets';
import { useCart } from '@/store/ShopContext';
import { useCatalog } from '@/store/CatalogContext';
import { useAuth } from '@/store/AuthContext';

export function CartPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    cartItems,
    lines,
    count,
    subtotal,
    savings,
    total,
    clearCart,
    setQuantity,
    removeLine,
    isLoading,
    isSaving,
    error,
    notice,
    retry,
  } = useCart();
  const { productsById, vendorsById } = useCatalog();
  const vendorLabelFor = (id: string) => vendorsById.get(id)?.name ?? 'Marketplace';
  const unavailableItems = cartItems.filter(({ productId }) => !productsById.has(productId));

  const cartStatus = (
    <div aria-live="polite">
      {notice && <p role="status" className="mb-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{notice}</p>}
      {isLoading && <p role="status" className="mb-4 rounded-xl bg-ink-50 p-3 text-sm text-ink-600">Syncing your cart…</p>}
      {!isLoading && isSaving && <p role="status" className="mb-4 rounded-xl bg-ink-50 p-3 text-sm text-ink-600">Saving cart changes…</p>}
      {error && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void retry().catch(() => undefined)}
            className="font-bold underline"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );

  if (cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        {cartStatus}
        <EmptyState
          icon={ShoppingCart}
          title="Your basket is empty"
          text="Looks like you haven't added anything yet. Explore baskets or browse products to get started."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/shop" className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-700">
                Start Shopping
              </Link>
              <Link to="/baskets" className="rounded-xl border border-ink-200 bg-white px-5 py-2.5 text-sm font-bold text-ink-700 transition-colors hover:border-brand-300 hover:text-brand-700">
                Explore Baskets
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      {cartStatus}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
            Your Basket
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            {count} item{count !== 1 ? 's' : ''} · reviewed and ready
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={clearCart}
            disabled={isLoading}
            className="rounded-full border border-ink-200 px-3.5 py-1.5 text-xs font-semibold text-ink-600 transition-colors hover:border-rose-200 hover:text-rose-600 disabled:cursor-wait disabled:opacity-50"
          >
            Clear cart
          </button>
          <span className="flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1.5 text-xs font-bold text-brand-700">
            <BadgePercent className="h-3.5 w-3.5" />
            You're saving {formatINR(savings)}
          </span>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Lines */}
        <div className="space-y-4 lg:col-span-2">
          {unavailableItems.length > 0 && (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Some saved products are no longer available in the catalogue. Remove them before placing an order; the subtotal below excludes these items.
            </p>
          )}
          {lines.map(({ product, quantity }) => (
            <div
              key={product.id}
              className="flex gap-4 rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition-shadow hover:shadow-card-hover"
            >
              <Link to={`/product/${product.id}`} className="shrink-0">
                <img src={product.image} alt={product.name} className="h-24 w-24 rounded-xl object-cover sm:h-28 sm:w-28" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/product/${product.id}`} className="line-clamp-2 text-sm font-bold text-ink-900 hover:text-brand-700 sm:text-base">
                      {product.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-ink-400">
                      Sold by {vendorLabelFor(product.vendorId)}
                    </p>
                  </div>
                  <button
                    onClick={() => removeLine(product.id)}
                    disabled={isLoading}
                    aria-label="Remove item"
                    className="rounded-lg p-2 text-ink-300 transition-colors hover:bg-rose-50 hover:text-rose-500 disabled:cursor-wait disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                  <QuantityStepper
                    quantity={quantity}
                    max={product.inStock && product.stockQuantity !== 0
                      ? Math.min(product.stockQuantity ?? 99, 99)
                      : quantity}
                    disabled={isLoading || !product.inStock || product.stockQuantity === 0}
                    onChange={(q) => setQuantity(product.id, q)}
                    small
                  />
                  {!product.inStock || product.stockQuantity === 0
                    ? <p className="mt-1 text-xs font-semibold text-rose-600">Currently out of stock</p>
                    : null}
                  <div className="text-right">
                    <p className="text-base font-bold text-ink-900">{formatINR(product.price * quantity)}</p>
                    {product.originalPrice > product.price && (
                      <p className="text-xs text-ink-400 line-through">
                        {formatINR(product.originalPrice * quantity)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
          {unavailableItems.map((item) => (
            <div
              key={item.productId}
              className="flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50/50 p-4"
            >
              <div>
                <p className="text-sm font-bold text-ink-900">Unavailable product</p>
                <p className="mt-1 text-xs text-ink-600">
                  Quantity {item.quantity} · This product is no longer available in the catalogue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeLine(item.productId)}
                disabled={isLoading}
                aria-label="Remove unavailable product"
                className="rounded-lg p-2 text-ink-400 transition-colors hover:bg-white hover:text-rose-600 disabled:cursor-wait disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        {/* Summary */}
        <aside>
          <div className="sticky top-44 rounded-2xl border border-ink-100 bg-white p-6 shadow-card">
            <h2 className="font-display text-lg font-bold text-ink-900">Order Summary</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-500">Subtotal</dt>
                <dd className="font-semibold text-ink-900">{formatINR(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Original value</dt>
                <dd className="text-ink-400 line-through">{formatINR(subtotal + savings)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="flex items-center gap-1 text-brand-700">
                  <BadgePercent className="h-4 w-4" /> Basket savings
                </dt>
                <dd className="font-semibold text-brand-700">−{formatINR(savings)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Delivery</dt>
                <dd className="font-semibold text-emerald-600">
                  {total >= 999 ? 'FREE' : '₹49'}
                </dd>
              </div>
              <div className="border-t border-ink-100 pt-3">
                <div className="flex justify-between text-base">
                  <dt className="font-bold text-ink-900">Total</dt>
                  <dd className="font-bold text-ink-900">
                    {formatINR(total + (total >= 999 ? 0 : 49))}
                  </dd>
                </div>
                {total < 999 && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                    Add {formatINR(999 - total)} more for free delivery.
                  </p>
                )}
              </div>
            </dl>
            <button
              type="button"
              onClick={() => navigate(user ? '/checkout' : '/login', {
                state: user ? undefined : { from: { pathname: '/checkout' } },
              })}
              disabled={isLoading || isSaving || Boolean(error) || count === 0}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              title={error ?? undefined}
            >
              {isSaving ? 'Syncing cart…' : 'Proceed to Checkout'}
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-400">
              Checkout requires an account. Payment is not yet integrated; no payment will be collected.
            </p>
            <Link
              to="/shop"
              className="mt-4 flex items-center justify-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
            >
              <ShoppingBag className="h-4 w-4" /> Continue shopping
            </Link>
          </div>
        </aside>
      </div>

      {/* Suggestion */}
      <div className="mt-12 rounded-2xl border border-brand-100 bg-brand-50/60 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
              <ShoppingBasket className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink-900">Shopping for something specific?</p>
              <p className="text-xs text-ink-500">Smart Baskets bundle everything for a purpose, at a bundled price.</p>
            </div>
          </div>
          <Link
            to="/baskets"
            className="flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-700"
          >
            Explore baskets <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
