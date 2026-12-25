import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/store/AuthContext';

type AdminCheckState =
  | { userId: string; status: 'checking'; message: null }
  | { userId: string; status: 'allowed'; message: null }
  | { userId: string; status: 'denied'; message: string };

export function AdminAccessBoundary() {
  const { user, isLoading: authLoading } = useAuth();
  const location = useLocation();
  const userId = user?.id ?? '';
  const [retryVersion, setRetryVersion] = useState(0);
  const [checkState, setCheckState] = useState<AdminCheckState>({
    userId: '',
    status: 'checking',
    message: null,
  });

  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      setCheckState({ userId, status: 'denied', message: 'Sign in to continue.' });
      return;
    }

    let active = true;
    setCheckState({ userId, status: 'checking', message: null });
    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setCheckState({
          userId,
          status: 'denied',
          message: `Administrator access could not be verified: ${error.message}`,
        });
        return;
      }
      const claim = data.user?.app_metadata?.vendor_admin;
      if (
        data.user?.id !== userId
        || (claim !== true && claim !== 'true')
      ) {
        setCheckState({
          userId,
          status: 'denied',
          message: 'This account does not have trusted platform administrator access.',
        });
        return;
      }
      setCheckState({ userId, status: 'allowed', message: null });
    }).catch((cause: unknown) => {
      if (!active) return;
      setCheckState({
        userId,
        status: 'denied',
        message: cause instanceof Error
          ? `Administrator access could not be verified: ${cause.message}`
          : 'Administrator access could not be verified.',
      });
    });

    return () => { active = false; };
  }, [authLoading, retryVersion, userId]);

  if (authLoading || checkState.userId !== userId || checkState.status === 'checking') {
    return (
      <div role="status" aria-live="polite" className="mx-auto max-w-6xl px-4 py-16 text-center text-sm font-semibold text-ink-500">
        Verifying trusted administrator access…
      </div>
    );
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

  if (checkState.status !== 'allowed') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-3xl border border-rose-200 bg-white p-7 shadow-card">
          <ShieldCheck className="h-8 w-8 text-rose-700" />
          <h1 className="mt-4 font-display text-xl font-bold text-ink-900">Administrator access denied</h1>
          <p role="alert" className="mt-2 text-sm leading-relaxed text-rose-800">{checkState.message}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setRetryVersion((version) => version + 1)}
              className="rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-bold text-ink-700 hover:bg-ink-50"
            >
              Retry verification
            </button>
            <Link to="/" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
              Return to store
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
}

export function AdminPageLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-ink-100 pb-5">
        <Link to="/admin" className="flex items-center gap-2 font-display text-sm font-bold text-ink-800 hover:text-brand-700">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-900 text-white">
            <ShieldCheck className="h-4 w-4" />
          </span>
          Platform administration
        </Link>
        <nav aria-label="Administration navigation" className="flex flex-wrap gap-1">
          <AdminNavLink to="/admin">Overview</AdminNavLink>
          <AdminNavLink to="/admin/vendors">Vendors</AdminNavLink>
          <AdminNavLink to="/admin/vendor-applications">Applications</AdminNavLink>
          <AdminNavLink to="/admin/products">Product reviews</AdminNavLink>
        </nav>
      </div>
      <header className="mb-7">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-500">{subtitle}</p>
      </header>
      {children}
    </div>
  );
}

function AdminNavLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={to === '/admin'}
      className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
        isActive ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'
      }`}
    >
      {children}
    </NavLink>
  );
}
