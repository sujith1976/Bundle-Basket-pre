import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Package, RefreshCw, Search, Truck } from 'lucide-react';
import {
  VendorMembershipPicker,
  VendorPageLayout,
} from '@/components/VendorWorkspace';
import { useVendorMemberships } from '@/hooks/useVendorMemberships';
import {
  getVendorFulfillmentOrders,
  updateVendorFulfillmentStatus,
} from '@/services/vendorOrderService';
import type {
  VendorFulfillmentOrder,
} from '@/services/vendorOrderService';
import { useAuth } from '@/store/AuthContext';

type FulfillmentStatus = VendorFulfillmentOrder['fulfillment_status'];
type OrderLoadState = {
  vendorId: string | null;
  orders: VendorFulfillmentOrder[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
};
type StatusFilter = 'all' | FulfillmentStatus;

const FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All fulfilment statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
];

const NEXT_STATUS: Partial<Record<FulfillmentStatus, Exclude<FulfillmentStatus, 'pending'>>> = {
  pending: 'processing',
  processing: 'shipped',
  shipped: 'delivered',
};

function formatMoney(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value);
}

function formatOrderDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function useSelectedVendor() {
  const { user } = useAuth();
  const membershipsState = useVendorMemberships(user?.id ?? '');
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedVendorId = searchParams.get('vendor') ?? '';
  const selectedMembership = membershipsState.memberships.find(
    (membership) => membership.vendorId === requestedVendorId,
  ) ?? membershipsState.memberships[0];
  const selectedVendorId = selectedMembership?.vendorId;

  useEffect(() => {
    if (
      membershipsState.status === 'ready'
      && selectedVendorId
      && requestedVendorId !== selectedVendorId
    ) {
      setSearchParams({ vendor: selectedVendorId }, { replace: true });
    }
  }, [membershipsState.status, requestedVendorId, selectedVendorId, setSearchParams]);

  return { membershipsState, selectedMembership, selectedVendorId, setSearchParams };
}

export function VendorOrdersPage() {
  const { membershipsState, selectedMembership, selectedVendorId, setSearchParams } = useSelectedVendor();
  const [orderState, setOrderState] = useState<OrderLoadState>({
    vendorId: null,
    orders: [],
    status: 'idle',
    error: null,
  });
  const requestIdRef = useRef(0);
  const [retryVersion, setRetryVersion] = useState(0);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const loadOrders = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!selectedVendorId) {
      setOrderState({ vendorId: null, orders: [], status: 'idle', error: null });
      return;
    }
    setOrderState({ vendorId: selectedVendorId, orders: [], status: 'loading', error: null });
    try {
      const orders = await getVendorFulfillmentOrders(selectedVendorId);
      if (requestId === requestIdRef.current) {
        setOrderState({ vendorId: selectedVendorId, orders, status: 'ready', error: null });
      }
    } catch (cause: unknown) {
      if (requestId === requestIdRef.current) {
        setOrderState({
          vendorId: selectedVendorId,
          orders: [],
          status: 'error',
          error: cause instanceof Error ? cause.message : 'Unable to load vendor orders.',
        });
      }
    }
  }, [selectedVendorId]);

  useEffect(() => {
    if (membershipsState.status !== 'ready') return;
    void loadOrders();
    return () => { requestIdRef.current += 1; };
  }, [loadOrders, membershipsState.status, retryVersion]);

  const filteredOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const currentVendorOrders = orderState.vendorId === selectedVendorId ? orderState.orders : [];
    return currentVendorOrders.filter((order) => {
      if (statusFilter !== 'all' && order.fulfillment_status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      const searchable = [
        order.order_number,
        order.recipient_name,
        ...order.items.map((item) => item.productName),
      ].join(' ').toLocaleLowerCase();
      return searchable.includes(normalizedQuery);
    });
  }, [orderState.orders, orderState.vendorId, query, selectedVendorId, statusFilter]);

  return (
    <VendorPageLayout title="Vendor orders" subtitle="View only orders and item lines attributed to your selected vendor.">
      <VendorMembershipState
        state={membershipsState}
        emptyText="An active membership with an approved vendor is required to view fulfilment orders."
      />
      {membershipsState.status === 'ready' && selectedMembership && selectedVendorId && (
        <>
          <div className="mb-5">
            <VendorMembershipPicker
              memberships={membershipsState.memberships}
              selectedVendorId={selectedVendorId}
              onChange={(vendorId) => setSearchParams({ vendor: vendorId })}
            />
          </div>

          <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900">
            Older order items without an immutable vendor attribution are intentionally not assigned to vendors.
          </p>

          <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px]">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search order number, recipient or product"
                className="w-full rounded-xl border border-ink-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-brand-400"
              />
            </label>
            <label>
              <span className="sr-only">Filter fulfilment status</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                className="w-full rounded-xl border border-ink-200 bg-white px-3 py-3 text-sm outline-none focus:border-brand-400"
              >
                {FILTER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>

          <OrderListState
            orderState={orderState}
            filteredOrders={filteredOrders}
            onRetry={() => setRetryVersion((version) => version + 1)}
            vendorId={selectedVendorId}
            isCurrentVendor={orderState.vendorId === selectedVendorId}
          />
        </>
      )}
    </VendorPageLayout>
  );
}

