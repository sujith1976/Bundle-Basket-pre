import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, Image as ImageIcon, Plus, RefreshCw, Search, Store } from 'lucide-react';
import {
  VendorMembershipPicker,
  VendorPageLayout,
  VendorProductImage,
} from '@/components/VendorWorkspace';
import { useVendorMemberships } from '@/hooks/useVendorMemberships';
import { getVendorProducts } from '@/services/vendorProductService';
import type { VendorProduct } from '@/services/vendorProductService';
import { useAuth } from '@/store/AuthContext';

type ProductStatusFilter = 'all' | VendorProduct['status'];
type ProductLoadState =
  | { status: 'idle' | 'loading'; products: VendorProduct[]; error: null }
  | { status: 'ready'; products: VendorProduct[]; error: null }
  | { status: 'error'; products: VendorProduct[]; error: string };

const PRODUCT_STATUSES: Array<{ value: ProductStatusFilter; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending_review', label: 'Pending review' },
  { value: 'published', label: 'Published' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'archived', label: 'Archived' },
];

export function VendorProductsPage() {
  const { user } = useAuth();
  const location = useLocation();
  const membershipsState = useVendorMemberships(user?.id ?? '');
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedVendorId = searchParams.get('vendor') ?? '';
  const selectedMembership = membershipsState.memberships.find(
    (membership) => membership.vendorId === requestedVendorId,
  ) ?? membershipsState.memberships[0];
  const selectedVendorId = selectedMembership?.vendorId;
  const [productsState, setProductsState] = useState<ProductLoadState>({
    status: 'idle',
    products: [],
    error: null,
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>('all');
  const [retryVersion, setRetryVersion] = useState(0);
  const notice = typeof location.state === 'object' && location.state !== null
    && 'notice' in location.state && typeof location.state.notice === 'string'
    ? location.state.notice
    : null;

  useEffect(() => {
    if (membershipsState.status === 'ready' && selectedVendorId
      && requestedVendorId !== selectedVendorId) {
      setSearchParams({ vendor: selectedVendorId }, { replace: true });
    }
  }, [membershipsState.status, requestedVendorId, selectedVendorId, setSearchParams]);

  useEffect(() => {
    if (!selectedVendorId) {
      setProductsState({ status: 'idle', products: [], error: null });
      return;
    }

    let active = true;
    setProductsState((current) => ({ status: 'loading', products: current.products, error: null }));
    void getVendorProducts(selectedVendorId).then((products) => {
      if (active) setProductsState({ status: 'ready', products, error: null });
    }).catch((cause: unknown) => {
      if (active) {
        setProductsState({
          status: 'error',
          products: [],
          error: cause instanceof Error ? cause.message : 'Unable to load vendor products.',
        });
      }
    });

    return () => { active = false; };
  }, [selectedVendorId, retryVersion]);

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return productsState.products.filter((product) => (
      (statusFilter === 'all' || product.status === statusFilter)
      && (!query || product.name.toLocaleLowerCase().includes(query))
    ));
  }, [productsState.products, search, statusFilter]);

  const changeVendor = (vendorId: string) => {
    setSearchParams({ vendor: vendorId });
  };

  return (
    <VendorPageLayout
      title="Product catalogue"
      subtitle="Search your vendor's products and review their current lifecycle status."
    >
      {membershipsState.status === 'loading' && (
        <p role="status" aria-live="polite" className="rounded-2xl bg-ink-50 p-5 text-sm text-ink-600">
          Loading your vendor memberships…
        </p>
      )}
      {membershipsState.status === 'error' && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          {membershipsState.error}
          <button type="button" onClick={membershipsState.retry} className="ml-3 font-bold underline">Retry</button>
        </div>
      )}
      {membershipsState.status === 'ready' && membershipsState.memberships.length === 0 && (
        <div className="rounded-3xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
          <Store className="mx-auto h-8 w-8 text-ink-300" />
          <h2 className="mt-4 font-display text-xl font-bold text-ink-900">No active vendor memberships</h2>
          <p className="mt-2 text-sm text-ink-500">An approved vendor membership is required to view product management.</p>
          <Link to="/vendor" className="mt-5 inline-flex rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
            View vendor applications
          </Link>
        </div>
      )}

      {membershipsState.status === 'ready' && selectedMembership && (
        <>
          {notice && (
            <p role="status" aria-live="polite" className="mb-4 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">
              {notice}
            </p>
          )}
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:flex-row sm:items-end sm:justify-between">
            <VendorMembershipPicker
              memberships={membershipsState.memberships}
              selectedVendorId={selectedMembership.vendorId}
              onChange={changeVendor}
            />
            {selectedMembership.role !== 'staff' && (
              <Link
                to={`/vendor/products/new?vendor=${encodeURIComponent(selectedMembership.vendorId)}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" /> Add product
              </Link>
            )}
          </div>

          <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search product names"
                className="w-full rounded-xl border border-ink-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-brand-400"
              />
            </label>
            <label>
              <span className="sr-only">Filter by product status</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as ProductStatusFilter)}
                className="w-full rounded-xl border border-ink-200 bg-white px-3 py-3 text-sm outline-none focus:border-brand-400"
              >
                {PRODUCT_STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>{status.label}</option>
                ))}
              </select>
            </label>
          </div>

          {productsState.status === 'loading' && (
            <p role="status" aria-live="polite" className="rounded-2xl bg-ink-50 p-5 text-sm text-ink-600">
              Loading products…
            </p>
          )}
          {productsState.status === 'error' && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
              <p role="alert" className="text-sm text-rose-800">{productsState.error}</p>
              <button
                type="button"
                onClick={() => setRetryVersion((version) => version + 1)}
                className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-rose-800 underline"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry loading products
              </button>
            </div>
          )}
          {productsState.status === 'ready' && visibleProducts.length === 0 && (
            <div className="rounded-3xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
              <Store className="mx-auto h-8 w-8 text-ink-300" />
              <h2 className="mt-4 font-display text-lg font-bold text-ink-900">
                {productsState.products.length === 0 ? 'No products yet' : 'No matching products'}
              </h2>
              <p className="mt-2 text-sm text-ink-500">
                {productsState.products.length === 0
                  ? 'Create a draft to start adding products to your vendor catalogue.'
                  : 'Try a different product name or lifecycle filter.'}
              </p>
              {productsState.products.length === 0 && selectedMembership.role !== 'staff' && (
                <Link
                  to={`/vendor/products/new?vendor=${encodeURIComponent(selectedMembership.vendorId)}`}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" /> Create product
                </Link>
              )}
            </div>
          )}
          {productsState.status === 'ready' && visibleProducts.length > 0 && (
            <div className="grid gap-3">
              {visibleProducts.map((product) => (
                <ProductListItem
                  key={product.id}
                  product={product}
                  vendorId={selectedMembership.vendorId}
                />
              ))}
            </div>
          )}
        </>
      )}
    </VendorPageLayout>
  );
}

function ProductListItem({ product, vendorId }: { product: VendorProduct; vendorId: string }) {
  const latestSubmission = product.submissions[0];
  const hasPendingChange = latestSubmission?.status === 'pending'
    && latestSubmission.submission_type === 'change';

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:flex-row sm:items-center">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-ink-50 text-ink-300">
        {product.imageSrc || product.image_storage_path
          ? (
            <VendorProductImage
              path={product.image_storage_path}
              initialUrl={product.imageSrc}
              alt=""
              containerClassName="h-full w-full"
              imageClassName="h-full w-full object-cover"
            />
          )
          : <ImageIcon className="h-6 w-6" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate font-semibold text-ink-900">{product.name}</h2>
          <ProductStatusBadge status={product.status} />
        </div>
        <p className="mt-1 text-sm text-ink-500">
          ₹{Number(product.price).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          <span className="mx-2 text-ink-300">·</span>
          {product.stock_quantity === null
            ? `Quantity untracked · ${product.in_stock ? 'Available' : 'Unavailable'}`
            : `${product.stock_quantity} in stock · ${product.in_stock ? 'Available' : 'Unavailable'}`}
        </p>
        {hasPendingChange && (
          <p className="mt-1 text-xs font-semibold text-amber-700">Product edits awaiting review; published listing remains live.</p>
        )}
        {product.status === 'rejected' && product.rejection_reason && (
          <p className="mt-1 line-clamp-1 text-xs text-rose-700">Reason: {product.rejection_reason}</p>
        )}
      </div>
      <Link
        to={`/vendor/products/${product.id}?vendor=${encodeURIComponent(vendorId)}`}
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-bold text-ink-700 hover:border-brand-300 hover:text-brand-700"
      >
        Manage <ArrowRight className="h-4 w-4" />
      </Link>
    </article>
  );
}

export function ProductStatusBadge({ status }: { status: VendorProduct['status'] }) {
  const styles: Record<VendorProduct['status'], string> = {
    draft: 'bg-ink-100 text-ink-700',
    pending_review: 'bg-amber-50 text-amber-800',
    published: 'bg-emerald-50 text-emerald-800',
    rejected: 'bg-rose-50 text-rose-800',
    archived: 'bg-slate-100 text-slate-600',
  };
  const label = status === 'pending_review'
    ? 'Pending review'
    : status.charAt(0).toUpperCase() + status.slice(1);
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${styles[status]}`}>{label}</span>;
}
