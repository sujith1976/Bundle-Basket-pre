import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Check, MapPin, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import {
  createCustomerAddress,
  deleteCustomerAddress,
  listCustomerAddresses,
  setDefaultCustomerAddress,
  updateCustomerAddress,
} from '@/services/customerAddressService';
import type { CustomerAddress, CustomerAddressInput } from '@/types';

interface CustomerAddressesProps {
  userId: string;
}

interface AddressFormValues {
  label: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  landmark: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

interface AddressState {
  userId: string;
  addresses: CustomerAddress[];
  isLoading: boolean;
  error: string | null;
}

const emptyAddressForm = (): AddressFormValues => ({
  label: 'Home',
  recipientName: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  landmark: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
  isDefault: false,
});

function formValuesForAddress(address: CustomerAddress): AddressFormValues {
  return {
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 ?? '',
    landmark: address.landmark ?? '',
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
    isDefault: address.isDefault,
  };
}

function toAddressInput(values: AddressFormValues): CustomerAddressInput {
  const input: CustomerAddressInput = {
    label: values.label.trim(),
    recipientName: values.recipientName.trim(),
    phone: values.phone.trim(),
    addressLine1: values.addressLine1.trim(),
    addressLine2: values.addressLine2.trim() || null,
    landmark: values.landmark.trim() || null,
    city: values.city.trim(),
    state: values.state.trim(),
    postalCode: values.postalCode.trim(),
    country: values.country.trim(),
    isDefault: values.isDefault,
  };

  if (!input.label || !input.recipientName || !input.addressLine1 || !input.city
    || !input.state || !input.postalCode || !input.country) {
    throw new Error('Complete all required address fields before saving.');
  }
  if (!/^[0-9+(). -]{7,25}$/.test(input.phone) || !/\d/.test(input.phone)) {
    throw new Error('Enter a valid phone number using 7 to 25 digits or phone characters.');
  }
  if (input.label.length > 40 || input.recipientName.length > 100
    || input.addressLine1.length > 200 || (input.addressLine2?.length ?? 0) > 200
    || (input.landmark?.length ?? 0) > 100 || input.city.length > 100
    || input.state.length > 100 || input.postalCode.length < 3
    || input.postalCode.length > 20 || input.country.length > 80) {
    throw new Error('One or more address fields exceed the allowed length.');
  }

  return input;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The address change failed. Please try again.';
}

export function CustomerAddresses({ userId }: CustomerAddressesProps) {
  const [addressState, setAddressState] = useState<AddressState>({
    userId: '',
    addresses: [],
    isLoading: true,
    error: null,
  });
  const [formValues, setFormValues] = useState<AddressFormValues>(emptyAddressForm);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [deletingAddressId, setDeletingAddressId] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const mutationLock = useRef(false);
  const isMounted = useRef(true);
  const activeUserId = useRef(userId);
  activeUserId.current = userId;

  const loadAddresses = useCallback(async (): Promise<boolean> => {
    const requestedUserId = userId;
    const sequence = ++requestSequence.current;
    setAddressState((current) => ({
      userId: requestedUserId,
      addresses: current.userId === requestedUserId ? current.addresses : [],
      isLoading: true,
      error: null,
    }));

    try {
      const addresses = await listCustomerAddresses(requestedUserId);
      if (!isMounted.current || activeUserId.current !== requestedUserId
        || requestSequence.current !== sequence) return false;
      setAddressState({ userId: requestedUserId, addresses, isLoading: false, error: null });
      return true;
    } catch (cause: unknown) {
      if (!isMounted.current || activeUserId.current !== requestedUserId
        || requestSequence.current !== sequence) return false;
      setAddressState((current) => ({
        userId: requestedUserId,
        addresses: current.userId === requestedUserId ? current.addresses : [],
        isLoading: false,
        error: errorMessage(cause),
      }));
      return false;
    }
  }, [userId]);

  useEffect(() => {
    isMounted.current = true;
    void loadAddresses();
    return () => {
      isMounted.current = false;
      requestSequence.current += 1;
    };
  }, [loadAddresses]);

  const hasCurrentUserData = addressState.userId === userId;
  const addresses = hasCurrentUserData ? addressState.addresses : [];
  const isLoading = !hasCurrentUserData || addressState.isLoading;
  const loadError = hasCurrentUserData ? addressState.error : null;
  const displayError = actionError ?? loadError;
  const isCreating = editingAddressId === 'new';
  const isFormOpen = editingAddressId !== null;

  const updateLocalAddress = (updated: CustomerAddress) => {
    setAddressState((current) => {
      const currentAddresses = current.userId === userId ? current.addresses : [];
      const retained = currentAddresses
        .filter((address) => address.id !== updated.id)
        .map((address) => updated.isDefault ? { ...address, isDefault: false } : address);
      return {
        userId,
        addresses: [updated, ...retained].sort((left, right) =>
          Number(right.isDefault) - Number(left.isDefault)
          || right.createdAt.localeCompare(left.createdAt)),
        isLoading: false,
        error: null,
      };
    });
  };

  const executeMutation = async <Result,>(
    action: () => Promise<Result>,
    onSuccess: (result: Result) => void,
    successMessage: string,
  ) => {
    if (mutationLock.current) return;
    mutationLock.current = true;
    setIsMutating(true);
    setActionError(null);
    setNotice(null);

    const isCurrent = () => isMounted.current && activeUserId.current === userId;
    try {
      const result = await action();
      if (!isCurrent()) return;
      onSuccess(result);
      const refreshed = await loadAddresses();
      if (!isCurrent()) return;
      if (refreshed) {
        setNotice(successMessage);
      } else {
        setActionError(`${successMessage} The address list could not be refreshed. Retry to confirm the latest data.`);
      }
    } catch (cause: unknown) {
      if (!isCurrent()) return;
      const refreshed = await loadAddresses();
      if (!isCurrent()) return;
      setActionError(
        `${errorMessage(cause)} ${refreshed
          ? 'Your address list was refreshed; review it before trying again.'
          : 'We could not confirm the latest address list. Retry loading it before trying again.'}`,
      );
    } finally {
      mutationLock.current = false;
      if (isCurrent()) setIsMutating(false);
    }
  };

  const handleAddressSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError(null);
    setNotice(null);

    let input: CustomerAddressInput;
    try {
      input = toAddressInput(formValues);
    } catch (cause: unknown) {
      setActionError(errorMessage(cause));
      return;
    }

    const addressId = editingAddressId;
    if (!addressId) return;
    const adding = addressId === 'new';

    void executeMutation(
      () => adding
        ? createCustomerAddress(userId, input)
        : updateCustomerAddress(userId, addressId, input),
      (savedAddress) => {
        updateLocalAddress(savedAddress);
        setEditingAddressId(null);
        setFormValues(emptyAddressForm());
      },
      adding ? 'Address added.' : 'Address updated.',
    );
  };

