import { Link } from 'react-router-dom';
import { Facebook, Instagram, Mail, MapPin, Phone, ShieldCheck, Truck, Twitter, Undo2 } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useCatalog } from '@/store/CatalogContext';

export function Footer() {
  const { categories } = useCatalog();

  return (
    <footer className="mt-20 border-t border-ink-100 bg-ink-50">
      {/* Trust bar */}
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Truck, title: 'Fast Delivery', text: 'Same-day delivery in 40+ cities' },
            { icon: ShieldCheck, title: 'Secure Shopping', text: 'Protected payments and data' },
            { icon: Undo2, title: 'Easy Returns', text: '7-day no-questions returns' },
            { icon: Mail, title: '24/7 Support', text: 'Real people, real help' },
          ].map((f) => (
            <div key={f.title} className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                <f.icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-bold text-ink-900">{f.title}</span>
                <span className="block text-sm text-ink-500">{f.text}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-ink-200/70">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-500">
              BundleBasket brings everything you need for everyday life, special occasions and new
              beginnings together — thoughtfully bundled, delivered fast.
            </p>
            <div className="mt-5 flex gap-2">
              {[Instagram, Twitter, Facebook].map((Icon, i) => (
                <a
                  key={i}
                  href="#"
                  aria-label="Social link"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink-500 shadow-sm transition-all hover:bg-brand-600 hover:text-white"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-ink-900">Shop</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/shop" className="text-ink-500 transition-colors hover:text-brand-700">Shop All</Link></li>
              <li><Link to="/purposes" className="text-ink-500 transition-colors hover:text-brand-700">Shop by Purpose</Link></li>
              <li><Link to="/baskets" className="text-ink-500 transition-colors hover:text-brand-700">Smart Baskets</Link></li>
              <li><Link to="/collection/weekly-essentials" className="text-ink-500 transition-colors hover:text-brand-700">Weekly Essentials</Link></li>
              <li><Link to="/collection/festivals" className="text-ink-500 transition-colors hover:text-brand-700">Festivals</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-ink-900">Company</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/about" className="text-ink-500 transition-colors hover:text-brand-700">About Us</Link></li>
              <li><Link to="/contact" className="text-ink-500 transition-colors hover:text-brand-700">Contact</Link></li>
              <li><Link to="/help" className="text-ink-500 transition-colors hover:text-brand-700">Help Center</Link></li>
              <li><Link to="/privacy" className="text-ink-500 transition-colors hover:text-brand-700">Privacy Policy</Link></li>
              <li><Link to="/terms" className="text-ink-500 transition-colors hover:text-brand-700">Terms of Service</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-ink-900">Categories</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              {categories.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link to={`/category/${c.id}`} className="text-ink-500 transition-colors hover:text-brand-700">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-ink-200/70">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-ink-400 sm:flex-row">
            <p>© {new Date().getFullYear()} BundleBasket. All rights reserved.</p>
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> Made for smart shoppers everywhere
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
