import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Image as ImageIcon, LoaderCircle, PackageCheck, Save, Send, Store, Trash2 } from 'lucide-react';
import {
  VendorMembershipPicker,
  VendorPageLayout,
  VendorProductImage,
} from '@/components/VendorWorkspace';
import { ProductStatusBadge } from '@/pages/VendorProducts';
import { useVendorMemberships } from '@/hooks/useVendorMemberships';
import {
  archiveVendorProduct,
  createVendorProductDraft,
  getProductTaxonomies,
  getVendorProduct,
  removeUnreferencedProductImage,
  saveVendorProductDraft,
  submitVendorProduct,
  submitVendorProductChanges,
  updateVendorProductPrice,
  updateVendorProductStock,
  uploadVendorProductImage,
} from '@/services/vendorProductService';
import type {
  ProductDraftInput,
  ProductTaxonomyOption,
  PurposeTaxonomyOption,
  VendorProduct,
} from '@/services/vendorProductService';
import { useAuth } from '@/store/AuthContext';

interface ProductFormValues {
  name: string;
  description: string;
  price: string;
  originalPrice: string;
  tags: string;
  stockQuantity: string;
  inStock: boolean;
  categoryIds: string[];
  purposeIds: string[];
}

interface TaxonomyState {
  categories: ProductTaxonomyOption[];
  purposes: PurposeTaxonomyOption[];
  error: string | null;
  loading: boolean;
}

type ProductState =
  | { status: 'loading'; product: null; error: null }
  | { status: 'ready'; product: VendorProduct | null; error: null }
  | { status: 'error'; product: null; error: string };

const EMPTY_FORM: ProductFormValues = {
  name: '',
  description: '',
  price: '',
  originalPrice: '',
  tags: '',
  stockQuantity: '',
  inStock: true,
  categoryIds: [],
  purposeIds: [],
};

function formValuesFromProduct(product: VendorProduct): ProductFormValues {
  const latestSubmission = product.submissions[0];
  const rejectedChange = product.status === 'published'
    && latestSubmission?.submission_type === 'change'
    && latestSubmission.status === 'rejected'
    ? latestSubmission
    : undefined;

  return {
    name: rejectedChange?.proposed_name ?? product.name,
    description: rejectedChange?.proposed_description ?? product.description,
    price: String(product.price),
    originalPrice: String(product.original_price),
    tags: (rejectedChange?.proposed_tags ?? product.tags).join(', '),
    stockQuantity: product.stock_quantity === null ? '' : String(product.stock_quantity),
    inStock: product.in_stock,
    categoryIds: rejectedChange?.proposed_category_ids ?? product.categoryIds,
    purposeIds: rejectedChange?.proposed_purpose_ids ?? product.purposeIds,
  };
}

function parseProductForm(values: ProductFormValues): ProductDraftInput {
  const name = values.name.trim();
  const price = Number(values.price);
  const originalPrice = Number(values.originalPrice);
  const stockQuantity = values.stockQuantity.trim() === '' ? null : Number(values.stockQuantity);

  if (!name) throw new Error('Enter a product name.');
  if (!Number.isFinite(price) || !Number.isFinite(originalPrice) || price < 0 || originalPrice < price) {
    throw new Error('Enter valid prices; the original price must be at least the current price.');
  }
  if (
    stockQuantity !== null
    && (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0)
  ) {
    throw new Error('Stock quantity must be a non-negative whole number, or left blank if untracked.');
  }
  if (stockQuantity === 0 && values.inStock) {
    throw new Error('A product with zero tracked stock cannot be marked available.');
  }
  if (values.categoryIds.length === 0) throw new Error('Select at least one active category.');

  return {
    name,
    description: values.description.trim(),
    price,
    originalPrice,
    tags: [...new Set(values.tags.split(',').map((tag) => tag.trim()).filter(Boolean))],
    stockQuantity,
    inStock: values.inStock,
    categoryIds: values.categoryIds,
    purposeIds: values.purposeIds,
  };
}

function getErrorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'The product could not be saved.';
}

function isReviewSubmit(event: FormEvent<HTMLFormElement>): boolean {
  const nativeEvent = event.nativeEvent;
  return nativeEvent instanceof SubmitEvent
    && nativeEvent.submitter instanceof HTMLButtonElement
    && nativeEvent.submitter.name === 'intent'
    && nativeEvent.submitter.value === 'submit';
}

