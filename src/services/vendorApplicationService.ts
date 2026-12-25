import { supabase } from '@/lib/supabase';
import type { TableRow } from '@/types/database';

type VendorApplicationRow = TableRow<'vendor_applications'>;

export type VendorApplication = Pick<
  VendorApplicationRow,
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
  | 'created_at'
  | 'updated_at'
>;

export type VendorApplicationSubmission = Pick<
  VendorApplicationRow,
  | 'business_name'
  | 'business_description'
  | 'business_type'
  | 'business_location'
  | 'contact_person_name'
  | 'contact_email'
  | 'contact_phone'
  | 'website_url'
>;

const APPLICATION_COLUMNS =
  'id, business_name, business_description, business_type, business_location, contact_person_name, contact_email, contact_phone, website_url, status, submitted_at, reviewed_at, rejection_reason, vendor_id, created_at, updated_at';

export async function getMyVendorApplications(): Promise<VendorApplication[]> {
  const { data, error } = await supabase
    .from('vendor_applications')
    .select(APPLICATION_COLUMNS)
    .order('submitted_at', { ascending: false })
    .order('id', { ascending: false });

  if (error) throw new Error(`Unable to load your vendor applications: ${error.message}`);
  return data;
}

export async function getLatestVendorApplication(): Promise<VendorApplication | null> {
  const { data, error } = await supabase
    .from('vendor_applications')
    .select(APPLICATION_COLUMNS)
    .order('submitted_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Unable to load your latest vendor application: ${error.message}`);
  return data;
}

export async function submitVendorApplication(
  application: VendorApplicationSubmission,
): Promise<VendorApplication> {
  const { data, error } = await supabase
    .from('vendor_applications')
    .insert(application)
    .select(APPLICATION_COLUMNS)
    .single();

  if (error?.code === '23505') {
    throw new Error('You already have a pending vendor application. Refresh to view its status.');
  }
  if (error) throw new Error(`Unable to submit your vendor application: ${error.message}`);
  return data;
}
