import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BadgeCheck, Check, Mail, Store, User } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { EmptyState } from '@/components/shared';
import { useWishlist } from '@/store/ShopContext';
import { ProductCard } from '@/components/ProductCard';
import { useCatalog } from '@/store/CatalogContext';

interface AuthFormProps {
  mode: 'login' | 'signup';
}

export function AuthPage({ mode }: AuthFormProps) {
  const navigate = useNavigate();
  const isLogin = mode === 'login';

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10 lg:flex-row lg:items-center lg:py-16">
      {/* Left panel */}
      <div className="relative hidden flex-1 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-emerald-900 p-10 lg:block">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="relative">
          <Logo variant="light" size="lg" />
          <h2 className="mt-10 font-display text-3xl font-bold leading-tight text-white">
            {isLogin ? 'Welcome back to your basket.' : 'Everything you need. One basket.'}
          </h2>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-brand-100">
            Customer accounts are coming soon with saved baskets, order tracking and vendor
            dashboards. Join the waitlist today and be first in line.
          </p>
          <ul className="mt-8 space-y-3.5">
            {[
              'Save and reorder your favourite baskets',
              'Track orders across all vendors',
              'Exclusive basket deals for members',
              'Become a vendor with one profile',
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
            ? 'Accounts are launching soon — join the early access list below.'
            : 'Be first to get a BundleBasket account when we launch.'}
        </p>

        <form
          className="mt-7 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            navigate('/?waitlist=1');
          }}
        >
          {!isLogin && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Full name</span>
              <div className="flex items-center rounded-xl border border-ink-200 bg-ink-50 transition-colors focus-within:border-brand-400 focus-within:bg-white">
                <User className="ml-3 h-4 w-4 text-ink-400" />
                <input required type="text" placeholder="Priya Sharma" className="w-full bg-transparent px-3 py-3 text-sm outline-none" />
              </div>
            </label>
          )}
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Email</span>
            <div className="flex items-center rounded-xl border border-ink-200 bg-ink-50 transition-colors focus-within:border-brand-400 focus-within:bg-white">
              <Mail className="ml-3 h-4 w-4 text-ink-400" />
              <input required type="email" placeholder="you@example.com" className="w-full bg-transparent px-3 py-3 text-sm outline-none" />
            </div>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Password</span>
            <div className="flex items-center rounded-xl border border-ink-200 bg-ink-50 transition-colors focus-within:border-brand-400 focus-within:bg-white">
              <input required type="password" placeholder="••••••••" className="w-full bg-transparent px-3 py-3 text-sm outline-none" />
            </div>
          </label>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-700 active:scale-[0.98]"
          >
            {isLogin ? 'Join early access' : 'Create account & join waitlist'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 border-t border-ink-100 pt-5 text-center text-sm text-ink-500">
          {isLogin ? (
            <>New to BundleBasket? <Link to="/signup" className="font-bold text-brand-700 hover:underline">Sign up</Link></>
          ) : (
            <>Already on the list? <Link to="/login" className="font-bold text-brand-700 hover:underline">Log in</Link></>
          )}
        </p>
      </div>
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
  const { ids } = useWishlist();
  const { products } = useCatalog();
  const items = products.filter((p) => ids.includes(p.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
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
