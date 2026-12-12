import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { ArrowLeft, ArrowRight, BadgeCheck, Check, LockKeyhole, LogOut, Mail, Store, User } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { EmptyState } from '@/components/shared';
import { useWishlist } from '@/store/ShopContext';
import { ProductCard } from '@/components/ProductCard';
import { useCatalog } from '@/store/CatalogContext';
import { getAuthErrorMessage, useAuth } from '@/store/AuthContext';
import { CustomerAddresses } from '@/components/CustomerAddresses';

interface AuthFormProps {
  mode: 'login' | 'signup';
}

export function AuthPage({ mode }: AuthFormProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center" aria-live="polite">
        <p className="text-sm font-semibold text-ink-500">Checking your account…</p>
      </div>
    );
  }

  return user ? <CustomerAccountPage user={user} /> : <AuthForm mode={mode} />;
}

function AuthForm({ mode }: AuthFormProps) {
  const navigate = useNavigate();
  const { signIn, signUp } = useAuth();
  const isLogin = mode === 'login';
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const normalizedEmail = email.trim();
    const normalizedName = fullName.trim();
    if (!isLogin && !normalizedName) {
      setError('Enter your name to create an account.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isLogin) {
        await signIn(normalizedEmail, password);
        navigate('/account', { replace: true });
      } else {
        const result = await signUp(normalizedEmail, password, normalizedName);
        if (result.requiresEmailConfirmation) {
          setNotice(`Account created. Check ${normalizedEmail} for a confirmation link before logging in.`);
        } else {
          navigate('/account', { replace: true });
        }
      }
    } catch (cause: unknown) {
      setError(getAuthErrorMessage(cause));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10 lg:flex-row lg:items-center lg:py-16">
      {/* Left panel */}
      <div className="relative hidden flex-1 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-emerald-900 p-10 lg:block">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="relative">
          <Logo variant="light" size="lg" />
          <h2 className="mt-10 font-display text-3xl font-bold leading-tight text-white">
            {isLogin ? 'Welcome back to BundleBasket.' : 'Create your BundleBasket account.'}
          </h2>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-brand-100">
            Sign in to manage your customer account. Everyone can continue browsing products,
            categories and Smart Baskets.
          </p>
          <ul className="mt-8 space-y-3.5">
            {[
              'Browse the full published catalogue',
              'Update your customer display name',
              'Keep shopping without signing in',
            ].map((f) => (
              <li key={f} className="flex items-center gap-2.5 text-sm text-white/90">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15">
                  <Check className="h-3 w-3" />
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Form */}
      <div className="mx-auto w-full max-w-md flex-1 rounded-3xl border border-ink-100 bg-white p-8 shadow-card">
        <div className="lg:hidden"><Logo /></div>
        <h1 className="mt-6 font-display text-2xl font-bold text-ink-900 lg:mt-0">
          {isLogin ? 'Log in' : 'Create your account'}
        </h1>
        <p className="mt-1.5 text-sm text-ink-500">
          {isLogin
            ? 'Use your email and password to access your customer account.'
            : 'Create an account with your email address and a password.'}
        </p>

        {error && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        {notice && <p role="status" aria-live="polite" className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">{notice}</p>}

        <form className="mt-7 space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          {!isLogin && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Full name</span>
              <div className="flex items-center rounded-xl border border-ink-200 bg-ink-50 transition-colors focus-within:border-brand-400 focus-within:bg-white">
                <User className="ml-3 h-4 w-4 text-ink-400" />
                <input
                  required
                  maxLength={80}
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  type="text"
                  placeholder="Your full name"
                  className="w-full bg-transparent px-3 py-3 text-sm outline-none"
                />
              </div>
            </label>
          )}
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Email</span>
            <div className="flex items-center rounded-xl border border-ink-200 bg-ink-50 transition-colors focus-within:border-brand-400 focus-within:bg-white">
              <Mail className="ml-3 h-4 w-4 text-ink-400" />
              <input
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                placeholder="you@example.com"
                className="w-full bg-transparent px-3 py-3 text-sm outline-none"
              />
            </div>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Password</span>
            <div className="flex items-center rounded-xl border border-ink-200 bg-ink-50 transition-colors focus-within:border-brand-400 focus-within:bg-white">
              <LockKeyhole className="ml-3 h-4 w-4 text-ink-400" />
              <input
                required
                minLength={6}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                type="password"
                placeholder="At least 6 characters"
                className="w-full bg-transparent px-3 py-3 text-sm outline-none"
              />
            </div>
          </label>
          <button
            disabled={isSubmitting}
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-700 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
          >
            {isSubmitting ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 border-t border-ink-100 pt-5 text-center text-sm text-ink-500">
          {isLogin ? (
            <>New to BundleBasket? <Link to="/signup" className="font-bold text-brand-700 hover:underline">Create an account</Link></>
          ) : (
            <>Already have an account? <Link to="/login" className="font-bold text-brand-700 hover:underline">Log in</Link></>
          )}
        </p>
      </div>
    </div>
  );
}

function CustomerAccountPage({ user }: { user: SupabaseUser }) {
  const { signOut, updateFullName } = useAuth();
  const currentName = typeof user.user_metadata?.full_name === 'string'
    ? user.user_metadata.full_name
    : '';
  const [fullName, setFullName] = useState(currentName);
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setIsSaving(true);
    try {
      await updateFullName(fullName);
      setNotice('Your profile name was updated.');
    } catch (cause: unknown) {
      setError(getAuthErrorMessage(cause));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    setNotice(null);
    setIsSigningOut(true);
    try {
      await signOut();
    } catch (cause: unknown) {
      setError(getAuthErrorMessage(cause));
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
      <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">Customer account</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">
          {currentName ? `Welcome, ${currentName}` : 'Your account'}
        </h1>
        <p className="mt-2 text-sm text-ink-500">Manage your basic customer profile and sign-in session.</p>

        {error && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        {notice && <p role="status" aria-live="polite" className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">{notice}</p>}

        <dl className="mt-7 grid gap-4 rounded-2xl bg-ink-50 p-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-ink-500">Email</dt>
            <dd className="mt-1 break-all text-sm font-semibold text-ink-900">{user.email ?? 'Unavailable'}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wider text-ink-500">Email status</dt>
            <dd className="mt-1 text-sm font-semibold text-ink-900">
              {user.email_confirmed_at ? 'Confirmed' : 'Confirmation pending'}
            </dd>
          </div>
        </dl>

        <form className="mt-7 space-y-4" onSubmit={(event) => void handleSaveProfile(event)}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Full name</span>
            <input
              maxLength={80}
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              type="text"
              placeholder="Your full name"
              className="w-full rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm outline-none transition-colors focus:border-brand-400 focus:bg-white"
            />
          </label>
          <p className="text-xs text-ink-400">Your display name is stored in your Supabase Auth account metadata.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              disabled={isSaving}
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
            >
              {isSaving ? 'Saving…' : 'Save profile'}
            </button>
            <button
              disabled={isSigningOut}
              onClick={() => void handleSignOut()}
              type="button"
              className="flex items-center justify-center gap-2 rounded-xl border border-ink-200 px-5 py-3 text-sm font-bold text-ink-700 transition-colors hover:border-brand-300 disabled:cursor-wait disabled:opacity-70"
            >
              <LogOut className="h-4 w-4" />
              {isSigningOut ? 'Logging out…' : 'Log out'}
            </button>
          </div>
        </form>
      </div>
      <CustomerAddresses key={user.id} userId={user.id} />
    </div>
  );
}

export function VendorRegistrationPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 lg:py-16">
      {submitted ? (
        <div className="rounded-3xl border border-brand-100 bg-brand-50/60 p-10 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-hero">
            <Check className="h-8 w-8" />
          </span>
          <h1 className="mt-6 font-display text-2xl font-bold text-ink-900">Application received!</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-500">
            Thanks for your interest in selling on BundleBasket. Our vendor team reviews every
            application within 3–5 working days and will reach out on your email.
          </p>
          <button
            onClick={() => setSubmitted(false)}
            className="mt-6 rounded-xl border border-ink-200 bg-white px-5 py-2.5 text-sm font-bold text-ink-700 transition-colors hover:border-brand-300"
          >
            Submit another application
          </button>
        </div>
      ) : (
        <div className="grid gap-10 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <button onClick={() => history.back()} className="mb-6 flex items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-brand-700">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-hero">
              <Store className="h-7 w-7" />
            </span>
            <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-ink-900">
              Become a Vendor
            </h1>
            <p className="mt-3 leading-relaxed text-ink-500">
              Sell your products to thousands of basket-ready shoppers. We handle discovery,
              payments and logistics tooling — you focus on great products.
            </p>
            <ul className="mt-7 space-y-3.5">
              {[
                'Zero listing fees for your first 90 days',
                'Vendor dashboard with sales insights',
                'Basket bundling tools to boost order value',
                'Fast, weekly settlement of earnings',
              ].map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-ink-700">
                  <BadgeCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand-600" />
                  {f}
                </li>
              ))}
            </ul>
            <div className="mt-8 rounded-2xl border border-ink-100 bg-ink-50/60 p-5">
              <p className="text-sm font-bold text-ink-900">Already selling?</p>
              <p className="mt-1 text-sm text-ink-500">
                Vendor dashboards open with our seller programme launch. Register now and we'll
                email your onboarding invite.
              </p>
            </div>
          </div>

          <form
            className="rounded-3xl border border-ink-100 bg-white p-8 shadow-card lg:col-span-3"
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
              window.scrollTo({ top: 0 });
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Business / Shop name" placeholder="GreenCart Organics" required />
              <Field label="Owner name" placeholder="Aarav Mehta" required />
              <Field label="Email" type="email" placeholder="you@business.com" required />
              <Field label="Phone" type="tel" placeholder="+91 98765 43210" required />
              <Field label="City" placeholder="Pune" required />
              <Field label="Product category" placeholder="e.g. Home & Living" required />
            </div>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">
                Tell us about your products
              </span>
              <textarea
                required
                rows={4}
                placeholder="What do you sell? Share your range, price points and what makes it special."
                className="w-full rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm outline-none transition-colors focus:border-brand-400 focus:bg-white"
              />
            </label>
            <button
              type="submit"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-700 active:scale-[0.98]"
            >
              Submit application <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-3 text-center text-[11px] text-ink-400">
              This form is a frontend demo — submissions aren't stored yet.
            </p>
          </form>
        </div>
      )}
    </div>
  );
}

function Field({ label, type = 'text', placeholder, required }: { label: string; type?: string; placeholder?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">{label}</span>
      <input
        type={type}
        placeholder={placeholder}
        required={required}
        className="w-full rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm outline-none transition-colors focus:border-brand-400 focus:bg-white"
      />
    </label>
  );
}

export function WishlistPage() {
  const { ids, isLoading, isSaving, error, notice, retry } = useWishlist();
  const { products } = useCatalog();
  const items = products.filter((p) => ids.includes(p.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      {notice && <p role="status" className="mb-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">{notice}</p>}
      {isLoading && <p role="status" className="mb-4 rounded-xl bg-ink-50 p-3 text-sm text-ink-600">Syncing your wishlist…</p>}
      {!isLoading && isSaving && <p role="status" className="mb-4 rounded-xl bg-ink-50 p-3 text-sm text-ink-600">Saving wishlist changes…</p>}
      {error && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void retry().catch(() => undefined)}
            className="font-bold underline"
          >
            Retry
          </button>
        </div>
      )}
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">Wishlist</h1>
        <p className="mt-1 text-sm text-ink-500">{items.length} saved item{items.length !== 1 ? 's' : ''}</p>
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon={User}
          title="Nothing saved yet"
          text="Tap the heart on any product to save it here for later."
          action={
            <Link to="/shop" className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white">
              Browse products
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
