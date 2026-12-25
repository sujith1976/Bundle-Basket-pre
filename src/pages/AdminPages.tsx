import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock3,
  Package,
  RefreshCw,
  ShieldAlert,
  Store,
  Users,
  XCircle,
} from 'lucide-react';
import {
  approveVendorApplication,
  getAdminOverview,
  getAdminProductModerationDetail,
  getAdminVendorApplications,
  getAdminVendors,
  getPendingProductReviews,
  rejectVendorApplication,
  refreshAdminProductImageUrl,
  reviewProductSubmission,
} from '@/services/adminService';
import type {
  AdminOverview,
  AdminProductModerationDetail,
  AdminVendorApplication,
  AdminVendorSummary,
  AdminPendingProductReview,
} from '@/services/adminService';
import { AdminPageLayout } from '@/components/AdminWorkspace';

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

function useAdminData<T>(loader: () => Promise<T>, dependency = '') {
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' });

  const reload = useCallback(() => setRetry((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    loader().then(
      (data) => { if (active) setState({ status: 'ready', data }); },
      (error: unknown) => {
        if (active) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : 'The administrator data could not be loaded.',
          });
        }
      },
    );
    return () => { active = false; };
  }, [loader, retry, dependency]);

  return { state, reload };
}

function LoadPanel<T>({
  state,
  onRetry,
  children,
}: {
  state: LoadState<T>;
  onRetry: () => void;
  children: (data: T) => ReactNode;
}) {
  if (state.status === 'loading') {
    return <div role="status" className="rounded-2xl border border-ink-100 bg-white p-8 text-center text-sm font-semibold text-ink-500">Loading authorized platform data…</div>;
  }
  if (state.status === 'error') {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
        <p role="alert" className="flex items-center gap-2 text-sm font-semibold text-rose-800"><AlertCircle className="h-4 w-4" />{state.message}</p>
        <button type="button" onClick={onRetry} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-ink-700 shadow-sm">
          <RefreshCw className="h-4 w-4" />Retry
        </button>
      </div>
    );
  }
  return <>{children(state.data)}</>;
}

function CountCard({ label, value, icon: Icon }: { label: string; value: number; icon: typeof Store }) {
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon className="h-5 w-5" /></span>
      <p className="mt-4 text-sm font-semibold text-ink-500">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold text-ink-900">{value.toLocaleString()}</p>
    </div>
  );
}

