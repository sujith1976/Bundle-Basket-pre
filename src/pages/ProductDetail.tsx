import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Heart,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from 'lucide-react';
import { EmptyState, RatingStars, SectionHeader, formatINR } from '@/components/shared';
import { ProductCard, discountPercent } from '@/components/ProductCard';
import { QuantityStepper } from '@/pages/Baskets';
import { useCart, useWishlist } from '@/store/ShopContext';
import { useCatalog } from '@/store/CatalogContext';

export function ProductDetailPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { products, productsById, categoriesById, vendorsById } = useCatalog();
  const product = productId ? productsById.get(productId) : undefined;
  const { addToCart, isLoading: isCartLoading } = useCart();
  const { toggle, isWishlisted, isLoading: isWishlistLoading } = useWishlist();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <EmptyState
          icon={Search}
          title="Product not found"
          text="This product doesn't exist or has been removed."
          action={
            <Link to="/shop" className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white">
              Browse all products
            </Link>
          }
        />
      </div>
    );
  }

  const vendor = vendorsById.get(product.vendorId);
  const category = categoriesById.get(product.categoryId);
  const discount = discountPercent(product);
  const wishlisted = isWishlisted(product.id);
  const related = products
    .filter((candidate) => {
      if (candidate.id === product.id) return false;
      const sharesCategory = product.categoryIds?.some((id) => candidate.categoryIds?.includes(id)) ?? false;
      const sharesPurpose = product.purposeIds?.some((id) => candidate.purposeIds?.includes(id)) ?? false;
      return sharesCategory || sharesPurpose;
    })
    .slice(0, 5);

  const handleAdd = () => {
    addToCart(product.id, quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <button
        onClick={() => navigate(-1)}
        className="mb-6 flex items-center gap-1.5 text-sm font-semibold text-ink-500 transition-colors hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="grid gap-10 lg:grid-cols-2">
        {/* Image */}
        <div className="animate-fade-up">
          <div className="relative overflow-hidden rounded-3xl shadow-card">
            <img src={product.image} alt={product.name} className="aspect-square w-full object-cover" />
            {discount > 0 && (
              <span className="absolute left-4 top-4 rounded-full bg-brand-600 px-3.5 py-1.5 text-sm font-bold text-white shadow">
                {discount}% OFF
              </span>
            )}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              { icon: Truck, label: 'Fast delivery' },
              { icon: RotateCcw, label: '7-day returns' },
              { icon: ShieldCheck, label: 'Quality checked' },
            ].map((f) => (
              <div key={f.label} className="flex items-center justify-center gap-2 rounded-xl border border-ink-100 bg-ink-50/60 py-3 text-xs font-semibold text-ink-600">
                <f.icon className="h-4 w-4 text-brand-600" />
                {f.label}
              </div>
            ))}
          </div>
        </div>

        {/* Info */}
        <div className="animate-fade-up [animation-delay:100ms]">
          {category && (
            <Link
              to={`/category/${category.id}`}
              className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600 hover:text-brand-800"
            >
              {category.name}
            </Link>
          )}
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
            {product.name}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <RatingStars rating={product.rating} count={product.reviewCount} />
          </div>

          <div className="mt-5 flex items-end gap-3">
            <span className="text-3xl font-bold text-ink-900 sm:text-4xl">{formatINR(product.price)}</span>
            {product.originalPrice > product.price && (
              <>
                <span className="pb-1 text-lg text-ink-400 line-through">{formatINR(product.originalPrice)}</span>
                <span className="pb-1.5 text-sm font-bold text-brand-600">
                  Save {formatINR(product.originalPrice - product.price)}
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-ink-400">Inclusive of all taxes</p>

          <p className="mt-5 leading-relaxed text-ink-600">{product.description}</p>

          {vendor && (
            <Link
              to={category ? `/category/${category.id}` : '/shop'}
              className="mt-5 flex items-center gap-3 rounded-2xl border border-ink-100 bg-ink-50/60 p-4 transition-colors hover:border-brand-200"
            >
              <img src={vendor.image} alt={vendor.name} className="h-12 w-12 rounded-xl object-cover" />
              <div className="flex-1">
                <p className="flex items-center gap-1 text-sm font-bold text-ink-900">
                  {vendor.name}
                  <BadgeCheck className="h-4 w-4 text-brand-600" />
                </p>
                <p className="text-xs text-ink-500">{vendor.tagline}</p>
              </div>
              <span className="flex items-center gap-1 text-sm font-bold text-ink-700">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {vendor.rating.toFixed(1)}
              </span>
            </Link>
          )}

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <QuantityStepper
              quantity={quantity}
              max={product.inStock && product.stockQuantity !== 0
                ? Math.min(product.stockQuantity ?? 99, 99)
                : 1}
              onChange={(q) => setQuantity(Math.max(1, q))}
            />
            <button
              onClick={handleAdd}
              disabled={!product.inStock || product.stockQuantity === 0 || isCartLoading}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-400 ${
                added ? 'bg-emerald-700' : 'bg-brand-600 hover:bg-brand-700'
              }`}
            >
              <ShoppingCart className="h-4.5 w-4.5" />
              {product.inStock && product.stockQuantity !== 0
                ? (added ? 'Added to cart' : 'Add to Cart')
                : 'Out of stock'}
            </button>
            <button
              onClick={() => toggle(product.id)}
              disabled={isWishlistLoading}
              aria-label="Toggle wishlist"
              className={`flex h-12 w-12 items-center justify-center rounded-xl border transition-all active:scale-90 disabled:cursor-wait disabled:opacity-70 ${
                wishlisted
                  ? 'border-rose-200 bg-rose-50 text-rose-500'
                  : 'border-ink-200 bg-white text-ink-500 hover:border-rose-200 hover:text-rose-500'
              }`}
            >
              <Heart className={`h-5 w-5 ${wishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>
          {added && (
            <Link to="/cart" className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline">
              Go to cart →
            </Link>
          )}

          <div className="mt-6 space-y-2 border-t border-ink-100 pt-5 text-sm text-ink-500">
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-brand-600" />
              Delivery available across 40+ cities · {vendor?.location ?? 'India'}
            </p>
            <p className="flex items-center gap-2">
              <BadgeCheck className="h-4 w-4 text-brand-600" />
              {product.tags.map((t) => `#${t}`).join('  ')}
            </p>
          </div>
        </div>
      </div>

      {/* Related */}
      <div className="mt-16">
        <SectionHeader
          title="Related products"
          subtitle="More picks from this category and purpose."
          linkTo={category ? `/category/${category.id}` : '/shop'}
          linkLabel="See category"
        />
        {related.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 px-6 py-10 text-center text-sm text-ink-500">
            No related products are available yet.
          </p>
        )}
      </div>
    </div>
  );
}
