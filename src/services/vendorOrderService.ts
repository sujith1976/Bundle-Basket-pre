import { supabase } from '@/lib/supabase';
import type { Database, Json } from '@/types/database';

type FulfillmentRpcRow =
  Database['public']['Functions']['get_vendor_fulfillment_orders']['Returns'][number];
type FulfillmentStatus = FulfillmentRpcRow['fulfillment_status'];

export interface VendorFulfillmentItem {
  itemId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface VendorFulfillmentOrder extends Omit<FulfillmentRpcRow, 'items'> {
  items: VendorFulfillmentItem[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error('The fulfilment service returned invalid order details.');
  }
  return value;
}

function parseItems(value: Json): VendorFulfillmentItem[] {
  if (!Array.isArray(value)) throw new Error('The fulfilment service returned invalid order items.');
  return value.map((item): VendorFulfillmentItem => {
    if (!isRecord(item)) throw new Error('The fulfilment service returned invalid order items.');
    const quantity = item.quantity;
    const unitPrice = item.unitPrice;
    const lineTotal = item.lineTotal;
    if (
      typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1
      || typeof unitPrice !== 'number' || !Number.isFinite(unitPrice) || unitPrice < 0
      || typeof lineTotal !== 'number' || !Number.isFinite(lineTotal) || lineTotal < 0
    ) {
      throw new Error('The fulfilment service returned invalid item amounts.');
    }
    return {
      itemId: requiredString(item, 'itemId'),
      productName: requiredString(item, 'productName'),
      quantity,
      unitPrice,
      lineTotal,
    };
  });
}

function parseFulfillmentOrder(row: FulfillmentRpcRow): VendorFulfillmentOrder {
  const status = row.fulfillment_status as string;
  if (!['pending', 'processing', 'shipped', 'delivered'].includes(status)) {
    throw new Error('The fulfilment service returned an invalid fulfilment status.');
  }
  if (!Number.isFinite(Date.parse(row.ordered_at))) {
    throw new Error('The fulfilment service returned an invalid order date.');
  }
  return { ...row, fulfillment_status: status as FulfillmentStatus, items: parseItems(row.items) };
}

export async function getVendorFulfillmentOrders(
  vendorId: string,
): Promise<VendorFulfillmentOrder[]> {
  const { data, error } = await supabase.rpc('get_vendor_fulfillment_orders', {
    p_vendor_id: vendorId,
  });
  if (error) throw new Error(`Unable to load vendor orders: ${error.message}`);
  return data.map(parseFulfillmentOrder);
}

export async function updateVendorFulfillmentStatus(
  vendorId: string,
  orderId: string,
  nextStatus: Exclude<FulfillmentStatus, 'pending'>,
): Promise<FulfillmentStatus> {
  const { data, error } = await supabase.rpc('update_vendor_fulfillment_status', {
    p_vendor_id: vendorId,
    p_order_id: orderId,
    p_new_status: nextStatus,
  });
  if (error) throw new Error(`Unable to update fulfilment status: ${error.message}`);
  if (!['processing', 'shipped', 'delivered'].includes(data)) {
    throw new Error('The fulfilment service returned an unexpected status.');
  }
  return data as Exclude<FulfillmentStatus, 'pending'>;
}
