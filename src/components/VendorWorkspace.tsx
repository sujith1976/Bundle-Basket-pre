import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, Navigate, NavLink, useLocation } from 'react-router-dom';
import { Image as ImageIcon, Store } from 'lucide-react';
import { useAuth } from '@/store/AuthContext';
import type { VendorMembership } from '@/services/vendorProductService';
import { refreshVendorProductImageUrl } from '@/services/vendorProductService';

export function VendorAccessBoundary({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div role="status" aria-live="polite" className="mx-auto max-w-6xl px-4 py-16 text-center text-sm font-semibold text-ink-500">
        Checking your account…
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

  return children;
}

export function VendorPageLayout({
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
        <Link to="/vendor/dashboard" className="flex items-center gap-2 font-display text-sm font-bold text-ink-800 hover:text-brand-700">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Store className="h-4 w-4" />
          </span>
          Vendor workspace
        </Link>
        <nav aria-label="Vendor navigation" className="flex flex-wrap gap-1">
          <VendorNavLink to="/vendor/dashboard">Overview</VendorNavLink>
          <VendorNavLink to="/vendor/products">Products</VendorNavLink>
          <VendorNavLink to="/vendor/orders">Orders</VendorNavLink>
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

function VendorNavLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
        isActive ? 'bg-brand-50 text-brand-800' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'
      }`}
    >
      {children}
    </NavLink>
  );
}

export function VendorMembershipPicker({
  memberships,
  selectedVendorId,
  onChange,
}: {
  memberships: VendorMembership[];
  selectedVendorId: string;
  onChange: (vendorId: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Vendor</span>
      <select
        value={selectedVendorId}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm font-semibold text-ink-800 outline-none focus:border-brand-400 sm:min-w-64"
      >
        {memberships.map((membership) => (
          <option key={membership.membershipId} value={membership.vendorId}>
            {membership.vendorName} · {membership.role}
          </option>
        ))}
      </select>
    </label>
  );
}

export function VendorProductImage({
  path,
  initialUrl,
  alt,
  containerClassName = '',
  imageClassName = '',
}: {
  path: string | null;
  initialUrl: string;
  alt: string;
  containerClassName?: string;
  imageClassName?: string;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [hasRetried, setHasRetried] = useState(false);

  useEffect(() => {
    let active = true;
    setUrl(initialUrl);
    setHasRetried(false);
    if (path && !initialUrl) {
      void refreshVendorProductImageUrl(path).then((refreshedUrl) => {
        if (active) setUrl(refreshedUrl ?? '');
      });
    }

    return () => { active = false; };
  }, [initialUrl, path]);

  const handleImageError = () => {
    if (!path || hasRetried) {
      setUrl('');
      return;
    }

    setHasRetried(true);
    void refreshVendorProductImageUrl(path).then((refreshedUrl) => {
      setUrl(refreshedUrl ?? '');
    });
  };

  if (!url) {
    return (
      <span className={`flex items-center justify-center bg-ink-50 text-ink-300 ${containerClassName}`}>
        <ImageIcon className="h-6 w-6" />
      </span>
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      onError={handleImageError}
      className={imageClassName}
    />
  );
}
