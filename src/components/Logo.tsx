import { Package, ShoppingBasket } from 'lucide-react';
import { Link } from 'react-router-dom';

interface LogoProps {
  variant?: 'default' | 'light';
  size?: 'md' | 'lg';
}

export function Logo({ variant = 'default', size = 'md' }: LogoProps) {
  const iconSize = size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const titleSize = size === 'lg' ? 'text-2xl' : 'text-xl';
  const taglineSize = size === 'lg' ? 'text-[11px]' : 'text-[9px]';

  return (
    <Link to="/" className="flex items-center gap-2.5 group" aria-label="BundleBasket home">
      <span
        className={`relative ${iconSize} rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-md shadow-brand-600/30 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105`}
      >
        <ShoppingBasket className="h-1/2 w-1/2 text-white" strokeWidth={2.2} />
        <Package className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-amber-400 text-white p-0.5 shadow" strokeWidth={2.5} />
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-display font-bold ${titleSize} tracking-tight ${variant === 'light' ? 'text-white' : 'text-ink-900'}`}>
          Bundle<span className="text-brand-600">Basket</span>
        </span>
        <span className={`${taglineSize} font-medium uppercase tracking-[0.18em] mt-1 ${variant === 'light' ? 'text-brand-100' : 'text-ink-400'}`}>
          One basket. Everything.
        </span>
      </span>
    </Link>
  );
}
