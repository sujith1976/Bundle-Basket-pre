import { supabase } from '@/lib/supabase';
import type { TableRow } from '@/types/database';

const PRODUCT_IMAGE_BUCKET = 'bundlebasket-product-images';
const PRODUCT_IMAGE_SIGNED_URL_TTL_SECONDS = 3600;
const PRODUCT_IMAGE_SIGNING_BATCH_SIZE = 100;

type ApplicationRow = TableRow<'vendor_applications'>;
type VendorRow = TableRow<'vendors'>;
type MembershipRow = TableRow<'vendor_memberships'>;
type ProductRow = TableRow<'products'>;
type SubmissionRow = TableRow<'vendor_product_submissions'>;

export type AdminVendorApplication = Pick<
  ApplicationRow,
  | 'id'
  | 'business_name'
  | 'business_description'
  | 'business_type'
  | 'business_location'
  | 'contact_person_name'
  | 'contact_email'
  | 'contact_phone'
  | 'website_url'
  | 'status'
  | 'submitted_at'
  | 'reviewed_at'
  | 'rejection_reason'
  | 'vendor_id'
>;

export interface AdminOverview {
  approvedVendorCount: number;
  pendingApplicationCount: number;
  pendingProductReviewCount: number;
  publishedProductCount: number;
  recentModeration: Array<Pick<
    SubmissionRow,
    'id' | 'product_id' | 'vendor_id' | 'submission_type' | 'status' | 'reviewed_at' | 'rejection_reason'
  >>;
}

export interface AdminVendorSummary {
  id: string;
  name: string;
  location: string;
  status: VendorRow['status'];
  createdAt: string;
  productCounts: Record<ProductRow['status'], number>;
  membershipCounts: Record<MembershipRow['role'], number>;
  inactiveMembershipCount: number;
}

export interface AdminPendingProductReview {
  submission: Pick<
    SubmissionRow,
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
  >;
  vendorName: string | null;
  imageUrl: string;
}

export interface AdminProductModerationDetail {
  product: Pick<
    ProductRow,
    | 'id'
    | 'vendor_id'
    | 'name'
    | 'description'
    | 'price'
    | 'original_price'
    | 'image_storage_path'
    | 'status'
    | 'reviewer_user_id'
    | 'reviewed_at'
    | 'rejection_reason'
  >;
  vendorName: string | null;
  submissions: Array<AdminPendingProductReview['submission'] & {
    imageUrl: string;
    reviewer_user_id: string | null;
    reviewed_at: string | null;
    rejection_reason: string | null;
  }>;
  productImageUrl: string;
}

function isTrustedAdmin(user: { app_metadata: Record<string, unknown> }): boolean {
  const claim = user.app_metadata.vendor_admin;
  return claim === true || claim === 'true';
}

export async function requireTrustedVendorAdmin(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw new Error(`Unable to verify administrator access: ${error.message}`);
  if (!data.user || !isTrustedAdmin(data.user)) {
    throw new Error('Trusted platform administrator access is required.');
  }
  return data.user.id;
}

function throwServiceError(action: string, error: { message: string }): never {
  throw new Error(`${action}: ${error.message}`);
}

async function countRows(
  table: 'vendors' | 'vendor_applications' | 'vendor_product_submissions' | 'products',
  column: string,
  value: string,
): Promise<number> {
  const { count, error } = await supabase
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq(column, value);
  if (error) throwServiceError(`Unable to load ${table} statistics`, error);
  return count ?? 0;
}

export async function getAdminOverview(): Promise<AdminOverview> {
  await requireTrustedVendorAdmin();
  const [
    approvedVendorCount,
    pendingApplicationCount,
    pendingProductReviewCount,
    publishedProductCount,
    moderationResult,
  ] = await Promise.all([
    countRows('vendors', 'status', 'approved'),
    countRows('vendor_applications', 'status', 'pending'),
    countRows('vendor_product_submissions', 'status', 'pending'),
    countRows('products', 'status', 'published'),
    supabase
      .from('vendor_product_submissions')
      .select('id, product_id, vendor_id, submission_type, status, reviewed_at, rejection_reason')
      .in('status', ['approved', 'rejected'])
      .not('reviewed_at', 'is', null)
      .order('reviewed_at', { ascending: false })
      .limit(6),
  ]);

  if (moderationResult.error) {
    throwServiceError('Unable to load recent product moderation activity', moderationResult.error);
  }

  return {
    approvedVendorCount,
    pendingApplicationCount,
    pendingProductReviewCount,
    publishedProductCount,
    recentModeration: moderationResult.data,
  };
}

