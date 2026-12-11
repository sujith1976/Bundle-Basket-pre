import { Link } from 'react-router-dom';
import { ArrowRight, Building2, HelpCircle, Mail, MapPin, Phone, ScrollText, ShieldCheck, Store } from 'lucide-react';
import { SectionHeader } from '@/components/shared';

interface StaticPageProps {
  slug: 'about' | 'contact' | 'help' | 'privacy' | 'terms';
}

const content: Record<StaticPageProps['slug'], { title: string; intro: string; body: { heading: string; text: string }[] }> = {
  about: {
    title: 'About BundleBasket',
    intro: 'We started BundleBasket with a simple question: why does shopping for life\'s moments require twenty tabs and ten apps?',
    body: [
      { heading: 'One basket for every moment', text: 'From weekly groceries to a friend\'s housewarming, we organise shopping around real life — purposes and occasions first, categories second.' },
      { heading: 'Vendors at the core', text: 'We partner with verified local vendors and independent brands, giving them the tooling of a big marketplace while keeping their identity front and centre.' },
      { heading: 'Baskets, not just carts', text: 'Our Smart Baskets bundle the full set of things you need for a purpose — reviewed by real people, priced as a bundle, delivered together.' },
    ],
  },
  contact: {
    title: 'Contact Us',
    intro: 'Questions, feedback or a basket idea? We\'d love to hear from you.',
    body: [
      { heading: 'Customer support', text: 'Email support@bundlebasket.example — we reply within one working day, usually much faster.' },
      { heading: 'Vendor enquiries', text: 'Thinking of selling with us? Use the Become a Vendor form, or email vendors@bundlebasket.example.' },
      { heading: 'Press & partnerships', text: 'Say hello at press@bundlebasket.example for stories, collaborations and partnerships.' },
    ],
  },
  help: {
    title: 'Help Center',
    intro: 'Answers to the questions we hear most often.',
    body: [
      { heading: 'How do Smart Baskets work?', text: 'Pick a basket for your purpose, open it to see every included item, adjust quantities, then add the whole bundle to your cart in one tap.' },
      { heading: 'How do customer accounts work?', text: 'Create an account or log in with your email and password. If email confirmation is enabled, confirm your address before signing in. Your cart and wishlist sync to your account when signed in, and you can update your display name from your account page.' },
      { heading: 'What about returns?', text: 'Every product carries a 7-day no-questions return window once orders go live. Baskets can be returned as a whole or by item.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    intro: 'How account information is handled, in plain language.',
    body: [
      { heading: 'Authentication and account data', text: 'Email and password authentication is handled by Supabase Auth. Passwords are not stored in BundleBasket catalogue tables. Your optional display name is stored in your Supabase Auth account metadata.' },
      { heading: 'Shopping data', text: 'Signed-in cart and wishlist items are saved to your account and protected so only you can access them. Guest shopping data remains in the current browser session. Orders and delivery addresses are not part of the current application.' },
      { heading: 'Your choices', text: 'You can update your display name or log out from your account page. Account deletion and data export are not currently available in the storefront.' },
    ],
  },
  terms: {
    title: 'Terms of Service',
    intro: 'The ground rules for using BundleBasket.',
    body: [
      { heading: 'Preview status', text: 'The storefront catalogue is loaded from Supabase. Checkout, order placement and payments are not currently available.' },
      { heading: 'Vendors', text: 'Vendor applications are reviewed before onboarding. Vendors agree to accurate listings, fair pricing and our quality standards.' },
      { heading: 'Fair use', text: 'Be kind to our support team and our vendors. We may suspend accounts that abuse the platform, listings or other shoppers.' },
    ],
  },
};

export function StaticPage({ slug }: StaticPageProps) {
  const page = content[slug];
  const Icon = { about: Building2, contact: Mail, help: HelpCircle, privacy: ShieldCheck, terms: ScrollText }[slug];

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
        <Icon className="h-7 w-7" />
      </span>
      <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">{page.title}</h1>
      <p className="mt-3 text-base leading-relaxed text-ink-500">{page.intro}</p>

      <div className="mt-10 space-y-8">
        {page.body.map((b) => (
          <div key={b.heading} className="rounded-2xl border border-ink-100 bg-white p-6 shadow-card">
            <h2 className="font-display text-lg font-bold text-ink-900">{b.heading}</h2>
            <p className="mt-2 leading-relaxed text-ink-600">{b.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl bg-gradient-to-r from-brand-700 to-emerald-700 p-8 text-center">
        <h3 className="font-display text-xl font-bold text-white">Ready to fill your basket?</h3>
        <p className="mt-1.5 text-sm text-brand-100">Everything you need, one basket away.</p>
        <Link
          to="/shop"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-brand-800 transition-transform hover:scale-[1.02] active:scale-95"
        >
          Start Shopping <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <p className="font-display text-7xl font-bold text-brand-200">404</p>
      <h1 className="mt-4 font-display text-2xl font-bold text-ink-900">This aisle is empty</h1>
      <p className="mt-2 text-sm text-ink-500">
        The page you're looking for doesn't exist or has moved. Let's get you back to shopping.
      </p>
      <Link
        to="/"
        className="mt-7 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-700"
      >
        Back to homepage <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
