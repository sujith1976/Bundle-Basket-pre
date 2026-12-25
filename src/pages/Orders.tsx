import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowRight, Package, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatINR } from '@/components/ProductCard';
import { getCustomerOrdersPage } from '@/services/customerOrderService';
import type { CustomerOrderSummary } from '@/services/customerOrderService';
import { useAuth } from '@/store/AuthContext';

const ORDERS_PAGE_SIZE = 10;

interface OrdersState {
  userId: string;
  status: 'loading' | 'loaded' | 'error';
  orders: CustomerOrderSummary[];
  nextOffset: number;
  hasMore: boolean;
  error?: string;
}

function amountLabel(amount: number, currencyCode: string): string {
  return currencyCode === 'INR'
    ? formatINR(amount)
    : `${amount.toFixed(2)} ${currencyCode}`;
}

function readableStatus(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function appendUniqueOrders(
  existing: CustomerOrderSummary[],
  incoming: CustomerOrderSummary[],
): CustomerOrderSummary[] {
  const knownIds = new Set(existing.map((order) => order.id));
  return [...existing, ...incoming.filter((order) => !knownIds.has(order.id))];
}

export function OrdersPage() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const location = useLocation();
  const userId = user?.id ?? null;
  const [history, setHistory] = useState<OrdersState>({
    userId: '',
    status: 'loading',
    orders: [],
    nextOffset: 0,
    hasMore: false,
  });
  const [retryVersion, setRetryVersion] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const requestGeneration = useRef(0);
  const loadingMoreRef = useRef(false);
  const activeUserId = useRef(userId);
  activeUserId.current = userId;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const generation = ++requestGeneration.current;
    setHistory({
      userId,
      status: 'loading',
      orders: [],
      nextOffset: 0,
      hasMore: false,
    });
    setLoadMoreError(null);
    setIsLoadingMore(false);
    loadingMoreRef.current = false;

    void getCustomerOrdersPage(0, ORDERS_PAGE_SIZE).then((page) => {
      if (!active || requestGeneration.current !== generation) return;
      setHistory({
        userId,
        status: 'loaded',
        orders: page.orders,
        nextOffset: page.orders.length,
        hasMore: page.hasMore,
      });
    }).catch((cause: unknown) => {
      if (!active || requestGeneration.current !== generation) return;
      setHistory({
        userId,
        status: 'error',
        orders: [],
        nextOffset: 0,
        hasMore: false,
        error: cause instanceof Error ? cause.message : 'Unable to load your orders.',
      });
    });

    return () => {
      active = false;
      if (requestGeneration.current === generation) requestGeneration.current += 1;
    };
  }, [userId, retryVersion]);

  const loadMore = async () => {
    if (!userId || history.userId !== userId || history.status !== 'loaded'
      || !history.hasMore || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    const generation = requestGeneration.current;
    const requestedUserId = userId;
    const offset = history.nextOffset;

    try {
      const page = await getCustomerOrdersPage(offset, ORDERS_PAGE_SIZE);
      if (requestGeneration.current !== generation || activeUserId.current !== requestedUserId) return;
      setHistory((current) => {
        if (current.userId !== requestedUserId || current.status !== 'loaded') return current;
        return {
          ...current,
          orders: appendUniqueOrders(current.orders, page.orders),
          nextOffset: offset + page.orders.length,
          hasMore: page.hasMore,
        };
      });
    } catch (cause: unknown) {
      if (requestGeneration.current !== generation || activeUserId.current !== requestedUserId) return;
      setLoadMoreError(cause instanceof Error ? cause.message : 'Unable to load more orders.');
    } finally {
      loadingMoreRef.current = false;
      if (requestGeneration.current === generation) setIsLoadingMore(false);
    }
  };

  if (isAuthLoading) return <OrdersLoading message="Checking your account…" />;
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }}
      />
    );
  }

  const currentHistory = history.userId === user.id ? history : null;
  if (!currentHistory || currentHistory.status === 'loading') {
    return <OrdersLoading message="Loading your orders…" />;
  }
  if (currentHistory.status === 'error') {
    return (
      <OrdersMessage
        title="We couldn't load your orders"
        message={currentHistory.error ?? 'Please try again.'}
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">Your account</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">My Orders</h1>
        <p className="mt-2 text-sm text-ink-500">Review your order details and current order statuses.</p>
      </div>

      {currentHistory.orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-ink-200 bg-white px-6 py-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Package className="h-7 w-7" />
          </span>
          <h2 className="mt-5 font-display text-xl font-bold text-ink-900">No orders yet</h2>
          <p className="mt-2 text-sm text-ink-500">Orders you place will appear here.</p>
          <Link to="/shop" className="mt-6 inline-flex rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700">
            Start shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {currentHistory.orders.map((order) => (
            <article key={order.id} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-ink-500">Order number</p>
                  <h2 className="mt-1 font-display text-lg font-bold text-ink-900">{order.orderNumber}</h2>
                  <p className="mt-1 text-xs text-ink-500">
                    {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.createdAt))}
                  </p>
                </div>
                <p className="text-lg font-bold text-ink-900">{amountLabel(order.totalAmount, order.currencyCode)}</p>
              </div>

              <dl className="mt-5 grid gap-3 border-t border-ink-100 pt-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-semibold text-ink-500">Order status</dt>
                  <dd className="mt-1 font-semibold text-ink-800">{readableStatus(order.status)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-500">Payment status</dt>
                  <dd className="mt-1 font-semibold text-ink-800">{readableStatus(order.paymentStatus)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-500">Items</dt>
                  <dd className="mt-1 font-semibold text-ink-800">
                    {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex justify-end border-t border-ink-100 pt-4">
                <Link
                  to={`/order-confirmation/${encodeURIComponent(order.id)}`}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 hover:underline"
                >
                  View details <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {loadMoreError && (
        <p role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {loadMoreError}
        </p>
      )}
      {currentHistory.hasMore ? (
        <div className="mt-7 text-center">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={isLoadingMore}
            className="inline-flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-5 py-3 text-sm font-bold text-ink-700 transition-colors hover:border-brand-300 hover:text-brand-700 disabled:cursor-wait disabled:opacity-60"
          >
            {isLoadingMore ? 'Loading more orders…' : loadMoreError ? 'Retry loading orders' : 'Load more orders'}
          </button>
        </div>
      ) : currentHistory.orders.length > 0 ? (
        <p role="status" className="mt-7 text-center text-xs text-ink-400">You’re all caught up.</p>
      ) : null}
    </div>
  );
}

function OrdersLoading({ message }: { message: string }) {
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-5xl px-4 py-16 text-center text-sm font-semibold text-ink-500">
      {message}
    </div>
  );
}

function OrdersMessage({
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
