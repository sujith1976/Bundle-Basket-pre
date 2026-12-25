import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { ArrowLeft, ArrowRight, BadgeCheck, Check, LockKeyhole, LogOut, Mail, Store, Trash2, User } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { EmptyState } from '@/components/shared';
import { useWishlist } from '@/store/ShopContext';
import { ProductCard } from '@/components/ProductCard';
import { useCatalog } from '@/store/CatalogContext';
import { getAuthErrorMessage, useAuth } from '@/store/AuthContext';
import { CustomerAddresses } from '@/components/CustomerAddresses';
import {
  getMyVendorApplications,
  submitVendorApplication,
} from '@/services/vendorApplicationService';
import type {
  VendorApplication,
  VendorApplicationSubmission,
} from '@/services/vendorApplicationService';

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
  const location = useLocation();
  const { signIn, signUp } = useAuth();
  const isLogin = mode === 'login';
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const returnTo = getSafeReturnPath(location.state);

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
        navigate(returnTo ?? '/account', { replace: true });
      } else {
        const result = await signUp(normalizedEmail, password, normalizedName);
        if (result.requiresEmailConfirmation) {
          setNotice(`Account created. Check ${normalizedEmail} for a confirmation link before logging in.`);
        } else {
          navigate(returnTo ?? '/account', { replace: true });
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
            <>New to BundleBasket? <Link to="/signup" state={location.state} className="font-bold text-brand-700 hover:underline">Create an account</Link></>
          ) : (
            <>Already have an account? <Link to="/login" state={location.state} className="font-bold text-brand-700 hover:underline">Log in</Link></>
          )}
        </p>
      </div>
    </div>
  );
}

function getSafeReturnPath(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('from' in state)) return null;
  const from = state.from;
  if (typeof from !== 'object' || from === null || !('pathname' in from)
    || typeof from.pathname !== 'string') return null;

  const pathname = from.pathname;
  if (!pathname.startsWith('/') || pathname.startsWith('//')
    || pathname === '/login' || pathname === '/signup') return null;

  const search = 'search' in from && typeof from.search === 'string' ? from.search : '';
  const hash = 'hash' in from && typeof from.hash === 'string' ? from.hash : '';
  return `${pathname}${search}${hash}`;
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

interface VendorApplicationFormValues {
  businessName: string;
  businessDescription: string;
  businessType: string;
  businessLocation: string;
  contactPersonName: string;
  contactEmail: string;
  contactPhone: string;
  websiteUrl: string;
}

type VendorApplicationLoadState =
  | { status: 'loading' }
  | { status: 'ready'; applications: VendorApplication[] }
  | { status: 'error'; message: string };

const emptyVendorApplicationForm = (): VendorApplicationFormValues => ({
  businessName: '',
  businessDescription: '',
  businessType: '',
  businessLocation: '',
  contactPersonName: '',
  contactEmail: '',
  contactPhone: '',
  websiteUrl: '',
});

const businessEmailPattern = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const businessPhonePattern = /^[0-9+(). -]{7,25}$/;

function validateVendorApplication(values: VendorApplicationFormValues): string | null {
  const businessName = values.businessName.trim();
  const businessDescription = values.businessDescription.trim();
  const businessType = values.businessType.trim();
  const businessLocation = values.businessLocation.trim();
  const contactPersonName = values.contactPersonName.trim();
  const contactEmail = values.contactEmail.trim();
  const contactPhone = values.contactPhone.trim();
  const websiteUrl = values.websiteUrl.trim();

  if (businessName.length < 2 || businessName.length > 160) {
    return 'Business name must be between 2 and 160 characters.';
  }
  if (businessDescription.length < 1 || businessDescription.length > 5000) {
    return 'Business description is required and must be at most 5,000 characters.';
  }
  if (businessType.length < 1 || businessType.length > 100) {
    return 'Enter a business type or category of up to 100 characters.';
  }
  if (businessLocation.length < 1 || businessLocation.length > 200) {
    return 'Enter a business location of up to 200 characters.';
  }
  if (contactPersonName.length < 1 || contactPersonName.length > 120) {
    return 'Contact person name must be between 1 and 120 characters.';
  }
  if (contactEmail.length > 254 || !businessEmailPattern.test(contactEmail)) {
    return 'Enter a valid business email address.';
  }
  const phoneDigits = contactPhone.replace(/\D/g, '');
  if (!businessPhonePattern.test(contactPhone) || phoneDigits.length < 7 || phoneDigits.length > 15) {
    return 'Enter a valid phone number using 7 to 25 digits or phone characters.';
  }
  if (websiteUrl) {
    if (websiteUrl.length > 2048) return 'Website URL must be at most 2,048 characters.';
    try {
      const parsedUrl = new URL(websiteUrl);
      if (!['http:', 'https:'].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
        return 'Enter a website URL beginning with http:// or https://.';
      }
    } catch {
      return 'Enter a valid website URL beginning with http:// or https://.';
    }
  }

  return null;
}

