import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, CreditCard, MapPin, PackageCheck, RefreshCw, ShoppingBag } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatINR } from '@/components/ProductCard';
import { getCustomerOrderDetails } from '@/services/customerOrderService';
import type { CustomerOrderDetails } from '@/services/customerOrderService';
import { useAuth } from '@/store/AuthContext';

type OrderLoadState =
  | { key: string; status: 'loading' }
  | { key: string; status: 'loaded'; order: CustomerOrderDetails }
  | { key: string; status: 'not_found' }
  | { key: string; status: 'error'; message: string };

const ORDER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function amountLabel(amount: number, currencyCode: string): string {
  return currencyCode === 'INR'
    ? formatINR(amount)
    : `${amount.toFixed(2)} ${currencyCode}`;
}

function readableStatus(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getCartRefreshWarning(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('cartRefreshWarning' in state)) return null;
  return typeof state.cartRefreshWarning === 'string' ? state.cartRefreshWarning : null;
}

export function OrderConfirmationPage() {
  const { orderId } = useParams();
  const { user, isLoading: isAuthLoading } = useAuth();
  const location = useLocation();
  const [loadState, setLoadState] = useState<OrderLoadState | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);
  const inFlightRequests = useRef(new Map<string, Promise<CustomerOrderDetails | null>>());
  const userId = user?.id ?? null;
  const requestKey = userId && orderId ? `${userId}:${orderId}` : '';

  useEffect(() => {
    if (!userId || !orderId) return;
    let active = true;

    if (!ORDER_ID_PATTERN.test(orderId)) {
      setLoadState({ key: requestKey, status: 'not_found' });
      return () => { active = false; };
    }

    setLoadState({ key: requestKey, status: 'loading' });
    let request = inFlightRequests.current.get(requestKey);
    if (!request) {
      request = getCustomerOrderDetails(orderId);
      inFlightRequests.current.set(requestKey, request);
      void request.then(
        () => {
          if (inFlightRequests.current.get(requestKey) === request) {
            inFlightRequests.current.delete(requestKey);
          }
        },
        () => {
          if (inFlightRequests.current.get(requestKey) === request) {
            inFlightRequests.current.delete(requestKey);
          }
        },
      );
    }

    void request.then((order) => {
      if (!active) return;
      setLoadState(order
        ? { key: requestKey, status: 'loaded', order }
        : { key: requestKey, status: 'not_found' });
    }).catch((cause: unknown) => {
      if (!active) return;
      setLoadState({
        key: requestKey,
        status: 'error',
        message: cause instanceof Error ? cause.message : 'Unable to load order details.',
      });
    });

    return () => { active = false; };
  }, [userId, orderId, requestKey, retryVersion]);

  if (isAuthLoading) return <OrderLoading message="Checking your account…" />;
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }}
      />
    );
  }

  if (!orderId) {
    return (
      <OrderMessage
        title="Order not found"
        message="Open an order confirmation link to view its saved details."
        action={<Link to="/shop" className="mt-6 inline-flex rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700">Continue shopping</Link>}
      />
    );
  }

  const currentState = loadState?.key === requestKey ? loadState : null;
  if (!currentState || currentState.status === 'loading') {
    return <OrderLoading message="Loading your order details…" />;
  }
  if (currentState.status === 'not_found') {
    return (
      <OrderMessage
        title="Order not found"
        message="This order could not be found or is not available to your account."
        action={<Link to="/shop" className="mt-6 inline-flex rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700">Continue shopping</Link>}
      />
    );
  }
  if (currentState.status === 'error') {
    return (
      <OrderMessage
        title="We couldn't load your order"
        message={currentState.message}
        action={(
          <button
            type="button"
            onClick={() => setRetryVersion((value) => value + 1)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700"
          >
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        )}
      />
    );
  }

  const order = currentState.order;
  const deliveryLines = [
    order.delivery.addressLine1,
    order.delivery.addressLine2,
    order.delivery.landmark,
    `${order.delivery.city}, ${order.delivery.state} ${order.delivery.postalCode}`,
    order.delivery.country,
  ].filter((line): line is string => Boolean(line));
  const cartRefreshWarning = getCartRefreshWarning(location.state);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <div className="overflow-hidden rounded-3xl border border-brand-100 bg-white shadow-card">
        <div className="bg-brand-50/70 px-6 py-8 text-center sm:px-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white">
            <CheckCircle2 className="h-9 w-9" />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Order confirmed</p>
          <h1 className="mt-2 font-display text-2xl font-bold text-ink-900 sm:text-3xl">
            Thank you for your order
          </h1>
          <p className="mt-2 text-sm text-ink-500">Order number</p>
          <p className="mt-1 font-display text-xl font-bold text-ink-900">{order.orderNumber}</p>
        </div>

        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink-900">
                <PackageCheck className="h-5 w-5 text-brand-600" /> Order information
              </h2>
              <dl className="mt-3 grid gap-3 rounded-2xl bg-ink-50 p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold text-ink-500">Order date</dt>
                  <dd className="mt-1 font-medium text-ink-900">
                    {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.createdAt))}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-500">Order status</dt>
                  <dd className="mt-1 font-medium capitalize text-ink-900">{readableStatus(order.status)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-500">Payment status</dt>
                  <dd className="mt-1 font-medium capitalize text-ink-900">{readableStatus(order.paymentStatus)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-500">Currency</dt>
                  <dd className="mt-1 font-medium text-ink-900">{order.currencyCode}</dd>
                </div>
              </dl>
            </section>

            <section>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink-900">
                <MapPin className="h-5 w-5 text-brand-600" /> Delivery details
              </h2>
              <div className="mt-3 rounded-2xl border border-ink-100 p-4 text-sm">
                <p className="font-bold text-ink-900">{order.delivery.recipientName}</p>
                <p className="mt-1 text-ink-600">{order.delivery.phone}</p>
                <address className="mt-2 not-italic leading-relaxed text-ink-600">
                  {deliveryLines.map((line, index) => <span key={`${index}-${line}`} className="block">{line}</span>)}
                </address>
              </div>
            </section>

            <section>
              <h2 className="font-display text-lg font-bold text-ink-900">Items in this order</h2>
              {order.items.length > 0 ? (
                <ul className="mt-3 divide-y divide-ink-100 rounded-2xl border border-ink-100 px-4">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-4 py-4">
                      <div className="min-w-0">
                        <p className="font-semibold text-ink-900">{item.productName}</p>
                        <p className="mt-1 text-xs text-ink-500">
                          Qty {item.quantity} · {amountLabel(item.unitPrice, order.currencyCode)} each
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-bold text-ink-900">
                        {amountLabel(item.lineTotal, order.currencyCode)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                  Item details are not available for this order.
                </p>
              )}
            </section>
          </div>

          <aside>
            <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold text-ink-900">Price summary</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-500">Subtotal</dt>
                  <dd className="font-semibold text-ink-900">{amountLabel(order.subtotal, order.currencyCode)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-500">Delivery</dt>
                  <dd className="font-semibold text-ink-900">
                    {order.shippingAmount === 0 ? 'Free' : amountLabel(order.shippingAmount, order.currencyCode)}
                  </dd>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-500">Discount</dt>
                    <dd className="font-semibold text-brand-700">−{amountLabel(order.discountAmount, order.currencyCode)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3 border-t border-ink-100 pt-3 text-base">
                  <dt className="font-bold text-ink-900">Total</dt>
                  <dd className="font-bold text-ink-900">{amountLabel(order.totalAmount, order.currencyCode)}</dd>
                </div>
              </dl>
              <p className="mt-5 flex items-start gap-2 border-t border-ink-100 pt-4 text-xs leading-relaxed text-amber-900">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0" />
                Payment integration is not available yet. The payment status above is read from this order; this checkout flow did not collect payment.
              </p>
            </div>
          </aside>
        </div>

        {cartRefreshWarning && (
          <p role="status" className="mx-6 mb-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 sm:mx-8">
            Your order is confirmed, but the cart could not be refreshed: {cartRefreshWarning}
          </p>
        )}

        <div className="border-t border-ink-100 px-6 py-5 text-center sm:px-8">
          <Link
            to="/shop"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-700"
          >
            <ShoppingBag className="h-4 w-4" /> Continue shopping
          </Link>
        </div>
      </div>
    </div>
  );
}

function OrderLoading({ message }: { message: string }) {
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-5xl px-4 py-16 text-center text-sm font-semibold text-ink-500">
      {message}
    </div>
  );
}

function OrderMessage({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
        <AlertCircle className="h-7 w-7" />
      </span>
      <h1 className="mt-5 font-display text-2xl font-bold text-ink-900">{title}</h1>
      <p role="alert" className="mt-3 text-sm leading-relaxed text-ink-500">{message}</p>
      {action}
    </div>
  );
}
