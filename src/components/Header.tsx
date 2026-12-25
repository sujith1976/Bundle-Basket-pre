import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  User,
  X,
  ChevronDown,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useCart, useWishlist } from '@/store/ShopContext';
import { useCatalog } from '@/store/CatalogContext';
import { getAuthErrorMessage, useAuth } from '@/store/AuthContext';
import type { Product } from '@/types';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

const navLinks = [
  { label: 'Shop All', to: '/shop' },
  { label: 'Smart Baskets', to: '/baskets' },
  { label: 'Weekly Essentials', to: '/collection/weekly-essentials' },
  { label: 'Festivals', to: '/collection/festivals' },
  { label: 'Become a Vendor', to: '/vendor' },
];

export function Header({ searchQuery, onSearchChange }: HeaderProps) {
  const navigate = useNavigate();
  const { count } = useCart();
  const { count: wishCount } = useWishlist();
  const { categories, purposes, products } = useCatalog();
  const { user, isLoading: isAuthLoading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [authActionError, setAuthActionError] = useState<string | null>(null);
  const browseRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const handleSignOut = async () => {
    setAuthActionError(null);
    setIsSigningOut(true);
    try {
      await signOut();
    } catch (cause: unknown) {
      setAuthActionError(getAuthErrorMessage(cause));
    } finally {
      setIsSigningOut(false);
    }
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (browseRef.current && !browseRef.current.contains(e.target as Node)) setBrowseOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSuggestions([]);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const onSearchInput = (value: string) => {
    onSearchChange(value);
    const q = value.trim().toLowerCase();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    setSuggestions(
      products
        .filter((p) => p.name.toLowerCase().includes(q) || p.tags.some((t) => t.includes(q)))
        .slice(0, 6),
    );
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSuggestions([]);
    setMenuOpen(false);
    navigate('/shop');
  };

  const go = (to: string) => {
    setMenuOpen(false);
    setBrowseOpen(false);
    navigate(to);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-ink-100 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      {/* Top strip */}
      <div className="hidden bg-ink-900 text-white md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 text-xs">
          <p className="flex items-center gap-1.5 text-brand-300">
            <Package className="h-3.5 w-3.5" /> Free delivery on baskets over ₹999
          </p>
          <p className="text-ink-300">Everything you need. One basket.</p>
        </div>
      </div>

      {/* Main bar */}
      <div className="mx-auto max-w-7xl px-4 py-3">
        <div className="flex items-center gap-4">
          <button
            className="rounded-lg p-2 text-ink-600 hover:bg-ink-100 lg:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Logo />

          <div className="hidden items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-2 text-sm text-ink-600 xl:flex">
            <MapPin className="h-4 w-4 text-brand-600" />
            <span className="leading-tight">
              <span className="block text-[10px] uppercase tracking-wide text-ink-400">Deliver to</span>
              <span className="font-semibold text-ink-800">Bengaluru 560001</span>
            </span>
          </div>

          {/* Search */}
          <div ref={searchRef} className="relative hidden flex-1 md:block">
            <form onSubmit={submitSearch} className="flex items-center overflow-hidden rounded-xl border border-ink-200 bg-ink-50 transition-colors focus-within:border-brand-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-100">
              <Search className="ml-3 h-4 w-4 shrink-0 text-ink-400" />
              <input
                value={searchQuery}
                onChange={(e) => onSearchInput(e.target.value)}
                placeholder="Search for products, baskets, needs..."
                className="w-full bg-transparent px-3 py-2.5 text-sm text-ink-800 outline-none placeholder:text-ink-400"
              />
              <button type="submit" className="m-1 rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700">
                Search
              </button>
            </form>
            {suggestions.length > 0 && (
              <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-ink-100 bg-white shadow-xl animate-fade-in">
                {suggestions.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => { setSuggestions([]); onSearchChange(''); navigate(`/product/${p.id}`); }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-brand-50"
                  >
                    <img src={p.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
                    <span className="flex-1 truncate text-sm font-medium text-ink-800">{p.name}</span>
                    <Search className="h-3.5 w-3.5 text-ink-300" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            {!isAuthLoading && (user ? (
              <>
                <Link
                  to="/account"
                  className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-100 sm:flex"
                >
                  <User className="h-5 w-5" />
                  <span className="hidden lg:inline">Account</span>
                </Link>
                <Link
                  to="/orders"
                  aria-label="My orders"
                  className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-100 sm:flex"
                >
                  <Package className="h-5 w-5" />
                  <span className="hidden lg:inline">My Orders</span>
                </Link>
                <Link
                  to="/vendor/dashboard"
                  aria-label="Vendor dashboard"
                  className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-100 sm:flex"
                >
                  <Store className="h-5 w-5" />
                  <span className="hidden lg:inline">Vendor</span>
                </Link>
                {(user.app_metadata.vendor_admin === true || user.app_metadata.vendor_admin === 'true') && (
                  <Link
                    to="/admin"
                    aria-label="Platform administration"
                    className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-100 sm:flex"
                  >
                    <ShieldCheck className="h-5 w-5" />
                    <span className="hidden lg:inline">Admin</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={isSigningOut}
                  aria-label="Log out"
                  title="Log out"
                  className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-100 disabled:cursor-wait disabled:opacity-70 sm:flex"
                >
                  <LogOut className="h-5 w-5" />
                  <span className="hidden lg:inline">{isSigningOut ? 'Logging out…' : 'Log out'}</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-100 sm:flex"
              >
                <User className="h-5 w-5" />
                <span className="hidden lg:inline">Login / Sign Up</span>
              </Link>
            ))}
            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative rounded-xl p-2.5 text-ink-600 transition-colors hover:bg-ink-100 hover:text-rose-500"
            >
              <Heart className="h-5 w-5" />
              {wishCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {wishCount}
                </span>
              )}
            </Link>
            <Link
              to="/cart"
              aria-label="Cart"
              className="relative rounded-xl p-2.5 text-ink-600 transition-colors hover:bg-ink-100 hover:text-brand-700"
            >
              <ShoppingCart className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white animate-pop">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile search */}
        <div className="relative mt-3 md:hidden">
          <form onSubmit={submitSearch} className="flex items-center rounded-xl border border-ink-200 bg-ink-50">
            <Search className="ml-3 h-4 w-4 text-ink-400" />
            <input
              value={searchQuery}
              onChange={(e) => onSearchInput(e.target.value)}
              placeholder="Search products..."
              className="w-full bg-transparent px-3 py-2 text-sm outline-none"
            />
          </form>
        </div>
      </div>
      {authActionError && (
        <p role="alert" className="mx-auto max-w-7xl px-4 pb-2 text-right text-xs text-rose-700">
          {authActionError}
        </p>
      )}

      {/* Desktop nav */}
      <nav className="hidden border-t border-ink-100 lg:block">
        <div className="mx-auto flex max-w-7xl items-center gap-1 px-4">
          <div ref={browseRef} className="relative">
            <button
              onClick={() => setBrowseOpen((v) => !v)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold transition-colors ${browseOpen ? 'text-brand-700' : 'text-ink-700 hover:text-brand-700'}`}
            >
              Categories
              <ChevronDown className={`h-4 w-4 transition-transform ${browseOpen ? 'rotate-180' : ''}`} />
            </button>
            {browseOpen && (
              <div className="absolute left-0 top-full z-50 w-[560px] rounded-2xl border border-ink-100 bg-white p-4 shadow-xl animate-fade-in">
                <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-ink-400">Shop by Category</p>
                <div className="grid grid-cols-2 gap-0.5">
                  {categories.slice(0, 10).map((c) => (
                    <button key={c.id} onClick={() => go(`/category/${c.id}`)} className="rounded-lg px-3 py-2 text-left text-sm text-ink-700 transition-colors hover:bg-brand-50 hover:text-brand-800">
                      {c.name}
                    </button>
                  ))}
                </div>
                <div className="mt-2 border-t border-ink-100 pt-2">
                  <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-ink-400">Shop by Purpose</p>
                  <div className="flex flex-wrap gap-1 px-2">
                    {purposes.slice(0, 6).map((p) => (
                      <button key={p.id} onClick={() => go(`/purpose/${p.id}`)} className="rounded-full bg-ink-50 px-3 py-1 text-xs font-medium text-ink-600 transition-colors hover:bg-brand-100 hover:text-brand-800">
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
          {navLinks.map((l) => (
            <Link key={l.label} to={l.to} className="rounded-lg px-4 py-2.5 text-sm font-medium text-ink-600 transition-colors hover:bg-brand-50 hover:text-brand-700">
              {l.label}
            </Link>
          ))}
          <Link to="/purposes" className="rounded-lg px-4 py-2.5 text-sm font-medium text-ink-600 transition-colors hover:bg-brand-50 hover:text-brand-700">
            Shop by Purpose
          </Link>
          <Link
            to="/vendor"
            className="ml-auto my-1.5 flex items-center gap-1.5 rounded-xl bg-ink-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink-800"
          >
            <Store className="h-4 w-4" />
            Sell on BundleBasket
          </Link>
        </div>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="border-t border-ink-100 bg-white px-4 pb-6 pt-2 lg:hidden animate-fade-in max-h-[70vh] overflow-y-auto">
          <nav className="flex flex-col">
            {navLinks.map((l) => (
              <button key={l.label} onClick={() => go(l.to)} className="rounded-lg px-3 py-3 text-left text-sm font-semibold text-ink-800 hover:bg-brand-50">
                {l.label}
              </button>
            ))}
            <button onClick={() => go('/purposes')} className="rounded-lg px-3 py-3 text-left text-sm font-semibold text-ink-800 hover:bg-brand-50">
              Shop by Purpose
            </button>
          </nav>
          {!isAuthLoading && (
            <div className="mt-2 border-t border-ink-100 pt-2">
              {user ? (
                <>
                  <button onClick={() => go('/account')} className="w-full rounded-lg px-3 py-3 text-left text-sm font-semibold text-ink-800 hover:bg-brand-50">
                    My account
                  </button>
                  <button onClick={() => go('/orders')} className="w-full rounded-lg px-3 py-3 text-left text-sm font-semibold text-ink-800 hover:bg-brand-50">
                    My Orders
                  </button>
                  <button onClick={() => go('/vendor/dashboard')} className="w-full rounded-lg px-3 py-3 text-left text-sm font-semibold text-ink-800 hover:bg-brand-50">
                    Vendor dashboard
                  </button>
                  {(user.app_metadata.vendor_admin === true || user.app_metadata.vendor_admin === 'true') && (
                    <button onClick={() => go('/admin')} className="w-full rounded-lg px-3 py-3 text-left text-sm font-semibold text-ink-800 hover:bg-brand-50">
                      Platform administration
                    </button>
                  )}
                  <button
                    onClick={() => void handleSignOut()}
                    disabled={isSigningOut}
                    className="w-full rounded-lg px-3 py-3 text-left text-sm font-semibold text-ink-800 hover:bg-brand-50 disabled:cursor-wait disabled:opacity-70"
                  >
                    {isSigningOut ? 'Logging out…' : 'Log out'}
                  </button>
                </>
              ) : (
                <button onClick={() => go('/login')} className="w-full rounded-lg px-3 py-3 text-left text-sm font-semibold text-ink-800 hover:bg-brand-50">
                  Login / Sign Up
                </button>
              )}
            </div>
          )}
          <p className="px-3 pb-2 pt-4 text-[11px] font-bold uppercase tracking-wider text-ink-400">Categories</p>
          <div className="grid grid-cols-2 gap-1">
            {categories.map((c) => (
              <button key={c.id} onClick={() => go(`/category/${c.id}`)} className="rounded-lg px-3 py-2 text-left text-xs font-medium text-ink-600 hover:bg-brand-50">
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
