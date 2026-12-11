import { Heart, ShoppingCart, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Product } from '@/types';
import { useCart, useWishlist } from '@/store/ShopContext';
import { useCatalog } from '@/store/CatalogContext';

interface ProductCardProps {
  product: Product;
}

export function formatINR(value: number): string {
  return `₹${value.toLocaleString('en-IN')}`;
}

export function discountPercent(product: Product): number {
  if (product.originalPrice <= 0) return 0;
  return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart, isLoading: isCartLoading } = useCart();
  const { toggle, isWishlisted, isLoading: isWishlistLoading } = useWishlist();
  const { vendorsById } = useCatalog();
  const wishlisted = isWishlisted(product.id);
  const discount = discountPercent(product);
  const vendorName = vendorsById.get(product.vendorId)?.name ?? 'Marketplace';

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl bg-white border border-ink-100 shadow-card transition-all duration-300 hover:shadow-card-hover hover:-translate-y-1">
      <Link to={`/product/${product.id}`} className="relative block aspect-square overflow-hidden bg-ink-50">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {discount >= 25 && (
          <span className="absolute top-3 left-3 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white shadow">
            {discount}% OFF
          </span>
        )}
        {!product.inStock && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm font-semibold text-ink-700">
            Out of stock
          </span>
        )}
      </Link>

      <button
        onClick={() => toggle(product.id)}
        disabled={isWishlistLoading}
        aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
        className={`absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full shadow transition-all duration-200 active:scale-90 disabled:cursor-wait disabled:opacity-70 ${
          wishlisted
            ? 'bg-rose-500 text-white'
            : 'bg-white/95 text-ink-500 hover:text-rose-500 hover:bg-white'
        }`}
      >
        <Heart className={`h-4 w-4 ${wishlisted ? 'fill-current' : ''}`} />
      </button>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-600">
          {vendorName}
        </p>
        <Link to={`/product/${product.id}`} className="line-clamp-2 text-sm font-semibold leading-snug text-ink-900 hover:text-brand-700 transition-colors">
          {product.name}
        </Link>
        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-1 rounded-md bg-brand-50 px-1.5 py-0.5 text-xs font-bold text-ink-800">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {product.rating.toFixed(1)}
          </span>
          <span className="text-xs text-ink-400">({product.reviewCount})</span>
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="flex flex-col">
            <span className="text-lg font-bold text-ink-900">{formatINR(product.price)}</span>
            {product.originalPrice > product.price && (
              <span className="text-xs text-ink-400 line-through">{formatINR(product.originalPrice)}</span>
            )}
          </div>
          <button
            onClick={() => addToCart(product.id)}
            disabled={!product.inStock || product.stockQuantity === 0 || isCartLoading}
            className="flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition-all duration-200 hover:bg-brand-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-400"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
