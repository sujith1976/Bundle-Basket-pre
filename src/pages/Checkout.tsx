import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, CreditCard, MapPin, RefreshCw, ShieldCheck } from 'lucide-react';
import type { CustomerAddress } from '@/types';
import { formatINR } from '@/components/ProductCard';
import { listCustomerAddresses } from '@/services/customerAddressService';
import {
  placeOrder,
  previewCheckout,
} from '@/services/checkoutService';
import type { CheckoutQuote } from '@/services/checkoutService';
import { useAuth } from '@/store/AuthContext';
import { useCart } from '@/store/ShopContext';
import { useCatalog } from '@/store/CatalogContext';

type QuoteState =
  | { status: 'idle' | 'loading' }
  | { status: 'ready'; addressId: string; cartKey: string; quote: CheckoutQuote }
  | { status: 'error'; message: string };

type AddressState = {
  userId: string;
  status: 'loading' | 'ready' | 'error';
  addresses: CustomerAddress[];
  error?: string;
};

interface CheckoutAttempt {
  addressId: string;
  fingerprint: NonNullable<CheckoutQuote['fingerprint']>;
  fingerprintKey: string;
  idempotencyKey: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fingerprintKey(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(fingerprintKey).join(',')}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value).sort().map((key) => (
      `${JSON.stringify(key)}:${fingerprintKey(value[key])}`
    )).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

function cartKeyFor(items: Array<{ productId: string; quantity: number }>): string {
  return items
    .map(({ productId, quantity }) => `${productId}:${quantity}`)
    .sort()
    .join('|');
}

function amountLabel(amount: number | null, currencyCode: string | null): string {
  if (amount === null) return 'Unavailable';
  if (currencyCode === 'INR') return formatINR(amount);
  return `${amount.toFixed(2)}${currencyCode ? ` ${currencyCode}` : ''}`;
}

function addressLines(address: CustomerAddress): string[] {
  return [
    address.addressLine1,
    address.addressLine2,
    address.landmark,
    `${address.city}, ${address.state} ${address.postalCode}`,
    address.country,
  ].filter((line): line is string => Boolean(line));
}

