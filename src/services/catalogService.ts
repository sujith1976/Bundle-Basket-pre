import type { Category, Product, Purpose, SmartBasket, Vendor } from '@/types';
import type { TableRow } from '@/types/database';
import { supabase } from '@/lib/supabase';

type CategoryRow = Pick<
  TableRow<'categories'>,
  'id' | 'name' | 'description' | 'image_url' | 'sort_order' | 'is_active'
>;
type PurposeRow = Pick<
  TableRow<'purposes'>,
  'id' | 'name' | 'description' | 'image_url' | 'accent' | 'sort_order' | 'is_active'
>;
type VendorRow = Pick<
  TableRow<'vendors'>,
  'id' | 'name' | 'tagline' | 'location' | 'rating' | 'product_count' | 'image_url' | 'status'
>;
type ProductRow = Pick<
  TableRow<'products'>,
  | 'id'
  | 'vendor_id'
  | 'name'
  | 'description'
  | 'price'
  | 'original_price'
  | 'rating'
  | 'review_count'
  | 'image_url'
  | 'tags'
  | 'trending'
  | 'best_seller'
  | 'weekly_essential'
  | 'festival'
  | 'in_stock'
  | 'stock_quantity'
  | 'status'
>;
type ProductCategoryRow = Pick<TableRow<'product_categories'>, 'product_id' | 'category_id'>;
type ProductPurposeRow = Pick<TableRow<'product_purposes'>, 'product_id' | 'purpose_id'>;
type SmartBasketRow = Pick<
  TableRow<'smart_baskets'>,
  'id' | 'name' | 'description' | 'purpose_id' | 'image_url' | 'color' | 'status'
>;
type SmartBasketItemRow = Pick<
  TableRow<'smart_basket_items'>,
  'basket_id' | 'product_id' | 'quantity' | 'position'
>;

export interface CatalogData {
  categories: Category[];
  purposes: Purpose[];
  vendors: Vendor[];
  products: Product[];
  smartBaskets: SmartBasket[];
}

export function partitionSmartBasketItemsByAvailability(
  basket: SmartBasket,
  productsById: ReadonlyMap<string, Product>,
): {
  availableItems: SmartBasket['items'];
  unavailableItems: Array<{ productId: string; name: string }>;
} {
  const availableItems: SmartBasket['items'] = [];
  const unavailableItems: Array<{ productId: string; name: string }> = [];

  for (const item of basket.items) {
    const product = productsById.get(item.productId);
    if (product?.inStock) {
      availableItems.push(item);
    } else {
      unavailableItems.push({
        productId: item.productId,
        name: product?.name ?? 'Unavailable product',
      });
    }
  }

  return { availableItems, unavailableItems };
}

export async function getActiveCategories(): Promise<CategoryRow[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, description, image_url, sort_order, is_active')
    .eq('is_active', true)
    .order('sort_order')
    .order('name');

  if (error) throw new Error(`Unable to load active categories: ${error.message}`);
  return data;
}

export async function getActivePurposes(): Promise<PurposeRow[]> {
  const { data, error } = await supabase
    .from('purposes')
    .select('id, name, description, image_url, accent, sort_order, is_active')
    .eq('is_active', true)
    .order('sort_order')
    .order('name');

  if (error) throw new Error(`Unable to load active purposes: ${error.message}`);
  return data;
}

export async function getApprovedVendors(): Promise<VendorRow[]> {
  const { data, error } = await supabase
    .from('vendors')
    .select('id, name, tagline, location, rating, product_count, image_url, status')
    .eq('status', 'approved')
    .order('name');

  if (error) throw new Error(`Unable to load approved vendors: ${error.message}`);
  return data;
}

export async function getPublishedProducts(): Promise<ProductRow[]> {
  const { data, error } = await supabase
    .from('products')
    .select(
      'id, vendor_id, name, description, price, original_price, rating, review_count, image_url, tags, trending, best_seller, weekly_essential, festival, in_stock, stock_quantity, status',
    )
    .eq('status', 'published')
    .order('name');

  if (error) throw new Error(`Unable to load published products: ${error.message}`);
  return data;
}

export async function getProductCategoryRelationships(): Promise<ProductCategoryRow[]> {
  const { data, error } = await supabase
    .from('product_categories')
    .select('product_id, category_id')
    .order('category_id');

  if (error) throw new Error(`Unable to load product-category relationships: ${error.message}`);
  return data;
}

export async function getProductPurposeRelationships(): Promise<ProductPurposeRow[]> {
  const { data, error } = await supabase
    .from('product_purposes')
    .select('product_id, purpose_id')
    .order('purpose_id');

  if (error) throw new Error(`Unable to load product-purpose relationships: ${error.message}`);
  return data;
}

export async function getPublishedSmartBaskets(): Promise<SmartBasketRow[]> {
  const { data, error } = await supabase
    .from('smart_baskets')
    .select('id, name, description, purpose_id, image_url, color, status')
    .eq('status', 'published')
    .order('name');

  if (error) throw new Error(`Unable to load published smart baskets: ${error.message}`);
  return data;
}