function applicationStatusLabel(status: VendorApplication['status']): string {
  if (status === 'pending') return 'Pending review';
  if (status === 'approved') return 'Approved';
  return 'Rejected';
}

export function VendorRegistrationPage() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div role="status" aria-live="polite" className="mx-auto max-w-5xl px-4 py-16 text-center text-sm font-semibold text-ink-500">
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

  return <VendorApplicationExperience key={user.id} />;
}

function VendorApplicationExperience() {
  const [applicationsState, setApplicationsState] = useState<VendorApplicationLoadState>({
    status: 'loading',
  });
  const [retryVersion, setRetryVersion] = useState(0);
  const [formValues, setFormValues] = useState(emptyVendorApplicationForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setApplicationsState({ status: 'loading' });
    setSubmissionError(null);

    void getMyVendorApplications().then((applications) => {
      if (active) setApplicationsState({ status: 'ready', applications });
    }).catch((cause: unknown) => {
      if (!active) return;
      setApplicationsState({
        status: 'error',
        message: cause instanceof Error ? cause.message : 'Unable to load your vendor applications.',
      });
    });

    return () => { active = false; };
  }, [retryVersion]);

  const handleApplicationSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmissionError(null);
    setNotice(null);

    const validationError = validateVendorApplication(formValues);
    if (validationError) {
      setSubmissionError(validationError);
      return;
    }
    if (submittingRef.current || applicationsState.status !== 'ready') return;

    const application: VendorApplicationSubmission = {
      business_name: formValues.businessName.trim(),
      business_description: formValues.businessDescription.trim(),
      business_type: formValues.businessType.trim(),
      business_location: formValues.businessLocation.trim(),
      contact_person_name: formValues.contactPersonName.trim(),
      contact_email: formValues.contactEmail.trim(),
      contact_phone: formValues.contactPhone.trim(),
      website_url: formValues.websiteUrl.trim() || null,
    };

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const submittedApplication = await submitVendorApplication(application);
      if (!isMountedRef.current) return;
      setApplicationsState((current) => ({
        status: 'ready',
        applications: current.status === 'ready'
          ? [submittedApplication, ...current.applications.filter((item) => item.id !== submittedApplication.id)]
          : [submittedApplication],
      }));
      setFormValues(emptyVendorApplicationForm());
      setNotice('Your vendor application was submitted successfully.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (cause: unknown) {
      if (!isMountedRef.current) return;
      const message = cause instanceof Error
        ? cause.message
        : 'Unable to submit your vendor application.';

      try {
        const latestApplications = await getMyVendorApplications();
        if (!isMountedRef.current) return;
        setApplicationsState({ status: 'ready', applications: latestApplications });
        if (latestApplications.some((item) => item.status === 'pending')) {
          setNotice('A pending application is already recorded on your account.');
        } else {
          setSubmissionError(message);
        }
      } catch (refreshCause: unknown) {
        if (!isMountedRef.current) return;
        const refreshMessage = refreshCause instanceof Error
          ? refreshCause.message
          : 'Application status could not be refreshed.';
        setApplicationsState({
          status: 'error',
          message: `${message} ${refreshMessage} We could not confirm whether an application was saved. Refresh your applications before trying again.`,
        });
      }
    } finally {
      submittingRef.current = false;
      if (isMountedRef.current) setIsSubmitting(false);
    }
  };

  const applications = applicationsState.status === 'ready' ? applicationsState.applications : [];
  const pendingApplication = applications.find((application) => application.status === 'pending');
  const latestApplication = applications[0];
  const canSubmitApplication = !pendingApplication && latestApplication?.status !== 'approved';

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 lg:py-16">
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
            Tell us about your business and products. Applications are reviewed before vendor access is granted.
          </p>
          <ul className="mt-7 space-y-3.5">
            {[
              'Share your business details',
              'Track your application status',
              'Vendor tools become available after approval',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-ink-700">
                <BadgeCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand-600" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-5 lg:col-span-3">
          {notice && (
            <p role="status" aria-live="polite" className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">
              {notice}
            </p>
          )}

          {applicationsState.status === 'loading' && (
            <p role="status" aria-live="polite" className="rounded-2xl bg-ink-50 p-5 text-sm text-ink-600">
              Loading your vendor applications…
            </p>
          )}

          {applicationsState.status === 'error' && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
              <p role="alert" className="text-sm text-rose-800">{applicationsState.message}</p>
              <button
                type="button"
                onClick={() => setRetryVersion((version) => version + 1)}
                className="mt-4 rounded-xl border border-rose-300 bg-white px-4 py-2 text-sm font-bold text-rose-800 hover:bg-rose-100"
              >
                Retry loading applications
              </button>
            </div>
          )}

          {applicationsState.status === 'ready' && (
            <>
              {applications.length === 0 && (
                <p className="rounded-2xl border border-dashed border-ink-200 bg-white p-5 text-sm text-ink-600">
                  You have not submitted a vendor application yet.
                </p>
              )}

              {pendingApplication && (
                <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-800">Pending review</p>
                  <h2 className="mt-2 font-display text-xl font-bold text-ink-900">
                    {pendingApplication.business_name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-amber-900">
                    Your application is awaiting review. You can check its status here; another application cannot be submitted while this one is pending.
                  </p>
                </section>
              )}

              {!pendingApplication && latestApplication?.status === 'approved' && (
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Approved</p>
                  <h2 className="mt-2 font-display text-xl font-bold text-ink-900">
                    {latestApplication.business_name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-emerald-900">
                    Your application has been approved. Open your vendor workspace to review your membership and manage products.
                  </p>
                  <Link
                    to="/vendor/dashboard"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
                  >
                    Open vendor dashboard <ArrowRight className="h-4 w-4" />
                  </Link>
                </section>
              )}

              {!pendingApplication && latestApplication?.status === 'rejected' && (
                <section className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-800">Application rejected</p>
                  <h2 className="mt-2 font-display text-xl font-bold text-ink-900">
                    {latestApplication.business_name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-rose-900">
                    {latestApplication.rejection_reason ?? 'No additional reason was provided.'}
                  </p>
                  <p className="mt-2 text-sm text-rose-900">
                    You may submit a new application with updated information.
                  </p>
                </section>
              )}

              {applications.length > 0 && (
                <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                  <h2 className="font-display text-lg font-bold text-ink-900">Application history</h2>
                  <ul className="mt-4 space-y-3">
                    {applications.map((application) => (
                      <li key={application.id} className="rounded-xl border border-ink-100 bg-ink-50/60 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-ink-900">{application.business_name}</p>
                            <p className="mt-1 text-xs text-ink-500">
                              Submitted {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(application.submitted_at))}
                            </p>
                          </div>
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-ink-700">
                            {applicationStatusLabel(application.status)}
                          </span>
                        </div>
                        {application.status === 'rejected' && application.rejection_reason && (
                          <p className="mt-3 text-sm leading-relaxed text-rose-800">
                            {application.rejection_reason}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {canSubmitApplication && (
                <form
                  className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8"
                  onSubmit={(event) => void handleApplicationSubmit(event)}
                >
                  <h2 className="font-display text-xl font-bold text-ink-900">
                    {latestApplication?.status === 'rejected' ? 'Submit a new application' : 'Business application'}
                  </h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Submitted applications cannot be edited or deleted.
                  </p>

                  {submissionError && (
                    <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                      {submissionError}
                    </p>
                  )}

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <Field
                      label="Business / Shop name"
                      value={formValues.businessName}
                      onChange={(value) => setFormValues((current) => ({ ...current, businessName: value }))}
                      placeholder="GreenCart Organics"
                      maxLength={160}
                      required
                    />
                    <Field
                      label="Business type / category"
                      value={formValues.businessType}
                      onChange={(value) => setFormValues((current) => ({ ...current, businessType: value }))}
                      placeholder="Home & Living"
                      maxLength={100}
                      required
                    />
                    <Field
                      label="Business location"
                      value={formValues.businessLocation}
                      onChange={(value) => setFormValues((current) => ({ ...current, businessLocation: value }))}
                      placeholder="Pune, Maharashtra"
                      maxLength={200}
                      required
                    />
                    <Field
                      label="Contact person's name"
                      value={formValues.contactPersonName}
                      onChange={(value) => setFormValues((current) => ({ ...current, contactPersonName: value }))}
                      placeholder="Aarav Mehta"
                      autoComplete="name"
                      maxLength={120}
                      required
                    />
                    <Field
                      label="Business contact email"
                      type="email"
                      value={formValues.contactEmail}
                      onChange={(value) => setFormValues((current) => ({ ...current, contactEmail: value }))}
                      placeholder="you@business.com"
                      autoComplete="email"
                      maxLength={254}
                      required
                    />
                    <Field
                      label="Business contact phone"
                      type="tel"
                      value={formValues.contactPhone}
                      onChange={(value) => setFormValues((current) => ({ ...current, contactPhone: value }))}
                      placeholder="+91 98765 43210"
                      autoComplete="tel"
                      maxLength={25}
                      pattern="[0-9+(). -]{7,25}"
                      required
                    />
                    <Field
                      label="Website (optional)"
                      type="url"
                      value={formValues.websiteUrl}
                      onChange={(value) => setFormValues((current) => ({ ...current, websiteUrl: value }))}
                      placeholder="https://example.com"
                      maxLength={2048}
                    />
                  </div>

                  <label className="mt-4 block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">
                      Business description
                    </span>
                    <textarea
                      required
                      rows={4}
                      maxLength={5000}
                      value={formValues.businessDescription}
                      onChange={(event) => setFormValues((current) => ({
                        ...current,
                        businessDescription: event.target.value,
                      }))}
                      placeholder="Tell us what your business sells and what makes it distinctive."
                      className="w-full rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm outline-none transition-colors focus:border-brand-400 focus:bg-white"
                    />
                    <span className="mt-1 block text-right text-xs text-ink-400">
                      {formValues.businessDescription.length}/5,000
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-700 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
                  >
                    {isSubmitting ? 'Submitting application…' : 'Submit application'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  autoComplete,
  maxLength,
  pattern,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  maxLength: number;
  pattern?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        maxLength={maxLength}
        pattern={pattern}
        required={required}
        className="w-full rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm outline-none transition-colors focus:border-brand-400 focus:bg-white"
      />
    </label>
  );
}

export function WishlistPage() {
  const { ids, toggle, isLoading, isSaving, error, notice, retry } = useWishlist();
  const { products, productsById } = useCatalog();
  const items = products.filter((p) => ids.includes(p.id));
  const unavailableIds = ids.filter((id) => !productsById.has(id));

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
        <p className="mt-1 text-sm text-ink-500">{ids.length} saved item{ids.length !== 1 ? 's' : ''}</p>
      </div>
      {ids.length === 0 ? (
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
          {unavailableIds.map((id) => (
            <article key={id} className="flex min-h-56 flex-col justify-between rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
              <div>
                <p className="text-sm font-bold text-ink-900">Unavailable product</p>
                <p className="mt-2 text-xs leading-relaxed text-ink-600">
                  This saved product is no longer in the published catalogue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggle(id)}
                disabled={isLoading || isSaving}
                className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs font-bold text-ink-700 hover:border-rose-200 hover:text-rose-700 disabled:cursor-wait disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove saved item
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