  const handleRetry = async () => {
    setActionError(null);
    setNotice(null);
    const refreshed = await loadAddresses();
    if (!refreshed && isMounted.current && activeUserId.current === userId) {
      setActionError('Unable to refresh your saved addresses. Please try again.');
    }
  };

  const beginAdd = () => {
    setFormValues(emptyAddressForm());
    setEditingAddressId('new');
    setDeletingAddressId(null);
    setActionError(null);
    setNotice(null);
  };

  const beginEdit = (address: CustomerAddress) => {
    setFormValues(formValuesForAddress(address));
    setEditingAddressId(address.id);
    setDeletingAddressId(null);
    setActionError(null);
    setNotice(null);
  };

  const cancelEdit = () => {
    setEditingAddressId(null);
    setFormValues(emptyAddressForm());
    setActionError(null);
  };

  const visibleErrors = displayError;

  return (
    <section id="addresses" className="mt-8 rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-9">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">Delivery details</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink-900">Saved addresses</h2>
          <p className="mt-1 text-sm text-ink-500">Manage addresses for future deliveries.</p>
        </div>
        {!isFormOpen && (
          <button
            type="button"
            onClick={beginAdd}
            disabled={isMutating}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Add address
          </button>
        )}
      </div>

      {visibleErrors && (
        <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{visibleErrors}</span>
          <button type="button" onClick={() => void handleRetry()} className="shrink-0 font-bold underline">
            Retry
          </button>
        </div>
      )}
      {notice && <p role="status" className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">{notice}</p>}

      {isFormOpen && (
        <form className="mt-6 rounded-2xl border border-ink-100 bg-ink-50/60 p-4 sm:p-6" onSubmit={handleAddressSubmit}>
          <div className="flex items-start justify-between gap-4">
            <h3 className="font-display text-lg font-bold text-ink-900">
              {isCreating ? 'Add a delivery address' : 'Edit address'}
            </h3>
            <button
              type="button"
              onClick={cancelEdit}
              disabled={isMutating}
              aria-label="Cancel address editing"
              className="rounded-lg p-1.5 text-ink-500 hover:bg-white disabled:cursor-wait disabled:opacity-60"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <fieldset disabled={isMutating} className="mt-5">
            <legend className="sr-only">Address details</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <AddressField label="Address label" value={formValues.label} maxLength={40} required onChange={(value) => setFormValues((current) => ({ ...current, label: value }))} placeholder="Home, Work, etc." />
              <AddressField label="Recipient name" value={formValues.recipientName} maxLength={100} required autoComplete="name" onChange={(value) => setFormValues((current) => ({ ...current, recipientName: value }))} />
              <AddressField label="Phone number" value={formValues.phone} maxLength={25} required type="tel" autoComplete="tel" onChange={(value) => setFormValues((current) => ({ ...current, phone: value }))} placeholder="+91 98765 43210" />
              <AddressField label="Address line 1" value={formValues.addressLine1} maxLength={200} required autoComplete="address-line1" onChange={(value) => setFormValues((current) => ({ ...current, addressLine1: value }))} className="sm:col-span-2" />
              <AddressField label="Address line 2" value={formValues.addressLine2} maxLength={200} autoComplete="address-line2" onChange={(value) => setFormValues((current) => ({ ...current, addressLine2: value }))} className="sm:col-span-2" />
              <AddressField label="Landmark" value={formValues.landmark} maxLength={100} onChange={(value) => setFormValues((current) => ({ ...current, landmark: value }))} className="sm:col-span-2" />
              <AddressField label="City" value={formValues.city} maxLength={100} required autoComplete="address-level2" onChange={(value) => setFormValues((current) => ({ ...current, city: value }))} />
              <AddressField label="State" value={formValues.state} maxLength={100} required autoComplete="address-level1" onChange={(value) => setFormValues((current) => ({ ...current, state: value }))} />
              <AddressField label="Postal code" value={formValues.postalCode} maxLength={20} minLength={3} required autoComplete="postal-code" onChange={(value) => setFormValues((current) => ({ ...current, postalCode: value }))} />
              <AddressField label="Country" value={formValues.country} maxLength={80} required autoComplete="country-name" onChange={(value) => setFormValues((current) => ({ ...current, country: value }))} />
            </div>

            <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={formValues.isDefault}
                onChange={(event) => setFormValues((current) => ({ ...current, isDefault: event.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Set as my default delivery address</span>
            </label>
          </fieldset>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={cancelEdit}
              disabled={isMutating}
              className="rounded-xl border border-ink-200 bg-white px-5 py-3 text-sm font-bold text-ink-700 hover:border-brand-300 disabled:cursor-wait disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isMutating}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
            >
              <Check className="h-4 w-4" />
              {isMutating ? 'Saving…' : isCreating ? 'Save address' : 'Save changes'}
            </button>
          </div>
        </form>
      )}

      {isLoading && (
        <p role="status" className="mt-6 rounded-xl bg-ink-50 p-4 text-sm text-ink-600">
          Loading your saved addresses…
        </p>
      )}

      {!isLoading && !loadError && addresses.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 px-6 py-10 text-center">
          <MapPin className="mx-auto h-8 w-8 text-ink-300" />
          <h3 className="mt-3 font-display text-lg font-bold text-ink-900">No saved addresses</h3>
          <p className="mt-1 text-sm text-ink-500">Add a delivery address to keep it ready for future shopping.</p>
        </div>
      )}

      {addresses.length > 0 && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {addresses.map((address) => (
            <article
              key={address.id}
              className={`rounded-2xl border p-5 ${address.isDefault ? 'border-brand-300 bg-brand-50/40' : 'border-ink-100 bg-white'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${address.isDefault ? 'bg-brand-600 text-white' : 'bg-ink-50 text-brand-700'}`}>
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-ink-900">{address.label}</h3>
                    {address.isDefault && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-800">
                        <Star className="h-3 w-3 fill-current" /> Default
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-1 text-sm leading-relaxed text-ink-600">
                <p className="font-semibold text-ink-900">{address.recipientName}</p>
                <p>{address.phone}</p>
                <p>{address.addressLine1}</p>
                {address.addressLine2 && <p>{address.addressLine2}</p>}
                {address.landmark && <p>Landmark: {address.landmark}</p>}
                <p>{address.city}, {address.state} {address.postalCode}</p>
                <p>{address.country}</p>
              </div>

              {deletingAddressId === address.id ? (
                <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <p className="text-sm font-semibold text-rose-900">Delete this saved address?</p>
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDeletingAddressId(null)}
                      disabled={isMutating}
                      className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-bold text-ink-700 disabled:opacity-60"
                    >
                      Keep address
                    </button>
                    <button
                      type="button"
                      onClick={() => void executeMutation(
                        () => deleteCustomerAddress(userId, address.id),
                        () => {
                          setAddressState((current) => ({
                            ...current,
                            addresses: current.addresses.filter((item) => item.id !== address.id),
                          }));
                          setDeletingAddressId(null);
                        },
                        'Address deleted.',
                      )}
                      disabled={isMutating}
                      className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:cursor-wait disabled:opacity-70"
                    >
                      {isMutating ? 'Deleting…' : 'Delete address'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                  <button
                    type="button"
                    onClick={() => beginEdit(address)}
                    disabled={isMutating}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 px-3 py-2 text-xs font-bold text-ink-700 hover:border-brand-300 hover:text-brand-700 disabled:cursor-wait disabled:opacity-60"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  {!address.isDefault && (
                    <button
                      type="button"
                      onClick={() => void executeMutation(
                        () => setDefaultCustomerAddress(userId, address.id),
                        updateLocalAddress,
                        'Default address updated.',
                      )}
                      disabled={isMutating}
                      className="rounded-lg border border-ink-200 px-3 py-2 text-xs font-bold text-ink-700 hover:border-brand-300 hover:text-brand-700 disabled:cursor-wait disabled:opacity-60"
                    >
                      Set as default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDeletingAddressId(address.id);
                      setActionError(null);
                      setNotice(null);
                    }}
                    disabled={isMutating}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-100 px-3 py-2 text-xs font-bold text-rose-700 hover:border-rose-300 disabled:cursor-wait disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

interface AddressFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  maxLength: number;
  minLength?: number;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  className?: string;
}

function AddressField({
  label,
  value,
  onChange,
  required = false,
  maxLength,
  minLength,
  type = 'text',
  autoComplete,
  placeholder,
  className = '',
}: AddressFieldProps) {
  const fieldId = `customer-address-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <label htmlFor={fieldId} className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-500">
        {label}{required && <span aria-hidden="true"> *</span>}
      </span>
      <input
        id={fieldId}
        type={type}
        value={value}
        required={required}
        maxLength={maxLength}
        minLength={minLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-ink-200 bg-white px-4 py-3 text-sm outline-none transition-colors focus:border-brand-400 disabled:cursor-wait disabled:opacity-60"
      />
    </label>
  );
}