export async function getSmartBasketItems(): Promise<SmartBasketItemRow[]> {
  const { data, error } = await supabase
    .from('smart_basket_items')
    .select('basket_id, product_id, quantity, position')
    .order('position');

  if (error) throw new Error(`Unable to load smart basket items: ${error.message}`);
  return data;
}

async function queryCatalog(): Promise<CatalogData> {
  const [
    categoryRows,
    purposeRows,
    vendorRows,
    productRows,
    categoryRelationships,
    purposeRelationships,
    basketRows,
    basketItemRows,
  ] = await Promise.all([
    getActiveCategories(),
    getActivePurposes(),
    getApprovedVendors(),
    getPublishedProducts(),
    getProductCategoryRelationships(),
    getProductPurposeRelationships(),
    getPublishedSmartBaskets(),
    getSmartBasketItems(),
  ]);

  const categories: Category[] = categoryRows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    image: row.image_url,
  }));
  const purposes: Purpose[] = purposeRows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    image: row.image_url,
    accent: row.accent,
  }));
  const vendors: Vendor[] = vendorRows.map((row) => ({
    id: row.id,
    name: row.name,
    tagline: row.tagline,
    location: row.location,
    rating: Number(row.rating),
    productCount: row.product_count,
    image: row.image_url,
  }));

  const categoryIds = new Set(categories.map((category) => category.id));
  const purposeIds = new Set(purposes.map((purpose) => purpose.id));
  const approvedVendorIds = new Set(vendors.map((vendor) => vendor.id));
  const categoryIdsByProduct = new Map<string, string[]>();
  const purposeIdsByProduct = new Map<string, string[]>();

  for (const relationship of categoryRelationships) {
    if (!categoryIds.has(relationship.category_id)) continue;
    const ids = categoryIdsByProduct.get(relationship.product_id) ?? [];
    ids.push(relationship.category_id);
    categoryIdsByProduct.set(relationship.product_id, ids);
  }
  for (const relationship of purposeRelationships) {
    if (!purposeIds.has(relationship.purpose_id)) continue;
    const ids = purposeIdsByProduct.get(relationship.product_id) ?? [];
    ids.push(relationship.purpose_id);
    purposeIdsByProduct.set(relationship.product_id, ids);
  }

  const products: Product[] = productRows
    .filter((row) => row.status === 'published' && approvedVendorIds.has(row.vendor_id))
    .map((row) => {
      const productCategoryIds = categoryIdsByProduct.get(row.id) ?? [];
      const productPurposeIds = purposeIdsByProduct.get(row.id) ?? [];

      return {
        id: row.id,
        name: row.name,
        description: row.description,
        price: Number(row.price),
        originalPrice: Number(row.original_price),
        rating: Number(row.rating),
        reviewCount: row.review_count,
        image: row.image_url,
        categoryId: productCategoryIds[0] ?? '',
        purposeId: productPurposeIds[0] ?? '',
        categoryIds: productCategoryIds,
        purposeIds: productPurposeIds,
        vendorId: row.vendor_id,
        tags: row.tags,
        trending: row.trending,
        bestSeller: row.best_seller,
        weeklyEssential: row.weekly_essential,
        festival: row.festival,
        inStock: row.in_stock,
        stockQuantity: row.stock_quantity,
      };
    });

  const productsById = new Map(products.map((product) => [product.id, product]));
  const activePurposeIds = new Set(purposes.map((purpose) => purpose.id));
  const basketIds = new Set(
    basketRows
      .filter((row) => row.status === 'published' && activePurposeIds.has(row.purpose_id))
      .map((row) => row.id),
  );
  const itemsByBasket = new Map<string, SmartBasket['items']>();

  for (const row of basketItemRows) {
    if (!basketIds.has(row.basket_id) || !productsById.has(row.product_id)) continue;
    const items = itemsByBasket.get(row.basket_id) ?? [];
    items.push({ productId: row.product_id, quantity: row.quantity });
    itemsByBasket.set(row.basket_id, items);
  }

  const smartBaskets: SmartBasket[] = basketRows
    .filter((row) => row.status === 'published' && activePurposeIds.has(row.purpose_id))
    .map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      purposeId: row.purpose_id,
      image: row.image_url,
      color: row.color,
      items: itemsByBasket.get(row.id) ?? [],
    }))
    .filter((basket) => basket.items.length > 0);

  return { categories, purposes, vendors, products, smartBaskets };
}

let catalogRequest: Promise<CatalogData> | null = null;

export function loadCatalogData(): Promise<CatalogData> {
  if (!catalogRequest) {
    catalogRequest = queryCatalog().catch((error: unknown) => {
      catalogRequest = null;
      throw error;
    });
  }
  return catalogRequest;
}

export function refreshCatalogData(): Promise<CatalogData> {
  catalogRequest = null;
  return loadCatalogData();
}

export function getSmartBasketTotals(
  basket: SmartBasket,
  productsById: ReadonlyMap<string, Product>,
): { price: number; originalPrice: number } {
  return basket.items.reduce(
    (totals, item) => {
      const product = productsById.get(item.productId);
      if (!product) return totals;
      return {
        price: totals.price + product.price * item.quantity,
        originalPrice: totals.originalPrice + product.originalPrice * item.quantity,
      };
    },
    { price: 0, originalPrice: 0 },
  );
}
