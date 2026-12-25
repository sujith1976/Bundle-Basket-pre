import { supabase } from '@/lib/supabase';
import type { TableRow } from '@/types/database';

const PRODUCT_IMAGE_BUCKET = 'bundlebasket-product-images';
const PRODUCT_IMAGE_SIGNED_URL_TTL_SECONDS = 3600;
const PRODUCT_IMAGE_SIGNING_BATCH_SIZE = 100;
const MAX_PRODUCT_IMAGE_SIZE = 5 * 1024 * 1024;
const PRODUCT_IMAGE_EXTENSIONS: Record<string, string> = {
  'image/avif': 'avif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const PRIVATE_PRODUCT_IMAGE_PATH_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/i;
const PRIVATE_PRODUCT_IMAGE_URL_PATTERN =
  /\/storage\/v1\/(?:object|render\/image)\/(?:sign\/|public\/|authenticated\/)?bundlebasket-product-images\//i;
const PRIVATE_PRODUCT_BUCKET_PATH_PATTERN = /(?:^|\/)bundlebasket-product-images\//i;

type MembershipRow = Pick<
  TableRow<'vendor_memberships'>,
  'id' | 'vendor_id' | 'user_id' | 'role' | 'status'
>;
type VendorRow = Pick<TableRow<'vendors'>, 'id' | 'name' | 'location' | 'status'>;
type ProductRow = Pick<
  TableRow<'products'>,
  | 'id'
  | 'slug'
  | 'vendor_id'
  | 'name'
  | 'description'
  | 'price'
  | 'original_price'
  | 'currency_code'
  | 'image_url'
  | 'image_storage_path'
  | 'tags'
  | 'in_stock'
  | 'stock_quantity'
  | 'status'
  | 'rejection_reason'
  | 'reviewed_at'
  | 'created_at'
  | 'updated_at'
>;
type SubmissionRow = Pick<
  TableRow<'vendor_product_submissions'>,
  | 'id'
  | 'vendor_id'
  | 'product_id'
  | 'submission_type'
  | 'proposed_name'
  | 'proposed_description'
  | 'proposed_image_storage_path'
  | 'proposed_tags'
  | 'proposed_category_ids'
  | 'proposed_purpose_ids'
  | 'status'
  | 'submitted_at'
  | 'reviewed_at'
  | 'rejection_reason'
>;

const PRODUCT_COLUMNS =
  'id, slug, vendor_id, name, description, price, original_price, currency_code, image_url, image_storage_path, tags, in_stock, stock_quantity, status, rejection_reason, reviewed_at, created_at, updated_at';
const SUBMISSION_COLUMNS =
  'id, vendor_id, product_id, submission_type, proposed_name, proposed_description, proposed_image_storage_path, proposed_tags, proposed_category_ids, proposed_purpose_ids, status, submitted_at, reviewed_at, rejection_reason';

export interface VendorMembership {
  membershipId: string;
  vendorId: string;
  vendorName: string;
  vendorLocation: string;
  role: MembershipRow['role'];
}

export interface VendorProductSubmission extends SubmissionRow {
  imageSrc: string;
}

export interface VendorProduct extends ProductRow {
  imageSrc: string;
  submissions: VendorProductSubmission[];
  categoryIds: string[];
  purposeIds: string[];
}

export interface ProductDraftInput {
  name: string;
  description: string;
  price: number;
  originalPrice: number;
  tags: string[];
  stockQuantity: number | null;
  inStock: boolean;
  categoryIds: string[];
  purposeIds: string[];
}

export type ProductTaxonomyOption = Pick<
  TableRow<'categories'>,
  'id' | 'name'
>;
export type PurposeTaxonomyOption = Pick<
  TableRow<'purposes'>,
  'id' | 'name'
>;

export interface VendorProductStats {
  total: number;
  draft: number;
  pendingReview: number;
  published: number;
  rejected: number;
  archived: number;
  unavailable: number;
}

const EMPTY_PRODUCT_STATS: VendorProductStats = {
  total: 0,
  draft: 0,
  pendingReview: 0,
  published: 0,
  rejected: 0,
  archived: 0,
  unavailable: 0,
};

function getLegacyImageUrl(imageUrl: string): string {
  if (
    PRIVATE_PRODUCT_IMAGE_PATH_PATTERN.test(imageUrl)
    || PRIVATE_PRODUCT_IMAGE_URL_PATTERN.test(imageUrl)
    || PRIVATE_PRODUCT_BUCKET_PATH_PATTERN.test(imageUrl)
  ) {
    return '';
  }
  return imageUrl;
}

function throwServiceError(action: string, error: { message: string }): never {
  throw new Error(`${action}: ${error.message}`);
}

async function getSignedImageUrls(paths: readonly (string | null)[]): Promise<Map<string, string>> {
  const uniquePaths = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  const signedUrls = new Map<string, string>();

  for (let offset = 0; offset < uniquePaths.length; offset += PRODUCT_IMAGE_SIGNING_BATCH_SIZE) {
    const batch = uniquePaths.slice(offset, offset + PRODUCT_IMAGE_SIGNING_BATCH_SIZE);
    try {
      const { data, error } = await supabase.storage
        .from(PRODUCT_IMAGE_BUCKET)
        .createSignedUrls(batch, PRODUCT_IMAGE_SIGNED_URL_TTL_SECONDS);
      if (error || !data) continue;

      for (const result of data) {
        if (!result.error && result.path && result.signedUrl) {
          signedUrls.set(result.path, result.signedUrl);
        }
      }
    } catch {
      // Product data remains usable if an individual image cannot be signed.
    }
  }

  return signedUrls;
}

export async function refreshVendorProductImageUrl(path: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.storage
      .from(PRODUCT_IMAGE_BUCKET)
      .createSignedUrl(path, PRODUCT_IMAGE_SIGNED_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}

async function loadMyMembershipRows(): Promise<MembershipRow[]> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error(`Unable to verify your account: ${authError.message}`);
  if (!authData.user) throw new Error('Sign in to access vendor tools.');

  const { data, error } = await supabase
    .from('vendor_memberships')
    .select('id, vendor_id, user_id, role, status')
    .eq('user_id', authData.user.id)
    .eq('status', 'active');

  if (error) throwServiceError('Unable to load vendor memberships', error);
  return data;
}

export async function getMyApprovedVendorMemberships(): Promise<VendorMembership[]> {
  const memberships = await loadMyMembershipRows();
  if (memberships.length === 0) return [];

  const vendorIds = [...new Set(memberships.map((membership) => membership.vendor_id))];
  const { data: vendors, error } = await supabase
    .from('vendors')
    .select('id, name, location, status')
    .in('id', vendorIds)
    .eq('status', 'approved');

  if (error) throwServiceError('Unable to load approved vendor details', error);

  const vendorsById = new Map(vendors.map((vendor: VendorRow) => [vendor.id, vendor]));
  return memberships.flatMap((membership) => {
    const vendor = vendorsById.get(membership.vendor_id);
    if (!vendor || membership.status !== 'active') return [];
    return [{
      membershipId: membership.id,
      vendorId: vendor.id,
      vendorName: vendor.name,
      vendorLocation: vendor.location,
      role: membership.role,
    }];
  });
}

async function requireVendorRole(
  vendorId: string,
  allowedRoles: readonly MembershipRow['role'][],
): Promise<VendorMembership> {
  const memberships = await getMyApprovedVendorMemberships();
  const membership = memberships.find((candidate) => candidate.vendorId === vendorId);
  if (!membership || !allowedRoles.includes(membership.role)) {
    throw new Error('You do not have an active membership with permission for this vendor.');
  }
  return membership;
}

export async function getVendorProductStats(vendorId: string): Promise<VendorProductStats> {
  await requireVendorRole(vendorId, ['owner', 'manager', 'staff']);

  const { data, error } = await supabase
    .from('products')
    .select('status, in_stock')
    .eq('vendor_id', vendorId);
  if (error) throwServiceError('Unable to load product statistics', error);

  return data.reduce<VendorProductStats>((stats, row) => {
    stats.total += 1;
    if (row.status === 'pending_review') stats.pendingReview += 1;
    else stats[row.status] += 1;
    if (!row.in_stock) stats.unavailable += 1;
    return stats;
  }, { ...EMPTY_PRODUCT_STATS });
}

export async function getVendorProducts(vendorId: string): Promise<VendorProduct[]> {
  await requireVendorRole(vendorId, ['owner', 'manager', 'staff']);

  const [{ data: products, error: productsError }, { data: submissions, error: submissionsError }] =
    await Promise.all([
      supabase
        .from('products')
        .select(PRODUCT_COLUMNS)
        .eq('vendor_id', vendorId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('vendor_product_submissions')
        .select(SUBMISSION_COLUMNS)
        .eq('vendor_id', vendorId)
        .order('submitted_at', { ascending: false }),
    ]);

  if (productsError) throwServiceError('Unable to load vendor products', productsError);
  if (submissionsError) throwServiceError('Unable to load product review history', submissionsError);

  const latestSubmissions: SubmissionRow[] = [];
  const seenProductIds = new Set<string>();
  for (const submission of submissions) {
    if (seenProductIds.has(submission.product_id)) continue;
    seenProductIds.add(submission.product_id);
    latestSubmissions.push(submission);
  }

  const signedUrls = await getSignedImageUrls([
    ...products.map((product) => product.image_storage_path),
    ...latestSubmissions.map((submission) => submission.proposed_image_storage_path),
  ]);
  const submissionsByProduct = new Map<string, VendorProductSubmission[]>();

  for (const submission of latestSubmissions) {
    const mapped: VendorProductSubmission = {
      ...submission,
      imageSrc: signedUrls.get(submission.proposed_image_storage_path) ?? '',
    };
    const productSubmissions = submissionsByProduct.get(submission.product_id) ?? [];
    productSubmissions.push(mapped);
    submissionsByProduct.set(submission.product_id, productSubmissions);
  }

  return products.map((product) => ({
    ...product,
    imageSrc: product.image_storage_path
      ? signedUrls.get(product.image_storage_path) ?? getLegacyImageUrl(product.image_url)
      : getLegacyImageUrl(product.image_url),
    submissions: submissionsByProduct.get(product.id) ?? [],
    categoryIds: [],
    purposeIds: [],
  }));
}

export async function getVendorProduct(productId: string): Promise<VendorProduct> {
  const { data: product, error } = await supabase
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('id', productId)
    .maybeSingle();

  if (error) throwServiceError('Unable to load this product', error);
  if (!product) throw new Error('This product is unavailable or you do not have access to it.');
  await requireVendorRole(product.vendor_id, ['owner', 'manager', 'staff']);

  const [
    { data: categoryLinks, error: categoriesError },
    { data: purposeLinks, error: purposesError },
    { data: submissions, error: submissionsError },
  ] = await Promise.all([
    supabase.from('product_categories').select('category_id').eq('product_id', productId),
    supabase.from('product_purposes').select('purpose_id').eq('product_id', productId),
    supabase
      .from('vendor_product_submissions')
      .select(SUBMISSION_COLUMNS)
      .eq('product_id', productId)
      .order('submitted_at', { ascending: false }),
  ]);

  if (categoriesError) throwServiceError('Unable to load product categories', categoriesError);
  if (purposesError) throwServiceError('Unable to load product purposes', purposesError);
  if (submissionsError) throwServiceError('Unable to load product review history', submissionsError);

  const latestSubmission = submissions[0] ?? null;
  const signedUrls = await getSignedImageUrls([
    product.image_storage_path,
    latestSubmission?.proposed_image_storage_path ?? null,
  ]);

  return {
    ...product,
    imageSrc: product.image_storage_path
      ? signedUrls.get(product.image_storage_path) ?? getLegacyImageUrl(product.image_url)
      : getLegacyImageUrl(product.image_url),
    submissions: latestSubmission
      ? [{
        ...latestSubmission,
        imageSrc: signedUrls.get(latestSubmission.proposed_image_storage_path) ?? '',
      }]
      : [],
    categoryIds: categoryLinks.map((link) => link.category_id),
    purposeIds: purposeLinks.map((link) => link.purpose_id),
  };
}

export async function getProductTaxonomies(): Promise<{
  categories: ProductTaxonomyOption[];
  purposes: PurposeTaxonomyOption[];
}> {
  const [{ data: categories, error: categoriesError }, { data: purposes, error: purposesError }] =
    await Promise.all([
      supabase
        .from('categories')
        .select('id, name')
        .eq('is_active', true)
        .order('sort_order')
        .order('name'),
      supabase
        .from('purposes')
        .select('id, name')
        .eq('is_active', true)
        .order('sort_order')
        .order('name'),
    ]);

  if (categoriesError) throwServiceError('Unable to load active categories', categoriesError);
  if (purposesError) throwServiceError('Unable to load active purposes', purposesError);
  return { categories, purposes };
}

export async function createVendorProductDraft(
  vendorId: string,
  input: ProductDraftInput,
): Promise<string> {
  await requireVendorRole(vendorId, ['owner', 'manager']);
  const { data, error } = await supabase.rpc('vendor_create_product_draft', {
    p_vendor_id: vendorId,
    p_name: input.name,
    p_description: input.description,
    p_price: input.price,
    p_original_price: input.originalPrice,
    p_tags: input.tags,
    p_stock_quantity: input.stockQuantity,
    p_in_stock: input.inStock,
    p_category_ids: input.categoryIds,
    p_purpose_ids: input.purposeIds,
  });

  if (error) throwServiceError('Unable to create product draft', error);
  return data;
}

export async function uploadVendorProductImage(
  vendorId: string,
  productId: string,
  file: File,
): Promise<string> {
  await requireVendorRole(vendorId, ['owner', 'manager']);
  const { data: product, error: productError } = await supabase
    .from('products')
    .select('id')
    .eq('id', productId)
    .eq('vendor_id', vendorId)
    .maybeSingle();

  if (productError) throwServiceError('Unable to verify product ownership', productError);
  if (!product) throw new Error('This product is unavailable for your vendor.');

  const extension = PRODUCT_IMAGE_EXTENSIONS[file.type];
  if (!extension) {
    throw new Error('Choose a JPEG, PNG, WebP or AVIF product image.');
  }
  if (file.size === 0 || file.size > MAX_PRODUCT_IMAGE_SIZE) {
    throw new Error('Product images must be larger than 0 bytes and no larger than 5 MB.');
  }

  const path = `${vendorId}/${productId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });

  if (error) throwServiceError('Unable to upload product image', error);
  return path;
}

export async function removeUnreferencedProductImage(path: string): Promise<void> {
  const { error } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove([path]);
  if (error) throwServiceError('Unable to clean up the unassociated product image', error);
}

export async function saveVendorProductDraft(
  vendorId: string,
  productId: string,
  input: ProductDraftInput,
  imageStoragePath: string | null,
): Promise<void> {
  await requireVendorRole(vendorId, ['owner', 'manager']);
  const { error } = await supabase.rpc('vendor_save_product_draft', {
    p_vendor_id: vendorId,
    p_product_id: productId,
    p_name: input.name,
    p_description: input.description,
    p_image_storage_path: imageStoragePath,
    p_tags: input.tags,
    p_price: input.price,
    p_original_price: input.originalPrice,
    p_stock_quantity: input.stockQuantity,
    p_in_stock: input.inStock,
    p_category_ids: input.categoryIds,
    p_purpose_ids: input.purposeIds,
  });
  if (error) throwServiceError('Unable to save product draft', error);
}

export async function submitVendorProduct(vendorId: string, productId: string): Promise<void> {
  await requireVendorRole(vendorId, ['owner', 'manager']);
  const { error } = await supabase.rpc('vendor_submit_product', {
    p_vendor_id: vendorId,
    p_product_id: productId,
  });
  if (error) throwServiceError('Unable to submit product for review', error);
}

export async function submitVendorProductChanges(
  vendorId: string,
  productId: string,
  input: Pick<ProductDraftInput, 'name' | 'description' | 'tags' | 'categoryIds' | 'purposeIds'>,
  imageStoragePath: string,
): Promise<void> {
  await requireVendorRole(vendorId, ['owner', 'manager']);
  const { error } = await supabase.rpc('vendor_submit_product_changes', {
    p_vendor_id: vendorId,
    p_product_id: productId,
    p_name: input.name,
    p_description: input.description,
    p_image_storage_path: imageStoragePath,
    p_tags: input.tags,
    p_category_ids: input.categoryIds,
    p_purpose_ids: input.purposeIds,
  });
  if (error) throwServiceError('Unable to submit product changes for review', error);
}

export async function updateVendorProductPrice(
  vendorId: string,
  productId: string,
  price: number,
  originalPrice: number,
): Promise<void> {
  await requireVendorRole(vendorId, ['owner', 'manager']);
  const { error } = await supabase.rpc('vendor_update_product_price', {
    p_vendor_id: vendorId,
    p_product_id: productId,
    p_price: price,
    p_original_price: originalPrice,
  });
  if (error) throwServiceError('Unable to update product price', error);
}

export async function updateVendorProductStock(
  vendorId: string,
  productId: string,
  stockQuantity: number | null,
  inStock: boolean,
): Promise<void> {
  await requireVendorRole(vendorId, ['owner', 'manager', 'staff']);
  const { error } = await supabase.rpc('vendor_update_product_stock', {
    p_vendor_id: vendorId,
    p_product_id: productId,
    p_stock_quantity: stockQuantity,
    p_in_stock: inStock,
  });
  if (error) throwServiceError('Unable to update product stock', error);
}

export async function archiveVendorProduct(vendorId: string, productId: string): Promise<void> {
  await requireVendorRole(vendorId, ['owner', 'manager']);
  const { error } = await supabase.rpc('vendor_archive_product', {
    p_vendor_id: vendorId,
    p_product_id: productId,
  });
  if (error) throwServiceError('Unable to archive product', error);
}