export function AdminDashboardPage() {
  const loader = useCallback(() => getAdminOverview(), []);
  const { state, reload } = useAdminData<AdminOverview>(loader);
  return (
    <AdminPageLayout title="Platform overview" subtitle="A snapshot of the vendor and product data currently available to trusted platform administrators.">
      <LoadPanel state={state} onRetry={reload}>
        {(overview) => (
          <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <CountCard label="Approved vendors" value={overview.approvedVendorCount} icon={Store} />
              <CountCard label="Pending applications" value={overview.pendingApplicationCount} icon={Building2} />
              <CountCard label="Pending product reviews" value={overview.pendingProductReviewCount} icon={Clock3} />
              <CountCard label="Published products" value={overview.publishedProductCount} icon={Package} />
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Total and suspended-vendor counts are unavailable under current vendor RLS. No trusted vendor-suspension RPC exists, so vendor status changes are intentionally not offered.</p>
            </div>
            <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink-900">Recent product moderation</h2>
                  <p className="mt-1 text-sm text-ink-500">Latest approved and rejected product submissions.</p>
                </div>
                <Link to="/admin/products" className="text-sm font-bold text-brand-700 hover:text-brand-800">Review queue</Link>
              </div>
              {overview.recentModeration.length === 0 ? (
                <p className="mt-6 rounded-xl bg-ink-50 p-4 text-sm text-ink-500">No completed product moderation activity is available.</p>
              ) : (
                <div className="mt-5 divide-y divide-ink-100">
                  {overview.recentModeration.map((submission) => (
                    <Link key={submission.id} to={`/admin/products/${submission.product_id}`} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                      <div>
                        <p className="text-sm font-bold text-ink-800">Product {submission.product_id.slice(0, 8)} · {formatLabel(submission.submission_type)}</p>
                        <p className="mt-1 text-xs text-ink-500">{submission.reviewed_at ? formatDate(submission.reviewed_at) : 'Review date unavailable'}</p>
                      </div>
                      <StatusBadge status={submission.status} />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </LoadPanel>
    </AdminPageLayout>
  );
}

export function AdminVendorApplicationsPage() {
  const loader = useCallback(() => getAdminVendorApplications(), []);
  const { state, reload } = useAdminData<AdminVendorApplication[]>(loader);
  const [filter, setFilter] = useState('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const runReview = async (
    application: AdminVendorApplication,
    decision: 'approve' | 'reject',
    form: HTMLFormElement,
  ) => {
    if (busyId) return;
    const values = new FormData(form);
    const vendorImageUrl = String(values.get('vendorImageUrl') ?? '');
    const reason = String(values.get('rejectionReason') ?? '');
    setBusyId(application.id);
    setNotice(null);
    try {
      if (decision === 'approve') {
        await approveVendorApplication(application.id, vendorImageUrl);
        setNotice({ kind: 'success', text: `${application.business_name} was approved.` });
      } else {
        await rejectVendorApplication(application.id, reason);
        setNotice({ kind: 'success', text: `${application.business_name} was rejected.` });
      }
      reload();
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'The application could not be reviewed.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminPageLayout title="Vendor applications" subtitle="Review application details and use the transactional database review operations to approve or reject vendors.">
      {notice && <FeedbackNotice notice={notice} />}
      <LoadPanel state={state} onRetry={reload}>
        {(applications) => {
          const visible = applications.filter((application) => filter === 'all' || application.status === filter);
          return (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-500">{visible.length} application{visible.length === 1 ? '' : 's'}</p>
                <select aria-label="Filter applications" value={filter} onChange={(event) => setFilter(event.target.value)} className={selectClass}>
                  <option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All statuses</option>
                </select>
              </div>
              {visible.length === 0 ? <EmptyPanel message={`No ${filter === 'all' ? '' : `${filter} `}vendor applications found.`} /> : (
                <div className="space-y-4">
                  {visible.map((application) => (
                    <article key={application.id} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h2 className="font-display text-lg font-bold text-ink-900">{application.business_name}</h2>
                          <p className="mt-1 text-sm text-ink-500">{application.business_type} · Submitted {formatDate(application.submitted_at)}</p>
                        </div>
                        <StatusBadge status={application.status} />
                      </div>
                      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                        <Detail label="Contact person" value={application.contact_person_name} />
                        <Detail label="Email" value={application.contact_email} />
                        <Detail label="Phone" value={application.contact_phone} />
                        <Detail label="Location" value={application.business_location} />
                        <Detail label="Website" value={application.website_url || 'Not provided'} />
                        <Detail label="Application ID" value={application.id} />
                      </dl>
                      <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink-600">{application.business_description}</p>
                      {application.rejection_reason && <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"><strong>Rejection reason:</strong> {application.rejection_reason}</p>}
                      {application.status === 'pending' && (
                        <form
                          className="mt-5 grid gap-3 border-t border-ink-100 pt-5"
                          onSubmit={(event) => event.preventDefault()}
                        >
                          <label className="text-sm font-semibold text-ink-700">
                            Vendor image URL (HTTPS)
                            <input name="vendorImageUrl" type="url" required maxLength={2048} placeholder="https://example.com/vendor-image.jpg" className={inputClass} />
                          </label>
                          <label className="text-sm font-semibold text-ink-700">
                            Rejection reason (required only to reject)
                            <textarea name="rejectionReason" maxLength={2000} rows={2} className={inputClass} placeholder="Explain what needs to be addressed." />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <button type="button" disabled={busyId !== null} onClick={(event) => { const form = event.currentTarget.form; if (form) void runReview(application, 'approve', form); }} className={buttonPrimary}>
                              {busyId === application.id ? 'Saving…' : 'Approve application'}
                            </button>
                            <button type="button" disabled={busyId !== null} onClick={(event) => { const form = event.currentTarget.form; if (form) void runReview(application, 'reject', form); }} className={buttonSecondary}>
                              Reject application
                            </button>
                          </div>
                        </form>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          );
        }}
      </LoadPanel>
    </AdminPageLayout>
  );
}

export function AdminVendorsPage() {
  const loader = useCallback(() => getAdminVendors(), []);
  const { state, reload } = useAdminData<AdminVendorSummary[]>(loader);
  const [query, setQuery] = useState('');
  return (
    <AdminPageLayout title="Vendors" subtitle="Vendor records visible through current administrator RLS policies, with product and membership summaries.">
      <div className="mb-5">
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search vendor or location" aria-label="Search vendors" className={`${inputClass} max-w-md`} />
      </div>
      <LoadPanel state={state} onRetry={reload}>
        {(vendors) => {
          const visible = vendors.filter((vendor) => `${vendor.name} ${vendor.location} ${vendor.status}`.toLowerCase().includes(query.trim().toLowerCase()));
          return visible.length === 0 ? <EmptyPanel message={vendors.length ? 'No vendors match your search.' : 'No administrator-visible vendor records are available.'} /> : (
            <div className="grid gap-4 lg:grid-cols-2">
              {visible.map((vendor) => (
                <article key={vendor.id} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <div><h2 className="font-display text-lg font-bold text-ink-900">{vendor.name}</h2><p className="mt-1 text-sm text-ink-500">{vendor.location || 'Location not provided'}</p></div>
                    <StatusBadge status={vendor.status} />
                  </div>
                  <p className="mt-4 text-xs text-ink-500">Created {formatDate(vendor.createdAt)}</p>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <MiniCount label="Published" value={vendor.productCounts.published} />
                    <MiniCount label="In review" value={vendor.productCounts.pending_review} />
                    <MiniCount label="Drafts" value={vendor.productCounts.draft} />
                    <MiniCount label="Owners" value={vendor.membershipCounts.owner} />
                    <MiniCount label="Managers" value={vendor.membershipCounts.manager} />
                    <MiniCount label="Staff" value={vendor.membershipCounts.staff} />
                  </div>
                  <p className="mt-4 text-xs text-ink-500">{vendor.inactiveMembershipCount} inactive membership{vendor.inactiveMembershipCount === 1 ? '' : 's'}</p>
                </article>
              ))}
            </div>
          );
        }}
      </LoadPanel>
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
        <p>Current policies expose approved vendor records. A trusted vendor-suspension RPC is not present, so this dashboard does not show a complete suspended-vendor directory or offer vendor status changes.</p>
      </div>
    </AdminPageLayout>
  );
}

export function AdminProductReviewsPage() {
  const loader = useCallback(() => getPendingProductReviews(), []);
  const { state, reload } = useAdminData<AdminPendingProductReview[]>(loader);
  const [query, setQuery] = useState('');
  return (
    <AdminPageLayout title="Product review queue" subtitle="Inspect pending vendor submissions and review them through the existing protected moderation RPC.">
      <div className="mb-5">
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search product, vendor or description" aria-label="Search product reviews" className={`${inputClass} max-w-md`} />
      </div>
      <LoadPanel state={state} onRetry={reload}>
        {(reviews) => {
          const visible = reviews.filter(({ submission, vendorName }) => `${submission.proposed_name ?? ''} ${submission.proposed_description ?? ''} ${vendorName ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()));
          return visible.length === 0 ? <EmptyPanel message={reviews.length ? 'No pending reviews match your search.' : 'The product review queue is clear.'} /> : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visible.map(({ submission, vendorName, imageUrl }) => (
                <Link key={submission.id} to={`/admin/products/${submission.product_id}`} className="group overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card transition-shadow hover:shadow-card-hover">
                  <AdminSignedImage
                    path={submission.proposed_image_storage_path}
                    initialUrl={imageUrl}
                    alt=""
                    className="h-48 w-full bg-ink-50 object-cover"
                  />
                  <div className="p-5">
                    <p className="text-xs font-bold uppercase tracking-wide text-brand-700">{formatLabel(submission.submission_type)}</p>
                    <h2 className="mt-1 font-display text-lg font-bold text-ink-900 group-hover:text-brand-700">{submission.proposed_name || 'Product update'}</h2>
                    <p className="mt-1 text-sm text-ink-500">{vendorName || 'Vendor unavailable'} · {formatDate(submission.submitted_at)}</p>
                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-600">{submission.proposed_description || 'No proposed description.'}</p>
                    <span className="mt-4 inline-block text-sm font-bold text-brand-700">Review submission →</span>
                  </div>
                </Link>
              ))}
            </div>
          );
        }}
      </LoadPanel>
    </AdminPageLayout>
  );
}

export function AdminProductDetailPage() {
  const { productId = '' } = useParams();
  const loader = useCallback(() => getAdminProductModerationDetail(productId), [productId]);
  const { state, reload } = useAdminData<AdminProductModerationDetail>(loader, productId);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const review = async (submissionId: string, decision: 'approved' | 'rejected', form: HTMLFormElement) => {
    if (busyId) return;
    const reason = String(new FormData(form).get('reason') ?? '');
    setBusyId(submissionId);
    setNotice(null);
    try {
      await reviewProductSubmission(submissionId, decision, reason);
      setNotice({ kind: 'success', text: `Submission ${decision}.` });
      reload();
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'The submission could not be reviewed.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminPageLayout title="Product moderation" subtitle="Review product content and submission history. Approval and rejection use the database's protected review operation.">
      <Link to="/admin/products" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-brand-700 hover:text-brand-800"><ArrowLeft className="h-4 w-4" />Back to review queue</Link>
      {notice && <FeedbackNotice notice={notice} />}
      <LoadPanel state={state} onRetry={reload}>
        {(detail) => (
          <div className="space-y-6">
            <section className="grid gap-5 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:grid-cols-[minmax(0,1fr)_minmax(220px,360px)] sm:p-6">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-display text-xl font-bold text-ink-900">{detail.product.name}</h2>
                  <StatusBadge status={detail.product.status} />
                </div>
                <p className="mt-2 text-sm text-ink-500">{detail.vendorName || 'Vendor unavailable'} · Product {detail.product.id}</p>
                <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-ink-700">{detail.product.description || 'No current description.'}</p>
                <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <Detail label="Price" value={formatMoney(detail.product.price)} />
                  <Detail label="Original price" value={detail.product.original_price === null ? 'Not set' : formatMoney(detail.product.original_price)} />
                  <Detail label="Reviewed" value={detail.product.reviewed_at ? formatDate(detail.product.reviewed_at) : 'Not reviewed'} />
                  <Detail label="Rejection reason" value={detail.product.rejection_reason || 'None'} />
                </dl>
              </div>
              <AdminSignedImage
                path={detail.productImageUrl ? detail.product.image_storage_path ?? '' : ''}
                initialUrl={detail.productImageUrl}
                alt=""
                className="max-h-72 min-h-40 w-full rounded-xl bg-ink-50 object-contain"
              />
            </section>
            <section>
              <h2 className="mb-4 font-display text-lg font-bold text-ink-900">Submission and review history</h2>
              {detail.submissions.length === 0 ? <EmptyPanel message="No submission history is visible for this product." /> : (
                <div className="space-y-4">
                  {detail.submissions.map((submission) => (
                    <article key={submission.id} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div><h3 className="font-bold text-ink-900">{submission.proposed_name || 'Product update'}</h3><p className="mt-1 text-xs text-ink-500">{formatLabel(submission.submission_type)} · Submitted {formatDate(submission.submitted_at)}</p></div>
                        <StatusBadge status={submission.status} />
                      </div>
                      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
                        <div>
                          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-600">{submission.proposed_description || 'No proposed description.'}</p>
                          <p className="mt-3 text-xs text-ink-500">Tags: {submission.proposed_tags.length ? submission.proposed_tags.join(', ') : 'None'}</p>
                          <p className="mt-3 text-xs text-ink-500">Categories: {submission.proposed_category_ids.length ? submission.proposed_category_ids.join(', ') : 'None'}</p>
                          <p className="mt-1 text-xs text-ink-500">Purposes: {submission.proposed_purpose_ids.length ? submission.proposed_purpose_ids.join(', ') : 'None'}</p>
                          {submission.rejection_reason && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"><strong>Rejection reason:</strong> {submission.rejection_reason}</p>}
                        </div>
                        <AdminSignedImage
                          path={submission.status === 'pending' ? submission.proposed_image_storage_path : ''}
                          initialUrl={submission.imageUrl}
                          alt=""
                          className="h-44 w-full rounded-xl bg-ink-50 object-contain"
                        />
                      </div>
                      {submission.status === 'pending' && (
                        <form className="mt-5 border-t border-ink-100 pt-5" onSubmit={(event) => event.preventDefault()}>
                          <label className="block text-sm font-semibold text-ink-700">
                            Rejection reason (required to reject)
                            <textarea name="reason" maxLength={2000} rows={2} className={inputClass} placeholder="Explain what needs to be changed." />
                          </label>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" disabled={busyId !== null} onClick={(event) => { const form = event.currentTarget.form; if (form) void review(submission.id, 'approved', form); }} className={buttonPrimary}>{busyId === submission.id ? 'Saving…' : 'Approve submission'}</button>
                            <button type="button" disabled={busyId !== null} onClick={(event) => { const form = event.currentTarget.form; if (form) void review(submission.id, 'rejected', form); }} className={buttonSecondary}>Reject submission</button>
                          </div>
                        </form>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </LoadPanel>
    </AdminPageLayout>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(value);
}

function formatLabel(value: string): string {
  return value.replace(/_/g, ' ');
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-ink-400">{label}</dt><dd className="mt-1 break-words text-sm text-ink-700">{value}</dd></div>;
}

function MiniCount({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl bg-ink-50 p-3"><p className="text-xs text-ink-500">{label}</p><p className="mt-1 text-lg font-bold text-ink-800">{value}</p></div>;
}

function StatusBadge({ status }: { status: string }) {
  const successful = ['approved', 'published', 'active', 'delivered'].includes(status);
  const caution = ['pending', 'pending_review', 'processing', 'shipped'].includes(status);
  const className = successful ? 'bg-emerald-50 text-emerald-800' : caution ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-800';
  const Icon = successful ? CheckCircle2 : caution ? Clock3 : XCircle;
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold capitalize ${className}`}><Icon className="h-3.5 w-3.5" />{formatLabel(status)}</span>;
}

function EmptyPanel({ message }: { message: string }) {
  return <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-9 text-center"><Users className="mx-auto h-7 w-7 text-ink-300" /><p className="mt-3 text-sm font-semibold text-ink-600">{message}</p></div>;
}

function FeedbackNotice({ notice }: { notice: { kind: 'success' | 'error'; text: string } }) {
  const success = notice.kind === 'success';
  return <div role={success ? 'status' : 'alert'} className={`mb-5 flex items-center gap-2 rounded-xl p-4 text-sm font-semibold ${success ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
    {success ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}{notice.text}
  </div>;
}

function AdminSignedImage({
  path,
  initialUrl,
  alt,
  className,
}: {
  path: string;
  initialUrl: string;
  alt: string;
  className: string;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [hasRetried, setHasRetried] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setUrl(initialUrl);
    setHasRetried(false);
    setError(null);
    if (path && !initialUrl) {
      setIsRefreshing(true);
      void refreshAdminProductImageUrl(path).then(
        (signedUrl) => { if (active) setUrl(signedUrl); },
        (cause: unknown) => {
          if (active) {
            setError(cause instanceof Error ? cause.message : 'The product image could not be signed.');
          }
        },
      ).finally(() => {
        if (active) setIsRefreshing(false);
      });
    } else {
      setIsRefreshing(false);
    }
    return () => { active = false; };
  }, [initialUrl, path]);

  const handleImageError = async () => {
    if (!path || hasRetried) {
      setUrl('');
      setError('This image is unavailable under current access policies.');
      return;
    }
    setHasRetried(true);
    setIsRefreshing(true);
    setUrl('');
    try {
      setUrl(await refreshAdminProductImageUrl(path));
    } catch (cause: unknown) {
      setUrl('');
      setError(cause instanceof Error ? cause.message : 'The product image could not be refreshed.');
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!url) {
    return (
      <div role={error ? 'status' : undefined} className={`flex items-center justify-center bg-ink-50 px-4 text-center text-sm text-ink-400 ${className}`}>
        {isRefreshing ? 'Refreshing secure image…' : error ?? 'Image unavailable'}
      </div>
    );
  }
  return <img src={url} alt={alt} onError={() => void handleImageError()} className={className} />;
}

const inputClass = 'mt-1.5 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-sm font-normal text-ink-800 outline-none placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100';
const selectClass = 'rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-ink-700 outline-none focus:border-brand-500';
const buttonPrimary = 'rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60';
const buttonSecondary = 'rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-bold text-ink-700 hover:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-60';