export function VendorOrderDetailPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const { membershipsState, selectedMembership, selectedVendorId, setSearchParams } = useSelectedVendor();
  const [orderState, setOrderState] = useState<OrderLoadState>({
    vendorId: null,
    orders: [],
    status: 'idle',
    error: null,
  });
  const requestIdRef = useRef(0);
  const selectedVendorIdRef = useRef(selectedVendorId);
  selectedVendorIdRef.current = selectedVendorId;
  const [retryVersion, setRetryVersion] = useState(0);
  const [notice, setNotice] = useState<string | null>(
    typeof location.state === 'object' && location.state !== null
      && 'notice' in location.state && typeof location.state.notice === 'string'
      ? location.state.notice
      : null,
  );
  const [isUpdating, setIsUpdating] = useState(false);
  const updatingRef = useRef(false);

  const loadOrders = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!selectedVendorId) {
      setOrderState({ vendorId: null, orders: [], status: 'idle', error: null });
      return;
    }
    setOrderState({ vendorId: selectedVendorId, orders: [], status: 'loading', error: null });
    try {
      const orders = await getVendorFulfillmentOrders(selectedVendorId);
      if (requestId === requestIdRef.current) {
        setOrderState({ vendorId: selectedVendorId, orders, status: 'ready', error: null });
      }
    } catch (cause: unknown) {
      if (requestId === requestIdRef.current) {
        setOrderState({
          vendorId: selectedVendorId,
          orders: [],
          status: 'error',
          error: cause instanceof Error ? cause.message : 'Unable to load this vendor order.',
        });
      }
    }
  }, [selectedVendorId]);

  useEffect(() => {
    if (membershipsState.status !== 'ready') return;
    void loadOrders();
    return () => { requestIdRef.current += 1; };
  }, [loadOrders, membershipsState.status, retryVersion]);

  const isCurrentVendor = orderState.vendorId === selectedVendorId;
  const visibleOrderState = isCurrentVendor
    ? orderState
    : { vendorId: selectedVendorId ?? null, orders: [], status: 'loading' as const, error: null };
  const order = visibleOrderState.status === 'ready'
    ? visibleOrderState.orders.find((candidate) => candidate.order_id === orderId)
    : undefined;
  const nextStatus = order ? NEXT_STATUS[order.fulfillment_status] : undefined;

  const handleNextStatus = async () => {
    if (!order || !selectedVendorId || !nextStatus || updatingRef.current) return;
    const updateVendorId = selectedVendorId;
    const label = fulfillmentStatusLabel(nextStatus);
    if (!window.confirm(`Mark order ${order.order_number} as ${label.toLocaleLowerCase()}?`)) return;

    updatingRef.current = true;
    setIsUpdating(true);
    setNotice(null);
    setOrderState((current) => ({ ...current, error: null }));
    try {
      await updateVendorFulfillmentStatus(updateVendorId, order.order_id, nextStatus);
      if (selectedVendorIdRef.current === updateVendorId) {
        setNotice(`Fulfilment updated to ${label.toLocaleLowerCase()}.`);
        await loadOrders();
      }
    } catch (cause: unknown) {
      const message = cause instanceof Error ? cause.message : 'Unable to update fulfilment status.';
      if (selectedVendorIdRef.current === updateVendorId) {
        setOrderState((current) => ({ ...current, error: message }));
        await loadOrders();
        setOrderState((current) => ({ ...current, error: message }));
      }
    } finally {
      updatingRef.current = false;
      setIsUpdating(false);
    }
  };

  return (
    <VendorPageLayout title="Order fulfilment" subtitle="Review this vendor's attributed items and advance fulfilment one step at a time.">
      <VendorMembershipState
        state={membershipsState}
        emptyText="An active membership with an approved vendor is required to view fulfilment orders."
      />
      {membershipsState.status === 'ready' && selectedMembership && selectedVendorId && (
        <>
          <div className="mb-5">
            <VendorMembershipPicker
              memberships={membershipsState.memberships}
              selectedVendorId={selectedVendorId}
              onChange={(vendorId) => setSearchParams({ vendor: vendorId })}
            />
          </div>
          <Link
            to={`/vendor/orders?vendor=${encodeURIComponent(selectedVendorId)}`}
            className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-ink-600 hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" /> Back to vendor orders
          </Link>
          {notice && (
            <p role="status" aria-live="polite" className="mb-4 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">
              {notice}
            </p>
          )}
          {visibleOrderState.status === 'loading' && <LoadingMessage text="Loading order details…" />}
          {visibleOrderState.status === 'error' && (
            <RetryPanel message={visibleOrderState.error ?? 'Unable to load this order.'} onRetry={() => setRetryVersion((value) => value + 1)} />
          )}
          {visibleOrderState.status === 'ready' && !order && (
            <div className="rounded-2xl border border-ink-100 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-ink-900">Order unavailable</h2>
              <p className="mt-2 text-sm text-ink-500">
                This order is unavailable for the selected vendor. It may belong to another vendor, be cancelled, or have no attributable items.
              </p>
            </div>
          )}
          {order && (
            <article className="rounded-3xl border border-ink-100 bg-white p-5 shadow-card sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink-100 pb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-400">Order</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-ink-900">{order.order_number}</h2>
                  <p className="mt-1 text-sm text-ink-500">{formatOrderDate(order.ordered_at)}</p>
                </div>
                <FulfillmentStatusBadge status={order.fulfillment_status} />
              </div>

              <div className="grid gap-6 py-5 lg:grid-cols-2">
                <section>
                  <h3 className="font-display text-base font-bold text-ink-900">Your attributed items</h3>
                  <ul className="mt-3 divide-y divide-ink-100">
                    {order.items.map((item) => (
                      <li key={item.itemId} className="flex flex-wrap items-start justify-between gap-3 py-3">
                        <div>
                          <p className="font-semibold text-ink-800">{item.productName}</p>
                          <p className="mt-1 text-sm text-ink-500">
                            {item.quantity} × {formatMoney(item.unitPrice)}
                          </p>
                        </div>
                        <p className="text-sm font-bold text-ink-900">{formatMoney(item.lineTotal)}</p>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 flex justify-between border-t border-ink-100 pt-3 text-sm font-bold text-ink-900">
                    <span>Your item subtotal</span>
                    <span>{formatMoney(order.items.reduce((sum, item) => sum + item.lineTotal, 0))}</span>
                  </p>
                </section>

                <section>
                  <h3 className="font-display text-base font-bold text-ink-900">Delivery details</h3>
                  <div className="mt-3 rounded-2xl bg-ink-50 p-4 text-sm text-ink-700">
                    <p className="font-semibold text-ink-900">{order.recipient_name}</p>
                    <p className="mt-1">{order.recipient_phone}</p>
                    <p className="mt-3 flex gap-2 leading-relaxed">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                      <span>
                        {order.address_line1}
                        {order.address_line2 && <> · {order.address_line2}</>}
                        {order.landmark && <> · {order.landmark}</>}
                        <br />
                        {[order.city, order.state, order.postal_code, order.country].filter(Boolean).join(', ')}
                      </span>
                    </p>
                  </div>
                </section>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-ink-100 pt-5">
                <p className="text-sm text-ink-500">
                  Fulfilment changes do not modify customer order or payment status.
                </p>
                {nextStatus ? (
                  <button
                    type="button"
                    onClick={() => void handleNextStatus()}
                    disabled={isUpdating}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:cursor-wait disabled:opacity-60"
                  >
                    <Truck className="h-4 w-4" />
                    {isUpdating ? 'Updating…' : `Mark ${fulfillmentStatusLabel(nextStatus).toLocaleLowerCase()}`}
                  </button>
                ) : (
                  <p className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800">
                    <Package className="h-4 w-4" /> Fulfilment complete
                  </p>
                )}
              </div>
              {visibleOrderState.error && (
                <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                  {visibleOrderState.error} The latest status has been refreshed; retry only if the next action is still available.
                </p>
              )}
              <p className="mt-4 text-xs text-ink-400">
                The authorized order RPC does not currently return fulfilment transition timestamps.
              </p>
            </article>
          )}
        </>
      )}
    </VendorPageLayout>
  );
}

function VendorMembershipState({
  state,
  emptyText,
}: {
  state: ReturnType<typeof useSelectedVendor>['membershipsState'];
  emptyText: string;
}) {
  if (state.status === 'loading') return <LoadingMessage text="Checking approved vendor memberships…" />;
  if (state.status === 'error') {
    return <RetryPanel message={state.error} onRetry={state.retry} />;
  }
  if (state.memberships.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-8 text-center">
        <Package className="mx-auto h-8 w-8 text-ink-300" />
        <h2 className="mt-3 font-display text-lg font-bold text-ink-900">No active vendor membership</h2>
        <p className="mt-2 text-sm text-ink-500">{emptyText}</p>
        <Link to="/vendor" className="mt-4 inline-flex text-sm font-bold text-brand-700 hover:underline">
          View vendor applications
        </Link>
      </div>
    );
  }
  return null;
}

function OrderListState({
  orderState,
  filteredOrders,
  onRetry,
  vendorId,
  isCurrentVendor,
}: {
  orderState: OrderLoadState;
  filteredOrders: VendorFulfillmentOrder[];
  onRetry: () => void;
  vendorId: string;
  isCurrentVendor: boolean;
}) {
  if (!isCurrentVendor) return <LoadingMessage text="Loading fulfilment orders…" />;
  if (orderState.status === 'loading') return <LoadingMessage text="Loading fulfilment orders…" />;
  if (orderState.status === 'error') {
    return <RetryPanel message={orderState.error ?? 'Unable to load vendor orders.'} onRetry={onRetry} />;
  }
  if (orderState.status !== 'ready') return null;
  if (filteredOrders.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
        <Package className="mx-auto h-8 w-8 text-ink-300" />
        <h2 className="mt-4 font-display text-lg font-bold text-ink-900">
          {orderState.orders.length === 0 ? 'No attributed fulfilment orders' : 'No matching orders'}
        </h2>
        <p className="mt-2 text-sm text-ink-500">
          {orderState.orders.length === 0
            ? 'New orders containing this vendor’s products will appear here.'
            : 'Change the search or status filter to see other orders.'}
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      {filteredOrders.map((order) => (
        <Link
          key={order.order_id}
          to={`/vendor/orders/${order.order_id}?vendor=${encodeURIComponent(vendorId)}`}
          className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition-colors hover:border-brand-200 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-display text-lg font-bold text-ink-900">{order.order_number}</p>
              <p className="mt-1 text-sm text-ink-500">{formatOrderDate(order.ordered_at)}</p>
            </div>
            <FulfillmentStatusBadge status={order.fulfillment_status} />
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-ink-400">Your items</p>
              <ul className="mt-2 space-y-1.5">
                {order.items.map((item) => (
                  <li key={item.itemId} className="flex flex-wrap justify-between gap-2 text-sm text-ink-700">
                    <span>{item.productName} <span className="text-ink-400">× {item.quantity}</span></span>
                    <span className="font-semibold">{formatMoney(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex gap-2 text-sm text-ink-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
              <span>
                <span className="font-semibold text-ink-800">{order.recipient_name}</span>
                <br />
                {[order.address_line1, order.city, order.state, order.postal_code].filter(Boolean).join(', ')}
              </span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

function FulfillmentStatusBadge({ status }: { status: FulfillmentStatus }) {
  const style: Record<FulfillmentStatus, string> = {
    pending: 'bg-amber-50 text-amber-800',
    processing: 'bg-sky-50 text-sky-800',
    shipped: 'bg-violet-50 text-violet-800',
    delivered: 'bg-emerald-50 text-emerald-800',
  };
  return <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${style[status]}`}>{fulfillmentStatusLabel(status)}</span>;
}

function fulfillmentStatusLabel(status: FulfillmentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function LoadingMessage({ text }: { text: string }) {
  return <p role="status" aria-live="polite" className="rounded-2xl bg-ink-50 p-5 text-sm text-ink-600">{text}</p>;
}

function RetryPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
      <p role="alert" className="text-sm text-rose-800">{message}</p>
      <button type="button" onClick={onRetry} className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-rose-800 underline">
        <RefreshCw className="h-3.5 w-3.5" /> Retry
      </button>
    </div>
  );
}
