import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { EmptyState, SkeletonGrid } from '@/components/shared';
import { useCatalog } from '@/store/CatalogContext';

export function CatalogBoundary({ children }: { children: ReactNode }) {
  const { status, error, retry } = useCatalog();

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10" aria-live="polite">
        <p className="mb-5 text-sm font-semibold text-ink-500">Loading the latest catalogue…</p>
        <SkeletonGrid count={8} />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10" role="alert">
        <EmptyState
          icon={CircleAlert}
          title="We couldn't load the catalogue"
          text={`${error ?? 'The catalogue request failed.'} Please check your connection and try again.`}
          action={
            <button
              onClick={() => void retry()}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-700"
            >
              Try again
            </button>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