export async function getAdminVendorApplications(): Promise<AdminVendorApplication[]> {
  await requireTrustedVendorAdmin();
  const { data, error } = await supabase
    .from('vendor_applications')
    .select(
      'id, business_name, business_description, business_type, business_location, contact_person_name, contact_email, contact_phone, website_url, status, submitted_at, reviewed_at, rejection_reason, vendor_id',
    )
    .order('submitted_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throwServiceError('Unable to load vendor applications', error);
  return data;
}

export async function approveVendorApplication(
  applicationId: string,
  vendorImageUrl: string,
): Promise<string> {
  await requireTrustedVendorAdmin();
  const normalizedUrl = vendorImageUrl.trim();
  let url: URL;
  try {
    url = new URL(normalizedUrl);
  } catch {
    throw new Error('Enter a valid HTTPS image URL.');
  }
  if (url.protocol !== 'https:' || !url.hostname || normalizedUrl.length > 2048) {
    throw new Error('Enter an HTTPS image URL no longer than 2,048 characters.');
  }

  const { data, error } = await supabase.rpc('approve_vendor_application', {
    p_application_id: applicationId,
    p_vendor_image_url: normalizedUrl,
  });
  if (error) throw new Error(`Unable to approve vendor application: ${error.message}`);
  return data;
}

export async function rejectVendorApplication(
  applicationId: string,
  rejectionReason: string,
): Promise<string> {
  await requireTrustedVendorAdmin();
  const normalizedReason = rejectionReason.trim();
  if (normalizedReason.length < 1 || normalizedReason.length > 2000) {
    throw new Error('Enter a rejection reason between 1 and 2,000 characters.');
  }
  const { data, error } = await supabase.rpc('reject_vendor_application', {
    p_application_id: applicationId,
    p_rejection_reason: normalizedReason,
  });
  if (error) throw new Error(`Unable to reject vendor application: ${error.message}`);
  return data;
}

export async function getAdminVendors(): Promise<AdminVendorSummary[]> {
  await requireTrustedVendorAdmin();
  const { data: vendors, error: vendorsError } = await supabase
    .from('vendors')
    .select('id, name, location, status, created_at')
    .order('name');
  if (vendorsError) throwServiceError('Unable to load vendor listing', vendorsError);
  if (vendors.length === 0) return [];

  const vendorIds = vendors.map((vendor) => vendor.id);
  const [{ data: products, error: productsError }, { data: memberships, error: membershipsError }] =
    await Promise.all([
      supabase.from('products').select('vendor_id, status').in('vendor_id', vendorIds),
      supabase.from('vendor_memberships').select('vendor_id, role, status').in('vendor_id', vendorIds),
    ]);
  if (productsError) throwServiceError('Unable to load vendor product counts', productsError);
  if (membershipsError) throwServiceError('Unable to load vendor membership overview', membershipsError);

  const productsByVendor = new Map<string, Record<ProductRow['status'], number>>();
  for (const product of products) {
    const counts = productsByVendor.get(product.vendor_id) ?? emptyProductCounts();
    counts[product.status] += 1;
    productsByVendor.set(product.vendor_id, counts);
  }
  const membershipsByVendor = new Map<string, {
    roles: Record<MembershipRow['role'], number>;
    inactive: number;
  }>();
  for (const membership of memberships) {
    const counts = membershipsByVendor.get(membership.vendor_id) ?? {
      roles: { owner: 0, manager: 0, staff: 0 },
      inactive: 0,
    };
    if (membership.status === 'active') counts.roles[membership.role] += 1;
    else counts.inactive += 1;
    membershipsByVendor.set(membership.vendor_id, counts);
  }

  return vendors.map((vendor) => {
    const membershipCounts = membershipsByVendor.get(vendor.id);
    return {
      id: vendor.id,
      name: vendor.name,
      location: vendor.location,
      status: vendor.status,
      createdAt: vendor.created_at,
      productCounts: productsByVendor.get(vendor.id) ?? emptyProductCounts(),
      membershipCounts: membershipCounts?.roles ?? { owner: 0, manager: 0, staff: 0 },
      inactiveMembershipCount: membershipCounts?.inactive ?? 0,
    };
  });
}

function emptyProductCounts(): Record<ProductRow['status'], number> {
  return {
    draft: 0,
    pending_review: 0,
    published: 0,
    rejected: 0,
    archived: 0,
  };
}

async function getSignedSubmissionImageUrls(paths: readonly string[]): Promise<Map<string, string>> {
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  const urls = new Map<string, string>();
  for (let offset = 0; offset < uniquePaths.length; offset += PRODUCT_IMAGE_SIGNING_BATCH_SIZE) {
    const { data, error } = await supabase.storage
      .from(PRODUCT_IMAGE_BUCKET)
      .createSignedUrls(
        uniquePaths.slice(offset, offset + PRODUCT_IMAGE_SIGNING_BATCH_SIZE),
        PRODUCT_IMAGE_SIGNED_URL_TTL_SECONDS,
      );
    if (error) throw new Error(`Unable to sign product review images: ${error.message}`);
    if (!data) throw new Error('Unable to sign product review images.');
    for (const result of data) {
      if (result.error) {
        throw new Error(`Unable to sign a product review image: ${result.error}`);
      }
      if (result.path && result.signedUrl) urls.set(result.path, result.signedUrl);
    }
  }
  return urls;
}

export async function refreshAdminProductImageUrl(path: string): Promise<string> {
  await requireTrustedVendorAdmin();
  const { data, error } = await supabase.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .createSignedUrl(path, PRODUCT_IMAGE_SIGNED_URL_TTL_SECONDS);
  if (error) throw new Error(`Unable to refresh product review image: ${error.message}`);
  if (!data?.signedUrl) throw new Error('Unable to refresh product review image.');
  return data.signedUrl;
}

const ADMIN_SUBMISSION_COLUMNS =
  'id, vendor_id, product_id, submission_type, proposed_name, proposed_description, proposed_image_storage_path, proposed_tags, proposed_category_ids, proposed_purpose_ids, status, submitted_at';

export async function getPendingProductReviews(): Promise<AdminPendingProductReview[]> {
  await requireTrustedVendorAdmin();
  const { data: submissions, error } = await supabase
    .from('vendor_product_submissions')
    .select(ADMIN_SUBMISSION_COLUMNS)
    .eq('status', 'pending')
    .order('submitted_at')
    .order('id');
  if (error) throwServiceError('Unable to load pending product reviews', error);
  if (submissions.length === 0) return [];

  const vendorIds = [...new Set(submissions.map((submission) => submission.vendor_id))];
  const { data: vendors, error: vendorsError } = await supabase
    .from('vendors')
    .select('id, name')
    .in('id', vendorIds);
  if (vendorsError) throwServiceError('Unable to load product vendor names', vendorsError);
  const urls = await getSignedSubmissionImageUrls(
    submissions.map((submission) => submission.proposed_image_storage_path),
  );
  const vendorNames = new Map(vendors.map((vendor) => [vendor.id, vendor.name]));

  return submissions.map((submission) => ({
    submission,
    vendorName: vendorNames.get(submission.vendor_id) ?? null,
    imageUrl: urls.get(submission.proposed_image_storage_path) ?? '',
  }));
}

export async function getAdminProductModerationDetail(
  productId: string,
): Promise<AdminProductModerationDetail> {
  await requireTrustedVendorAdmin();
  const [{ data: product, error: productError }, { data: submissions, error: submissionsError }] =
    await Promise.all([
      supabase
        .from('products')
        .select(
          'id, vendor_id, name, description, price, original_price, image_storage_path, status, reviewer_user_id, reviewed_at, rejection_reason',
        )
        .eq('id', productId)
        .maybeSingle(),
      supabase
        .from('vendor_product_submissions')
        .select(
          `${ADMIN_SUBMISSION_COLUMNS}, reviewer_user_id, reviewed_at, rejection_reason`,
        )
        .eq('product_id', productId)
        .order('submitted_at', { ascending: false })
        .order('id', { ascending: false }),
    ]);
  if (productError) throwServiceError('Unable to load product moderation details', productError);
  if (submissionsError) throwServiceError('Unable to load product review history', submissionsError);
  if (!product) throw new Error('This product is unavailable.');

  const { data: vendor, error: vendorError } = await supabase
    .from('vendors')
    .select('id, name')
    .eq('id', product.vendor_id)
    .maybeSingle();
  if (vendorError) throwServiceError('Unable to load product vendor details', vendorError);

  const urls = await getSignedSubmissionImageUrls([
    ...submissions
      .filter((submission) => submission.status === 'pending')
      .map((submission) => submission.proposed_image_storage_path),
  ]);

  return {
    product,
    vendorName: vendor?.name ?? null,
    submissions: submissions.map((submission) => ({
      ...submission,
      imageUrl: submission.status === 'pending'
        ? urls.get(submission.proposed_image_storage_path) ?? ''
        : '',
    })),
    productImageUrl: product.image_storage_path
      && submissions.some((submission) =>
        submission.status === 'pending'
        && submission.proposed_image_storage_path === product.image_storage_path)
      ? urls.get(product.image_storage_path) ?? ''
      : '',
  };
}

export async function reviewProductSubmission(
  submissionId: string,
  decision: 'approved' | 'rejected',
  rejectionReason?: string,
): Promise<string> {
  await requireTrustedVendorAdmin();
  const normalizedReason = rejectionReason?.trim() || null;
  if (decision === 'rejected'
    && (!normalizedReason || normalizedReason.length > 2000)) {
    throw new Error('Enter a rejection reason between 1 and 2,000 characters.');
  }
  const { data, error } = await supabase.rpc('vendor_review_product_submission', {
    p_submission_id: submissionId,
    p_decision: decision,
    p_rejection_reason: normalizedReason,
  });
  if (error) throw new Error(`Unable to ${decision} product submission: ${error.message}`);
  return data;
}