export function CheckoutPage() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const {
    cartItems,
    isLoading: isCartLoading,
    error: cartError,
    retry: retryCart,
    synchronizeCartFromDatabase,
  } = useCart();
  const { productsById } = useCatalog();
  const location = useLocation();
  const navigate = useNavigate();
  const userId = user?.id ?? null;
  const [addressState, setAddressState] = useState<AddressState>({
    userId: '',
    status: 'loading',
    addresses: [],
  });
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [addressRefresh, setAddressRefresh] = useState(0);
  const [quoteState, setQuoteState] = useState<QuoteState>({ status: 'idle' });
  const [quoteRefresh, setQuoteRefresh] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPlacing, setIsPlacing] = useState(false);
  const [requiresReview, setRequiresReview] = useState(false);
  const [hasUncertainAttempt, setHasUncertainAttempt] = useState(false);
  const attemptRef = useRef<CheckoutAttempt | null>(null);
  const uncertainAttemptRef = useRef<CheckoutAttempt | null>(null);
  const placingRef = useRef(false);
  const quoteRequest = useRef(0);
  const cartKey = useMemo(
    () => cartKeyFor(cartItems),
    [cartItems],
  );
  const addresses = addressState.userId === userId ? addressState.addresses : [];
  const addressStatus = addressState.userId === userId ? addressState.status : 'loading';
  const addressError = addressState.userId === userId ? addressState.error : undefined;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setAddressState({ userId, status: 'loading', addresses: [] });
    setSelectedAddressId('');

    void listCustomerAddresses(userId).then((loadedAddresses) => {
      if (!active) return;
      setAddressState({ userId, status: 'ready', addresses: loadedAddresses });
      setSelectedAddressId(
        loadedAddresses.find((address) => address.isDefault)?.id
          ?? loadedAddresses[0]?.id
          ?? '',
      );
    }).catch((cause: unknown) => {
      if (!active) return;
      setAddressState({
        userId,
        status: 'error',
        addresses: [],
        error: cause instanceof Error ? cause.message : 'Unable to load your saved addresses.',
      });
    });

    return () => { active = false; };
  }, [userId, addressRefresh]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        setQuoteRefresh((value) => value + 1);
      }
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (!userId || !selectedAddressId) {
      quoteRequest.current += 1;
      setQuoteState({ status: 'idle' });
      return;
    }

    if (hasUncertainAttempt) return;

    const requestId = ++quoteRequest.current;
    if (isCartLoading) {
      setQuoteState({ status: 'loading' });
      return;
    }

    setQuoteState({ status: 'loading' });
    void (async () => {
      try {
        const synchronizedItems = await synchronizeCartFromDatabase();
        const quote = await previewCheckout(selectedAddressId);
        if (quoteRequest.current === requestId) {
          setQuoteState({
            status: 'ready',
            addressId: selectedAddressId,
            cartKey: cartKeyFor(synchronizedItems),
            quote,
          });
        }
      } catch (cause: unknown) {
        if (quoteRequest.current !== requestId) return;
        setQuoteState({
          status: 'error',
          message: cause instanceof Error ? cause.message : 'Unable to prepare checkout.',
        });
      }
    })();

    return () => {
      if (quoteRequest.current === requestId) quoteRequest.current += 1;
    };
  }, [
    userId,
    selectedAddressId,
    cartKey,
    isCartLoading,
    cartError,
    hasUncertainAttempt,
    quoteRefresh,
    synchronizeCartFromDatabase,
  ]);

  const handlePlaceOrder = async () => {
    if (!userId || !selectedAddressId || quoteState.status !== 'ready'
      || quoteState.addressId !== selectedAddressId
      || (!hasUncertainAttempt && quoteState.cartKey !== cartKey)
      || !quoteState.quote.canPlaceOrder || !quoteState.quote.fingerprint
      || requiresReview || placingRef.current) return;

    placingRef.current = true;
    setIsPlacing(true);
    setActionError(null);
    let requestSubmitted = false;

    try {
      const synchronizedItems = await synchronizeCartFromDatabase();
      const synchronizedCartKey = cartKeyFor(synchronizedItems);
      const currentAttempt = uncertainAttemptRef.current;
      let fingerprint = quoteState.quote.fingerprint;
      let key = fingerprintKey(fingerprint);
      let idempotencyKey: string;

      if (currentAttempt
        && currentAttempt.addressId === selectedAddressId
        && currentAttempt.fingerprintKey === key) {
        fingerprint = currentAttempt.fingerprint;
        idempotencyKey = currentAttempt.idempotencyKey;
      } else {
        const latestQuote = await previewCheckout(selectedAddressId);
        const latestFingerprint = latestQuote.fingerprint;
        const isSameQuote = latestFingerprint !== null
          && fingerprintKey(latestFingerprint) === key;
        if (!latestQuote.canPlaceOrder || !latestFingerprint || !isSameQuote) {
          setQuoteState({
            status: 'ready',
            addressId: selectedAddressId,
            cartKey: synchronizedCartKey,
            quote: latestQuote,
          });
          setRequiresReview(true);
          setActionError('Checkout details changed. Review the updated products, availability, and total before continuing.');
          attemptRef.current = null;
          return;
        }

        fingerprint = latestFingerprint;
        key = fingerprintKey(fingerprint);
        const existingAttempt = attemptRef.current;
        idempotencyKey = existingAttempt
          && existingAttempt.addressId === selectedAddressId
          && existingAttempt.fingerprintKey === key
          ? existingAttempt.idempotencyKey
          : globalThis.crypto.randomUUID();
        attemptRef.current = {
          addressId: selectedAddressId,
          fingerprint,
          fingerprintKey: key,
          idempotencyKey,
        };
        setQuoteState({
          status: 'ready',
          addressId: selectedAddressId,
          cartKey: synchronizedCartKey,
          quote: latestQuote,
        });
      }

      requestSubmitted = true;
      const result = await placeOrder(selectedAddressId, idempotencyKey, fingerprint);
      if (!result.ok) {
        uncertainAttemptRef.current = null;
        setHasUncertainAttempt(false);
        attemptRef.current = null;
        setQuoteState({
          status: 'ready',
          addressId: selectedAddressId,
          cartKey: synchronizedCartKey,
          quote: result.quote,
        });
        setRequiresReview(true);
        setActionError(result.code === 'checkout_changed'
          ? 'The cart or pricing changed before the order was placed. Review the updated quote to continue.'
          : 'Checkout needs attention. Review the validation issues below before trying again.');
        return;
      }

      uncertainAttemptRef.current = null;
      attemptRef.current = null;
      setHasUncertainAttempt(false);
      let cartRefreshWarning: string | null = null;
      try {
        await synchronizeCartFromDatabase();
      } catch (cause: unknown) {
        cartRefreshWarning = cause instanceof Error
          ? cause.message
          : 'The cart could not be refreshed after order creation.';
      }
      navigate(`/order-confirmation/${encodeURIComponent(result.order.orderId)}`, {
        replace: true,
        state: { cartRefreshWarning },
      });
    } catch (cause: unknown) {
      const message = cause instanceof Error ? cause.message : 'Unable to confirm your order.';
      if (requestSubmitted) {
        const currentAttempt = attemptRef.current;
        if (currentAttempt) {
          uncertainAttemptRef.current = currentAttempt;
          setHasUncertainAttempt(true);
        }
        setActionError(`${message} The result may be uncertain. Retry to safely check using the same checkout request.`);
      } else {
        setActionError(message);
      }
    } finally {
      placingRef.current = false;
      setIsPlacing(false);
    }
  };

  if (isAuthLoading) {
    return <CheckoutLoading message="Checking your account…" />;
  }
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }}
      />
    );
  }

  const quote = quoteState.status === 'ready'
    && quoteState.addressId === selectedAddressId
    && (hasUncertainAttempt || quoteState.cartKey === cartKey)
    ? quoteState.quote
    : null;
  const canPlaceOrder = Boolean(
    quote?.canPlaceOrder
    && quote.fingerprint
    && quoteState.status === 'ready'
    && quoteState.addressId === selectedAddressId
    && (hasUncertainAttempt || quoteState.cartKey === cartKey)
    && !requiresReview
    && !isPlacing,
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">Checkout</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
          Review your order
        </h1>
        <p className="mt-2 text-sm text-ink-500">
          Confirm your delivery address and review the current prices before placing your order.
        </p>
      </div>

      {actionError && (
        <div role="alert" className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{actionError}</p>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink-900">
                <MapPin className="h-5 w-5 text-brand-600" /> Delivery address
              </h2>
              <Link to="/account#addresses" className="text-sm font-bold text-brand-700 hover:underline">
                Manage addresses
              </Link>
            </div>
            {addressStatus === 'loading' && (
              <p role="status" className="text-sm text-ink-500">Loading your saved addresses…</p>
            )}
            {addressStatus === 'error' && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
                <span>{addressError}</span>
                <button type="button" onClick={() => setAddressRefresh((value) => value + 1)} className="font-bold underline">
                  Retry
                </button>
              </div>
            )}
            {addressStatus === 'ready' && addresses.length === 0 && (
              <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50/70 p-5 text-sm text-ink-600">
                <p className="font-semibold text-ink-800">You do not have a saved delivery address yet.</p>
                <p className="mt-1">Add an address in your account before continuing.</p>
                <Link to="/account#addresses" className="mt-3 inline-flex font-bold text-brand-700 hover:underline">
                  Add a delivery address
                </Link>
              </div>
            )}
            {addresses.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((address) => (
                  <label
                    key={address.id}
                    className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                      selectedAddressId === address.id
                        ? 'border-brand-500 bg-brand-50/60'
                        : 'border-ink-200 hover:border-brand-300'
                    }`}
                  >
                    <span className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="deliveryAddress"
                        value={address.id}
                        checked={selectedAddressId === address.id}
                        disabled={hasUncertainAttempt || isPlacing}
                        onChange={() => {
                          setSelectedAddressId(address.id);
                          setRequiresReview(false);
                          setActionError(null);
                        }}
                        className="mt-1 accent-brand-600"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-900">
                          {address.label}
                          {address.isDefault && (
                            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-800">
                              Default
                            </span>
                          )}
                        </span>
                        <span className="mt-1 block text-sm text-ink-700">{address.recipientName}</span>
                        <span className="mt-1 block text-xs leading-relaxed text-ink-500">
                          {addressLines(address).map((line) => <span key={line} className="block">{line}</span>)}
                          <span className="mt-1 block">{address.phone}</span>
                        </span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-ink-900">Order items</h2>
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setQuoteRefresh((value) => value + 1);
                }}
                disabled={quoteState.status === 'loading' || isCartLoading || hasUncertainAttempt}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline disabled:cursor-wait disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh quote
              </button>
            </div>

            {isCartLoading && <p role="status" className="text-sm text-ink-500">Synchronizing your cart…</p>}
            {!isCartLoading && cartError && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
                <span>{cartError}</span>
                <button type="button" onClick={() => void retryCart()} className="font-bold underline">Retry cart sync</button>
              </div>
            )}
            {quoteState.status === 'loading' && !isCartLoading && (
              <p role="status" className="text-sm text-ink-500">Checking current product availability and prices…</p>
            )}
            {quoteState.status === 'error' && (
              <div role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
                {quoteState.message}
                <button type="button" onClick={() => setQuoteRefresh((value) => value + 1)} className="ml-2 font-bold underline">
                  Try again
                </button>
              </div>
            )}
            {quote && (
              <>
                {quote.items.length > 0 ? (
                  <ul className="divide-y divide-ink-100">
                    {quote.items.map((item) => {
                      const product = productsById.get(item.productId);
                      return (
                        <li key={item.productId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                          {product && (
                            <img src={product.image} alt="" className="h-14 w-14 rounded-lg object-cover" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-ink-900">
                              {item.productName ?? 'Unavailable product'}
                            </p>
                            <p className="mt-1 text-xs text-ink-500">
                              Qty {item.quantity} · {amountLabel(item.unitPrice, quote.currencyCode)} each
                            </p>
                          </div>
                          <p className="shrink-0 text-sm font-bold text-ink-900">
                            {amountLabel(item.lineTotal, quote.currencyCode)}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="rounded-xl bg-ink-50 p-4 text-sm text-ink-600">
                    Your cart is empty. <Link to="/shop" className="font-bold text-brand-700 hover:underline">Browse products</Link>
                  </p>
                )}
                {quote.issues.length > 0 && (
                  <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <h3 className="text-sm font-bold text-amber-900">Checkout needs attention</h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-amber-900">
                      {quote.issues.map((issue, index) => (
                        <li key={`${issue.code}-${issue.productId ?? index}`}>
                          <span className="font-semibold">{issue.productName ? `${issue.productName}: ` : ''}</span>
                          {issue.message}
                          {issue.code === 'insufficient_stock'
                            && issue.availableQuantity !== undefined
                            && ` Available: ${issue.availableQuantity}; requested: ${issue.requestedQuantity ?? '—'}.`}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
            {requiresReview && (
              <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
                <p className="font-semibold">The quote has been updated. Review the issues and totals above before continuing.</p>
                <button
                  type="button"
                  onClick={() => {
                    setRequiresReview(false);
                    setActionError(null);
                  }}
                  className="mt-2 font-bold underline"
                >
                  I have reviewed the updated quote
                </button>
              </div>
            )}
          </section>
        </div>

        <aside>
          <div className="sticky top-44 rounded-2xl border border-ink-100 bg-white p-6 shadow-card">
            <h2 className="font-display text-lg font-bold text-ink-900">Order summary</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">Subtotal</dt>
                <dd className="font-semibold text-ink-900">{amountLabel(quote?.subtotal ?? null, quote?.currencyCode ?? null)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">Delivery</dt>
                <dd className="font-semibold text-ink-900">
                  {quote?.shippingAmount === 0 ? 'FREE' : amountLabel(quote?.shippingAmount ?? null, quote?.currencyCode ?? null)}
                </dd>
              </div>
              {(quote?.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-500">Discount</dt>
                  <dd className="font-semibold text-brand-700">−{amountLabel(quote?.discountAmount ?? null, quote?.currencyCode ?? null)}</dd>
                </div>
              )}
              <div className="border-t border-ink-100 pt-3">
                <div className="flex justify-between gap-3 text-base">
                  <dt className="font-bold text-ink-900">Total</dt>
                  <dd className="font-bold text-ink-900">{amountLabel(quote?.totalAmount ?? null, quote?.currencyCode ?? null)}</dd>
                </div>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => void handlePlaceOrder()}
              disabled={!canPlaceOrder || addressStatus !== 'ready' || !selectedAddressId || hasUncertainAttempt && !quote?.fingerprint}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPlacing
                ? 'Placing order…'
                : hasUncertainAttempt
                  ? 'Retry order confirmation'
                  : 'Place order'}
              <CheckCircle2 className="h-4 w-4" />
            </button>
            {hasUncertainAttempt && (
              <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                Retrying uses the same request key, so an order already created will not be duplicated.
              </p>
            )}
            {!hasUncertainAttempt && !quote?.canPlaceOrder && quoteState.status === 'ready' && (
              <p className="mt-3 text-xs leading-relaxed text-rose-700">Resolve the checkout issues above before placing an order.</p>
            )}
            <div className="mt-5 space-y-3 border-t border-ink-100 pt-4">
              <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-500">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                Prices and delivery charges are calculated by BundleBasket's checkout service.
              </p>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-amber-800">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0" />
                Payment is not integrated yet. Placing an order will not collect payment or mark it as paid.
              </p>
              <p className="text-[11px] leading-relaxed text-ink-400">
                Stock is checked when the order is placed but is not reserved; concurrent purchases may oversell.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function CheckoutLoading({ message }: { message: string }) {
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-6xl px-4 py-16 text-center text-sm font-semibold text-ink-500">
      {message}
    </div>
  );
}