export function VendorProductEditorPage() {
  const { productId } = useParams();
  const isNewProduct = !productId;
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const membershipsState = useVendorMemberships(user?.id ?? '');
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedVendorId = searchParams.get('vendor') ?? '';
  const selectedMembership = membershipsState.memberships.find(
    (membership) => membership.vendorId === requestedVendorId,
  ) ?? membershipsState.memberships[0];
  const [productState, setProductState] = useState<ProductState>({
    status: 'loading',
    product: null,
    error: null,
  });
  const [taxonomy, setTaxonomy] = useState<TaxonomyState>({
    categories: [],
    purposes: [],
    error: null,
    loading: true,
  });
  const [values, setValues] = useState<ProductFormValues>(EMPTY_FORM);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [stockQuantity, setStockQuantity] = useState('');
  const [stockAvailable, setStockAvailable] = useState(true);
  const [priceValue, setPriceValue] = useState('');
  const [originalPriceValue, setOriginalPriceValue] = useState('');
  const [isSavingContent, setIsSavingContent] = useState(false);
  const [isSavingStock, setIsSavingStock] = useState(false);
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    typeof location.state === 'object' && location.state !== null && 'notice' in location.state
      && typeof location.state.notice === 'string'
      ? location.state.notice
      : null,
  );
  const [retryVersion, setRetryVersion] = useState(0);
  const contentBusyRef = useRef(false);
  const stockBusyRef = useRef(false);
  const priceBusyRef = useRef(false);
  const archiveBusyRef = useRef(false);

  useEffect(() => {
    if (membershipsState.status === 'ready' && isNewProduct && selectedMembership
      && requestedVendorId !== selectedMembership.vendorId) {
      setSearchParams({ vendor: selectedMembership.vendorId }, { replace: true });
    }
  }, [isNewProduct, membershipsState.status, requestedVendorId, selectedMembership, setSearchParams]);

  useEffect(() => {
    let active = true;
    setTaxonomy((current) => ({ ...current, loading: true, error: null }));
    void getProductTaxonomies().then((data) => {
      if (active) setTaxonomy({ ...data, loading: false, error: null });
    }).catch((cause: unknown) => {
      if (active) {
        setTaxonomy((current) => ({
          ...current,
          loading: false,
          error: getErrorMessage(cause),
        }));
      }
    });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (!productId) {
      setProductState({ status: 'ready', product: null, error: null });
      setValues(EMPTY_FORM);
      return;
    }

    let active = true;
    setProductState({ status: 'loading', product: null, error: null });
    void getVendorProduct(productId).then((product) => {
      if (!active) return;
      setProductState({ status: 'ready', product, error: null });
      setValues(formValuesFromProduct(product));
      setStockQuantity(product.stock_quantity === null ? '' : String(product.stock_quantity));
      setStockAvailable(product.in_stock);
      setPriceValue(String(product.price));
      setOriginalPriceValue(String(product.original_price));
    }).catch((cause: unknown) => {
      if (active) setProductState({ status: 'error', product: null, error: getErrorMessage(cause) });
    });
    return () => { active = false; };
  }, [productId, retryVersion, user?.id]);

  const product = productState.status === 'ready' ? productState.product : null;
  const vendorId = product?.vendor_id ?? (isNewProduct ? selectedMembership?.vendorId : undefined);
  const membership = vendorId
    ? membershipsState.memberships.find((item) => item.vendorId === vendorId)
    : undefined;
  const canManage = membership?.role === 'owner' || membership?.role === 'manager';
  const canUpdateStock = Boolean(membership);
  const isDraftEditable = product?.status === 'draft' || product?.status === 'rejected';
  const hasPendingSubmission = product?.submissions.some((submission) => submission.status === 'pending') ?? false;
  const canSubmitChanges = product?.status === 'published' && !hasPendingSubmission;

  const activeCategoryIds = useMemo(
    () => new Set(taxonomy.categories.map((category) => category.id)),
    [taxonomy.categories],
  );
  const activePurposeIds = useMemo(
    () => new Set(taxonomy.purposes.map((purpose) => purpose.id)),
    [taxonomy.purposes],
  );

  const updateForm = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const selectVendor = (nextVendorId: string) => {
    setSearchParams({ vendor: nextVendorId });
  };

  const getValidatedInput = (): ProductDraftInput => {
    const validated = parseProductForm(values);
    const unavailableCategory = validated.categoryIds.some((id) => !activeCategoryIds.has(id));
    const unavailablePurpose = validated.purposeIds.some((id) => !activePurposeIds.has(id));
    if (unavailableCategory || unavailablePurpose) {
      throw new Error('Refresh the active category and purpose list, then review your selections.');
    }
    return validated;
  };

  const associateNewUpload = async (
    file: File,
    activeVendorId: string,
    activeProductId: string,
    associate: (path: string) => Promise<void>,
  ): Promise<void> => {
    const path = await uploadVendorProductImage(activeVendorId, activeProductId, file);
    try {
      await associate(path);
    } catch (cause: unknown) {
      try {
        await removeUnreferencedProductImage(path);
      } catch (cleanupCause: unknown) {
        throw new Error(
          `${getErrorMessage(cause)} The upload may remain as an unreferenced object because cleanup could not be confirmed: ${getErrorMessage(cleanupCause)}`,
        );
      }
      throw cause;
    }
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedMembership || !canManage || contentBusyRef.current) return;
    const submitForReview = isReviewSubmit(event);
    setError(null);
    setNotice(null);
    let createdProductId: string | null = null;
    contentBusyRef.current = true;
    setIsSavingContent(true);

    try {
      const input = getValidatedInput();
      if (submitForReview && !imageFile) {
        throw new Error('Choose a product image before submitting for review.');
      }
      const newProductId = await createVendorProductDraft(selectedMembership.vendorId, input);
      createdProductId = newProductId;

      if (imageFile) {
        await associateNewUpload(
          imageFile,
          selectedMembership.vendorId,
          newProductId,
          (path) => saveVendorProductDraft(
            selectedMembership.vendorId,
            newProductId,
            input,
            path,
          ),
        );
      }

      if (submitForReview) {
        await submitVendorProduct(selectedMembership.vendorId, newProductId);
      }

      navigate(
        `/vendor/products/${newProductId}?vendor=${encodeURIComponent(selectedMembership.vendorId)}`,
        { replace: true, state: { notice: submitForReview ? 'Product submitted for review.' : 'Draft created successfully.' } },
      );
    } catch (cause: unknown) {
      if (createdProductId) {
        navigate(
          `/vendor/products/${createdProductId}?vendor=${encodeURIComponent(selectedMembership.vendorId)}`,
          { replace: true, state: { notice: `Draft created. ${getErrorMessage(cause)}` } },
        );
      } else {
        setError(getErrorMessage(cause));
      }
    } finally {
      contentBusyRef.current = false;
      setIsSavingContent(false);
    }
  };

  const handleSaveExisting = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!product || !vendorId || !canManage || contentBusyRef.current) return;
    const submitForReview = isReviewSubmit(event);
    setError(null);
    setNotice(null);
    contentBusyRef.current = true;
    setIsSavingContent(true);

    try {
      const input = getValidatedInput();
      if (product.status === 'published') {
        if (!canSubmitChanges) throw new Error('A product submission is already awaiting review.');
        const path = imageFile
          ? await uploadVendorProductImage(vendorId, product.id, imageFile)
          : product.image_storage_path;
        if (!path) throw new Error('Upload a product image before submitting content changes.');
        try {
          await submitVendorProductChanges(vendorId, product.id, input, path);
        } catch (cause: unknown) {
          if (imageFile) {
            try {
              await removeUnreferencedProductImage(path);
            } catch (cleanupCause: unknown) {
              throw new Error(
                `${getErrorMessage(cause)} The upload may remain as an unreferenced object because cleanup could not be confirmed: ${getErrorMessage(cleanupCause)}`,
              );
            }
          }
          throw cause;
        }
        setNotice('Changes submitted for review. Your published listing remains live until approval.');
      } else {
        if (!isDraftEditable) throw new Error('This product cannot be edited in its current state.');
        const imagePath = imageFile
          ? undefined
          : product.image_storage_path;
        if (imageFile) {
          await associateNewUpload(
            imageFile,
            vendorId,
            product.id,
            (path) => saveVendorProductDraft(vendorId, product.id, input, path),
          );
        } else {
          await saveVendorProductDraft(vendorId, product.id, input, imagePath ?? null);
        }

        if (submitForReview) {
          await submitVendorProduct(vendorId, product.id);
        }
        setNotice(submitForReview ? 'Product submitted for review.' : 'Draft saved successfully.');
      }

      setImageFile(null);
      await reloadProduct();
    } catch (cause: unknown) {
      setError(getErrorMessage(cause));
    } finally {
      contentBusyRef.current = false;
      setIsSavingContent(false);
    }
  };

  const reloadProduct = async () => {
    if (!productId) return;
    const refreshed = await getVendorProduct(productId);
    setProductState({ status: 'ready', product: refreshed, error: null });
    setValues(formValuesFromProduct(refreshed));
    setStockQuantity(refreshed.stock_quantity === null ? '' : String(refreshed.stock_quantity));
    setStockAvailable(refreshed.in_stock);
    setPriceValue(String(refreshed.price));
    setOriginalPriceValue(String(refreshed.original_price));
  };

  const handleStockUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!product || !vendorId || !canUpdateStock || stockBusyRef.current) return;
    setError(null);
    setNotice(null);
    stockBusyRef.current = true;
    setIsSavingStock(true);
    try {
      const quantity = stockQuantity.trim() === '' ? null : Number(stockQuantity);
      if (quantity !== null && (!Number.isSafeInteger(quantity) || quantity < 0)) {
        throw new Error('Enter a non-negative whole number or leave quantity blank to mark it untracked.');
      }
      if (quantity === 0 && stockAvailable) {
        throw new Error('A product with zero tracked stock cannot be marked available.');
      }
      await updateVendorProductStock(vendorId, product.id, quantity, stockAvailable);
      setNotice('Stock and availability updated.');
      await reloadProduct();
    } catch (cause: unknown) {
      setError(getErrorMessage(cause));
    } finally {
      stockBusyRef.current = false;
      setIsSavingStock(false);
    }
  };

  const handlePriceUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!product || !vendorId || !canManage || priceBusyRef.current) return;
    setError(null);
    setNotice(null);
    priceBusyRef.current = true;
    setIsSavingPrice(true);
    try {
      const price = Number(priceValue);
      const originalPrice = Number(originalPriceValue);
      if (!Number.isFinite(price) || !Number.isFinite(originalPrice) || price < 0 || originalPrice < price) {
        throw new Error('Enter valid prices; original price must be at least the current price.');
      }
      await updateVendorProductPrice(vendorId, product.id, price, originalPrice);
      setNotice('Price updated and recorded in price history.');
      await reloadProduct();
    } catch (cause: unknown) {
      setError(getErrorMessage(cause));
    } finally {
      priceBusyRef.current = false;
      setIsSavingPrice(false);
    }
  };

  const handleArchive = async () => {
    if (!product || !vendorId || !canManage || archiveBusyRef.current) return;
    if (!window.confirm(`Archive "${product.name}"? It will no longer be publicly listed.`)) return;
    setError(null);
    setNotice(null);
    archiveBusyRef.current = true;
    setIsArchiving(true);
    try {
      await archiveVendorProduct(vendorId, product.id);
      navigate(`/vendor/products?vendor=${encodeURIComponent(vendorId)}`, {
        replace: true,
        state: { notice: 'Product archived.' },
      });
    } catch (cause: unknown) {
      setError(getErrorMessage(cause));
    } finally {
      archiveBusyRef.current = false;
      setIsArchiving(false);
    }
  };

  const title = isNewProduct ? 'Add product' : product?.name ?? 'Product details';
  const subtitle = isNewProduct
    ? 'Create a draft listing. New products stay private until an administrator approves them.'
    : 'Manage product content, review submissions, price and inventory.';

  return (
    <VendorPageLayout title={title} subtitle={subtitle}>
      {membershipsState.status === 'loading' && (
        <p role="status" aria-live="polite" className="rounded-2xl bg-ink-50 p-5 text-sm text-ink-600">
          Loading vendor access…
        </p>
      )}
      {membershipsState.status === 'error' && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          {membershipsState.error}
          <button type="button" onClick={membershipsState.retry} className="ml-3 font-bold underline">Retry</button>
        </div>
      )}
      {membershipsState.status === 'ready' && membershipsState.memberships.length === 0 && (
        <NoVendorMembership />
      )}
      {membershipsState.status === 'ready' && membershipsState.memberships.length > 0 && (
        <>
          {isNewProduct && selectedMembership && (
            <div className="mb-5">
              <VendorMembershipPicker
                memberships={membershipsState.memberships}
                selectedVendorId={selectedMembership.vendorId}
                onChange={selectVendor}
              />
            </div>
          )}
          {productState.status === 'loading' && !isNewProduct && (
            <p role="status" aria-live="polite" className="rounded-2xl bg-ink-50 p-5 text-sm text-ink-600">
              Loading product…
            </p>
          )}
          {productState.status === 'error' && !isNewProduct && (
            <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
              <p>{productState.error}</p>
              <button type="button" onClick={() => setRetryVersion((version) => version + 1)} className="mt-3 font-bold underline">
                Retry
              </button>
            </div>
          )}
          {isNewProduct && selectedMembership && canManage && (
            <form onSubmit={(event) => void handleCreate(event)} className="space-y-5">
              <FormFeedback error={error} notice={notice} />
              {taxonomy.error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{taxonomy.error}</p>}
              <ProductContentFields
                values={values}
                onChange={updateForm}
                taxonomy={taxonomy}
                imageFile={imageFile}
                setImageFile={setImageFile}
                currentImage=""
                currentImagePath={null}
                isBusy={isSavingContent}
              />
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={isSavingContent || taxonomy.loading}
                  className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-5 py-3 text-sm font-bold text-ink-700 hover:bg-ink-50 disabled:opacity-60"
                >
                  {isSavingContent ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save draft
                </button>
                <button
                  type="submit"
                  name="intent"
                  value="submit"
                  disabled={isSavingContent || taxonomy.loading}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" /> Save & submit for review
                </button>
              </div>
            </form>
          )}
          {isNewProduct && selectedMembership && !canManage && (
            <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
              Staff members can update stock for existing products, but cannot create products.
            </p>
          )}
          {!isNewProduct && productState.status === 'ready' && product && membership && (
            <div className="space-y-5">
              <FormFeedback error={error} notice={notice} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link to={`/vendor/products?vendor=${encodeURIComponent(product.vendor_id)}`} className="inline-flex items-center gap-2 text-sm font-semibold text-ink-600 hover:text-brand-700">
                  <ArrowLeft className="h-4 w-4" /> Back to products
                </Link>
                <div className="flex items-center gap-2">
                  <ProductStatusBadge status={product.status} />
                  <span className="rounded-full bg-ink-50 px-3 py-1 text-xs font-bold capitalize text-ink-600">
                    {membership.role}
                  </span>
                </div>
              </div>

              <ReviewStatus product={product} />

              {canManage && (isDraftEditable || product.status === 'published') && (
                <form
                  onSubmit={(event) => void handleSaveExisting(event)}
                  className="space-y-5"
                >
                  {taxonomy.error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{taxonomy.error}</p>}
                  <ProductContentFields
                    values={values}
                    onChange={updateForm}
                    taxonomy={taxonomy}
                    imageFile={imageFile}
                    setImageFile={setImageFile}
                    currentImage={product.imageSrc}
                    currentImagePath={product.image_storage_path}
                    isBusy={isSavingContent || (product.status === 'published' && hasPendingSubmission)}
                    published={product.status === 'published'}
                  />
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={isSavingContent || taxonomy.loading || (product.status === 'published' && !canSubmitChanges)}
                      className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-5 py-3 text-sm font-bold text-ink-700 hover:bg-ink-50 disabled:opacity-60"
                    >
                      {isSavingContent ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {product.status === 'published' ? 'Submit changes for review' : 'Save draft'}
                    </button>
                    {isDraftEditable && (
                      <button
                        type="submit"
                        name="intent"
                        value="submit"
                        disabled={isSavingContent || taxonomy.loading}
                        className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                      >
                        <Send className="h-4 w-4" /> Save & submit for review
                      </button>
                    )}
                  </div>
                  {product.status === 'published' && hasPendingSubmission && (
                    <p className="text-sm text-amber-800">A product change is already awaiting review.</p>
                  )}
                </form>
              )}

              {canManage && product.status === 'published' && (
                <form onSubmit={(event) => void handlePriceUpdate(event)} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                  <h2 className="font-display text-lg font-bold text-ink-900">Published price</h2>
                  <p className="mt-1 text-sm text-ink-500">Price changes take effect immediately and are recorded in vendor price history.</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <MoneyField label="Current price (₹)" value={priceValue} onChange={setPriceValue} />
                    <MoneyField label="Original price (₹)" value={originalPriceValue} onChange={setOriginalPriceValue} />
                  </div>
                  <button type="submit" disabled={isSavingPrice} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-brand-200 px-4 py-2.5 text-sm font-bold text-brand-800 hover:bg-brand-50 disabled:opacity-60">
                    {isSavingPrice ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Update price
                  </button>
                </form>
              )}

              {canUpdateStock && product.status !== 'archived' && (
                <form onSubmit={(event) => void handleStockUpdate(event)} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                  <h2 className="font-display text-lg font-bold text-ink-900">Inventory</h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Leave quantity blank to mark it untracked; availability remains a separate setting.
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Stock quantity</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={stockQuantity}
                        onChange={(event) => {
                          const nextQuantity = event.target.value;
                          setStockQuantity(nextQuantity);
                          if (nextQuantity.trim() === '0') setStockAvailable(false);
                        }}
                        placeholder="Untracked"
                        className="w-full rounded-xl border border-ink-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand-400"
                      />
                    </label>
                    <label className="flex items-center gap-2 rounded-xl border border-ink-200 px-4 py-3 text-sm font-semibold text-ink-700">
                      <input
                        type="checkbox"
                        checked={stockAvailable}
                        disabled={stockQuantity.trim() === '0'}
                        onChange={(event) => setStockAvailable(event.target.checked)}
                        className="h-4 w-4 accent-brand-600"
                      />
                      Available for sale
                    </label>
                  </div>
                  <button type="submit" disabled={isSavingStock} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-brand-200 px-4 py-2.5 text-sm font-bold text-brand-800 hover:bg-brand-50 disabled:opacity-60">
                    {isSavingStock ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />}
                    Update stock
                  </button>
                  {membership.role === 'staff' && (
                    <p className="mt-3 text-xs text-ink-500">Staff access is limited to inventory and availability updates.</p>
                  )}
                </form>
              )}

              {canManage && product.status !== 'archived' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleArchive()}
                    disabled={isArchiving}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-800 hover:bg-rose-50 disabled:opacity-60"
                  >
                    {isArchiving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    Archive product
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </VendorPageLayout>
  );

}

function NoVendorMembership() {
  return (
    <div className="rounded-3xl border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
      <Store className="mx-auto h-8 w-8 text-ink-300" />
      <h2 className="mt-4 font-display text-xl font-bold text-ink-900">No active vendor memberships</h2>
      <p className="mt-2 text-sm text-ink-500">An approved vendor membership is required to manage products.</p>
      <Link to="/vendor" className="mt-5 inline-flex rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
        View vendor applications
      </Link>
    </div>
  );
}

function FormFeedback({ error, notice }: { error: string | null; notice: string | null }) {
  return (
    <>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" aria-live="polite" className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">{notice}</p>}
    </>
  );
}

function ProductContentFields({
  values,
  onChange,
  taxonomy,
  imageFile,
  setImageFile,
  currentImage,
  currentImagePath,
  isBusy,
  published = false,
}: {
  values: ProductFormValues;
  onChange: <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => void;
  taxonomy: TaxonomyState;
  imageFile: File | null;
  setImageFile: (file: File | null) => void;
  currentImage: string;
  currentImagePath: string | null;
  isBusy: boolean;
  published?: boolean;
}) {
  const inactiveCategoryIds = values.categoryIds.filter(
    (id) => !taxonomy.categories.some((category) => category.id === id),
  );
  const inactivePurposeIds = values.purposeIds.filter(
    (id) => !taxonomy.purposes.some((purpose) => purpose.id === id),
  );

  return (
    <section className="rounded-3xl border border-ink-100 bg-white p-5 shadow-card sm:p-7">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-ink-900">
            {published ? 'Proposed content changes' : 'Product details'}
          </h2>
          {published && <p className="mt-1 text-xs text-amber-800">These edits stay private until review approval.</p>}
        </div>
        {(currentImage || currentImagePath) && !imageFile && (
          <VendorProductImage
            path={currentImagePath}
            initialUrl={currentImage}
            alt=""
            containerClassName="h-14 w-14 overflow-hidden rounded-xl"
            imageClassName="h-14 w-14 rounded-xl object-cover"
          />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Product name"
          value={values.name}
          onChange={(value) => onChange('name', value)}
          required
          disabled={isBusy}
        />
        <TextField
          label="Tags (comma separated)"
          value={values.tags}
          onChange={(value) => onChange('tags', value)}
          placeholder="organic, handmade"
          disabled={isBusy}
        />
        {!published && (
          <>
            <MoneyField label="Price (₹)" value={values.price} onChange={(value) => onChange('price', value)} />
            <MoneyField label="Original price (₹)" value={values.originalPrice} onChange={(value) => onChange('originalPrice', value)} />
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Stock quantity (optional)</span>
              <input
                type="number"
                min="0"
                step="1"
                value={values.stockQuantity}
                onChange={(event) => {
                  const quantity = event.target.value;
                  onChange('stockQuantity', quantity);
                  if (quantity.trim() === '0') onChange('inStock', false);
                }}
                placeholder="Untracked"
                disabled={isBusy}
                className="w-full rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm outline-none focus:border-brand-400 focus:bg-white"
              />
            </label>
            <label className="flex items-center gap-2 self-end rounded-xl border border-ink-200 px-4 py-3 text-sm font-semibold text-ink-700">
              <input
                type="checkbox"
                checked={values.inStock}
                disabled={isBusy || values.stockQuantity.trim() === '0'}
                onChange={(event) => onChange('inStock', event.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
              Available for sale
            </label>
          </>
        )}
      </div>

      <label className="mt-4 block">
        <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Description</span>
        <textarea
          rows={5}
          value={values.description}
          onChange={(event) => onChange('description', event.target.value)}
          disabled={isBusy}
          className="w-full rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm outline-none focus:border-brand-400 focus:bg-white"
        />
      </label>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-500">Categories (choose at least one)</legend>
          {taxonomy.loading ? <p className="text-sm text-ink-500">Loading active categories…</p> : (
            <div className="grid max-h-52 gap-2 overflow-auto rounded-xl border border-ink-100 p-3 sm:grid-cols-2">
              {taxonomy.categories.map((category) => (
                <label key={category.id} className="flex items-start gap-2 text-sm text-ink-700">
                  <input
                    type="checkbox"
                    checked={values.categoryIds.includes(category.id)}
                    disabled={isBusy}
                    onChange={(event) => onChange(
                      'categoryIds',
                      event.target.checked
                        ? [...values.categoryIds, category.id]
                        : values.categoryIds.filter((id) => id !== category.id),
                    )}
                    className="mt-0.5 h-4 w-4 accent-brand-600"
                  />
                  {category.name}
                </label>
              ))}
              {inactiveCategoryIds.map((id) => (
                <label key={id} className="flex items-start gap-2 text-sm text-amber-800">
                  <input
                    type="checkbox"
                    checked
                    disabled={isBusy}
                    onChange={() => onChange('categoryIds', values.categoryIds.filter((selectedId) => selectedId !== id))}
                    className="mt-0.5 h-4 w-4 accent-brand-600"
                  />
                  Remove inactive category
                </label>
              ))}
              {taxonomy.categories.length === 0 && <p className="text-sm text-ink-500">No active categories are available.</p>}
            </div>
          )}
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-500">Shopping purposes (optional)</legend>
          {taxonomy.loading ? <p className="text-sm text-ink-500">Loading active purposes…</p> : (
            <div className="grid max-h-52 gap-2 overflow-auto rounded-xl border border-ink-100 p-3 sm:grid-cols-2">
              {taxonomy.purposes.map((purpose) => (
                <label key={purpose.id} className="flex items-start gap-2 text-sm text-ink-700">
                  <input
                    type="checkbox"
                    checked={values.purposeIds.includes(purpose.id)}
                    disabled={isBusy}
                    onChange={(event) => onChange(
                      'purposeIds',
                      event.target.checked
                        ? [...values.purposeIds, purpose.id]
                        : values.purposeIds.filter((id) => id !== purpose.id),
                    )}
                    className="mt-0.5 h-4 w-4 accent-brand-600"
                  />
                  {purpose.name}
                </label>
              ))}
              {inactivePurposeIds.map((id) => (
                <label key={id} className="flex items-start gap-2 text-sm text-amber-800">
                  <input
                    type="checkbox"
                    checked
                    disabled={isBusy}
                    onChange={() => onChange('purposeIds', values.purposeIds.filter((selectedId) => selectedId !== id))}
                    className="mt-0.5 h-4 w-4 accent-brand-600"
                  />
                  Remove inactive purpose
                </label>
              ))}
              {taxonomy.purposes.length === 0 && <p className="text-sm text-ink-500">No active purposes are available.</p>}
            </div>
          )}
        </fieldset>
      </div>

      <div className="mt-5">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">Product image</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={isBusy}
            onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
            className="block w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm text-ink-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-brand-800"
          />
        </label>
        <p className="mt-1.5 text-xs text-ink-500">
          JPEG, PNG, WebP or AVIF, up to 5 MB. Uploads use a new private object path; existing objects are never overwritten.
        </p>
        {imageFile && (
          <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-brand-800">
            <ImageIcon className="h-4 w-4" /> Selected: {imageFile.name}
            <button type="button" onClick={() => setImageFile(null)} className="ml-2 underline">Remove selection</button>
          </p>
        )}
      </div>
    </section>
  );
}

function ReviewStatus({ product }: { product: VendorProduct }) {
  const latestSubmission = product.submissions[0];
  const pendingSubmission = product.submissions.find((submission) => submission.status === 'pending');
  const rejectedSubmission = latestSubmission?.status === 'rejected' ? latestSubmission : null;

  return (
    <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
      <h2 className="font-display text-lg font-bold text-ink-900">Review status</h2>
      {product.status === 'published' && (
        <p className="mt-2 text-sm text-emerald-800">The approved listing is live to customers.</p>
      )}
      {product.status === 'draft' && (
        <p className="mt-2 text-sm text-ink-600">This draft is private and is not visible in the customer catalogue.</p>
      )}
      {product.status === 'pending_review' && (
        <p className="mt-2 text-sm text-amber-800">Initial product submission is awaiting administrator review.</p>
      )}
      {product.status === 'rejected' && (
        <p className="mt-2 text-sm text-rose-800">
          Product submission rejected: {product.rejection_reason ?? 'No reason was provided.'}
        </p>
      )}
      {product.status === 'archived' && (
        <p className="mt-2 text-sm text-ink-600">This product is archived and is not available for sale.</p>
      )}

      {pendingSubmission && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
            {pendingSubmission.submission_type === 'change' ? 'Proposed edits · pending review' : 'Initial submission · pending review'}
          </p>
          <p className="mt-2 text-sm font-semibold text-ink-900">{pendingSubmission.proposed_name}</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-ink-600">{pendingSubmission.proposed_description}</p>
          {pendingSubmission.imageSrc && (
            <VendorProductImage
              path={pendingSubmission.proposed_image_storage_path}
              initialUrl={pendingSubmission.imageSrc}
              alt="Proposed product"
              containerClassName="mt-3 h-24 w-24 overflow-hidden rounded-xl"
              imageClassName="h-24 w-24 rounded-xl object-cover"
            />
          )}
          <p className="mt-2 text-xs text-amber-900">
            The published listing remains unchanged until these proposed content changes are approved.
          </p>
        </div>
      )}
      {rejectedSubmission && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-rose-800">
            {rejectedSubmission.submission_type === 'change' ? 'Latest proposed edits · rejected' : 'Latest submission · rejected'}
          </p>
          <p className="mt-2 text-sm text-rose-900">{rejectedSubmission.rejection_reason ?? 'No reason was provided.'}</p>
          {rejectedSubmission.submission_type === 'change' && (
            <p className="mt-1 text-sm font-semibold text-ink-900">{rejectedSubmission.proposed_name}</p>
          )}
        </div>
      )}
    </section>
  );
}

function MoneyField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">{label}</span>
      <input
        type="number"
        min="0"
        step="0.01"
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm outline-none focus:border-brand-400 focus:bg-white"
      />
    </label>
  );
}

function TextField({
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        className="w-full rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm outline-none focus:border-brand-400 focus:bg-white disabled:opacity-60"
      />
    </label>
  );
}