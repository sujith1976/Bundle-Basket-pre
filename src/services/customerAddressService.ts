import type { TableRow } from '@/types/database';
import type { CustomerAddress, CustomerAddressInput } from '@/types';
import { supabase } from '@/lib/supabase';

type CustomerAddressRow = TableRow<'customer_addresses'>;

function mapAddress(row: CustomerAddressRow): CustomerAddress {
  return {
    id: row.id,
    label: row.label,
    recipientName: row.recipient_name,
    phone: row.phone,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2,
    landmark: row.landmark,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    country: row.country,
    isDefault: row.is_default,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInput(input: CustomerAddressInput) {
  return {
    label: input.label,
    recipient_name: input.recipientName,
    phone: input.phone,
    address_line1: input.addressLine1,
    address_line2: input.addressLine2,
    landmark: input.landmark,
    city: input.city,
    state: input.state,
    postal_code: input.postalCode,
    country: input.country,
    is_default: input.isDefault,
  };
}

export async function listCustomerAddresses(userId: string): Promise<CustomerAddress[]> {
  const { data, error } = await supabase
    .from('customer_addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Unable to load your addresses: ${error.message}`);
  return data.map(mapAddress);
}

export async function getDefaultCustomerAddress(userId: string): Promise<CustomerAddress | null> {
  const { data, error } = await supabase
    .from('customer_addresses')
    .select('*')
    .eq('user_id', userId)
    .eq('is_default', true)
    .maybeSingle();

  if (error) throw new Error(`Unable to load your default address: ${error.message}`);
  return data ? mapAddress(data) : null;
}

export async function createCustomerAddress(
  userId: string,
  input: CustomerAddressInput,
): Promise<CustomerAddress> {
  const { data, error } = await supabase
    .from('customer_addresses')
    .insert({ user_id: userId, ...mapInput(input) })
    .select('*')
    .single();

  if (error) throw new Error(`Unable to save your address: ${error.message}`);
  return mapAddress(data);
}

export async function updateCustomerAddress(
  userId: string,
  addressId: string,
  input: CustomerAddressInput,
): Promise<CustomerAddress> {
  const { data, error } = await supabase
    .from('customer_addresses')
    .update(mapInput(input))
    .eq('user_id', userId)
    .eq('id', addressId)
    .select('*')
    .maybeSingle();

  if (error) throw new Error(`Unable to update your address: ${error.message}`);
  if (!data) throw new Error('The address was not found or is no longer available.');
  return mapAddress(data);
}

export async function setDefaultCustomerAddress(
  userId: string,
  addressId: string,
): Promise<CustomerAddress> {
  const { data, error } = await supabase
    .from('customer_addresses')
    .update({ is_default: true })
    .eq('user_id', userId)
    .eq('id', addressId)
    .select('*')
    .maybeSingle();

  if (error) throw new Error(`Unable to set your default address: ${error.message}`);
  if (!data) throw new Error('The address was not found or is no longer available.');
  return mapAddress(data);
}

export async function deleteCustomerAddress(userId: string, addressId: string): Promise<void> {
  const { data, error } = await supabase
    .from('customer_addresses')
    .delete()
    .eq('user_id', userId)
    .eq('id', addressId)
    .select('id')
    .maybeSingle();

  if (error) throw new Error(`Unable to delete your address: ${error.message}`);
  if (!data) throw new Error('The address was not found or is no longer available.');
}
