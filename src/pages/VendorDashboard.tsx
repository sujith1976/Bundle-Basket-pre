import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, CircleAlert, PackageCheck, Plus, Store } from 'lucide-react';
import { VendorPageLayout } from '@/components/VendorWorkspace';
import { useVendorMemberships } from '@/hooks/useVendorMemberships';
import { getVendorProductStats } from '@/services/vendorProductService';
import type { VendorProductStats } from '@/services/vendorProductService';
import { useAuth } from '@/store/AuthContext';

export function VendorDashboardPage() {
  const { user } = useAuth();
  const membershipsState = useVendorMemberships(user?.id ?? '');
  const [statsByVendor, setStatsByVendor] = useState<Record<string, VendorProductStats>>({});
  const [statsError, setStatsError] = useState<string | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [statsRetry, setStatsRetry] = useState(0);

  useEffect(() => {
    if (membershipsState.status !== 'ready' || membershipsState.memberships.length === 0) {
      setStatsByVendor({});
      setStatsError(null);
      return;
    }

    let active = true;
    setIsLoadingStats(true);
    setStatsError(null);
    void Promise.all(membershipsState.memberships.map(async (membership) => [
      membership.vendorId,
      await getVendorProductStats(membership.vendorId),
    ] as const)).then((results) => {
      if (active) setStatsByVendor(Object.fromEntries(results));
    }).catch((cause: unknown) => {
      if (active) {
        setStatsError(cause instanceof Error ? cause.message : 'Unable to load vendor statistics.');
      }
    }).finally(() => {
      if (active) setIsLoadingStats(false);
    });

    return () => { active = false; };
  }, [membershipsState.memberships, membershipsState.status, statsRetry]);

  return (
    <VendorPageLayout
      title="Vendor dashboard"
      subtitle="Manage your approved vendor workspace, products and inventory."
    >
      {membershipsState.status === 'loading' && (
        <p role="status" aria-live="polite" className="rounded-2xl bg-ink-50 p-5 text-sm text-ink-600">
          Loading your vendor memberships…
        </p>
      )}

      {membershipsState.status === 'error' && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <p role="alert" className="text-sm text-rose-800">{membershipsState.error}</p>
          <button type="button" onClick={membershipsState.retry} className="mt-3 text-sm font-bold text-rose-800 underline">
            Retry
          </button>
        </div>
      )}

      {membershipsState.status === 'ready' && membershipsState.memberships.length === 0 && (
        <div className="rounded-3xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Store className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-display text-xl font-bold text-ink-900">No active vendor memberships</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-500">
            Vendor tools appear here after you have an active membership with an approved vendor.
          </p>
          <Link to="/vendor" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
            View vendor applications <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {membershipsState.status === 'ready' && membershipsState.memberships.length > 0 && (
        <>
          {statsError && (
            <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <span>{statsError}</span>
              <button type="button" onClick={() => setStatsRetry((value) => value + 1)} className="font-bold underline">
                Retry statistics
              </button>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            {membershipsState.memberships.map((membership) => {
              const stats = statsByVendor[membership.vendorId];
              const canManage = membership.role !== 'staff';
              const vendorQuery = `?vendor=${encodeURIComponent(membership.vendorId)}`;

              return (
                <article key={membership.membershipId} className="rounded-3xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                        <Store className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="font-display text-lg font-bold text-ink-900">{membership.vendorName}</h2>
                        <p className="mt-1 text-sm text-ink-500">{membership.vendorLocation}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                        Approved vendor · active membership
                      </span>
                      <span className="rounded-full bg-ink-50 px-3 py-1 text-xs font-bold capitalize text-ink-700">
                        {membership.role}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <StatCard label="Products" value={stats?.total} loading={isLoadingStats} icon={<Boxes className="h-4 w-4" />} />
                    <StatCard label="Published" value={stats?.published} loading={isLoadingStats} icon={<PackageCheck className="h-4 w-4" />} />
                    <StatCard label="In review" value={stats?.pendingReview} loading={isLoadingStats} icon={<CircleAlert className="h-4 w-4" />} />
                    <StatCard label="Unavailable" value={stats?.unavailable} loading={isLoadingStats} icon={<CircleAlert className="h-4 w-4" />} />
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link to={`/vendor/products${vendorQuery}`} className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-bold text-ink-700 hover:border-brand-300 hover:text-brand-700">
                      Manage products <ArrowRight className="h-4 w-4" />
                    </Link>
                    {canManage && (
                      <Link to={`/vendor/products/new${vendorQuery}`} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
                        <Plus className="h-4 w-4" /> Add product
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </VendorPageLayout>
  );
}

function StatCard({
  label,
  value,
  loading,
  icon,
}: {
  label: string;
  value: number | undefined;
  loading: boolean;
  icon: ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-ink-50 p-3">
      <div className="flex items-center justify-between gap-2 text-ink-400">
        <span className="text-xs font-semibold">{label}</span>
        {icon}
      </div>
      <p className="mt-2 text-xl font-bold text-ink-900" aria-live={loading ? 'polite' : undefined}>
        {loading ? '…' : value ?? 0}
      </p>
    </div>
  );
}
