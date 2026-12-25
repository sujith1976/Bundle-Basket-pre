import type { TableRow } from '@/types/database';
import { supabase } from '@/lib/supabase';

type CustomerOrderStatus = TableRow<'customer_orders'>['status'];
type CustomerOrderPaymentStatus = TableRow<'customer_orders'>['payment_status'];

export interface CustomerOrderItemDetails {
  id: string;
  productId: string | null;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface CustomerOrderDetails {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: CustomerOrderStatus;
  paymentStatus: CustomerOrderPaymentStatus;
  currencyCode: string;
  subtotal: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  delivery: {
    recipientName: string;
    phone: string;
    addressLine1: string;
    addressLine2: string | null;
    landmark: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  items: CustomerOrderItemDetails[];
}

export interface CustomerOrderSummary {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: CustomerOrderStatus;
  paymentStatus: CustomerOrderPaymentStatus;
  currencyCode: string;
  totalAmount: number;
  itemCount: number;
}

export interface CustomerOrdersPage {
  orders: CustomerOrderSummary[];
  hasMore: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error('The saved order contains invalid details. Please contact support.');
  }
  return value;
}

function nullableString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw new Error('The saved order contains invalid address details. Please contact support.');
  }
  return value;
}

function nonNegativeNumber(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error('The saved order contains invalid price details. Please contact support.');
  }
  return value;
}

function isOrderStatus(value: unknown): value is CustomerOrderStatus {
  return value === 'placed'
    || value === 'processing'
    || value === 'shipped'
    || value === 'delivered'
    || value === 'cancelled';
}

function isPaymentStatus(value: unknown): value is CustomerOrderPaymentStatus {
  return value === 'not_started'
    || value === 'pending'
    || value === 'paid'
    || value === 'failed'
    || value === 'refunded';
}

function parseOrderSummary(value: unknown): CustomerOrderSummary {
  if (!isRecord(value)
    || !isOrderStatus(value.status)
    || !isPaymentStatus(value.payment_status)) {
    throw new Error('The saved order contains invalid status details. Please contact support.');
  }
  const createdAt = requiredString(value, 'created_at');
  if (!Number.isFinite(Date.parse(createdAt))) {
    throw new Error('The saved order contains an invalid date. Please contact support.');
  }
  const currencyCode = requiredString(value, 'currency_code');
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    throw new Error('The saved order contains an invalid currency. Please contact support.');
  }

  return {
    id: requiredString(value, 'id'),
    orderNumber: requiredString(value, 'order_number'),
    createdAt,
    status: value.status,
    paymentStatus: value.payment_status,
    currencyCode,
    totalAmount: nonNegativeNumber(value, 'total_amount'),
    itemCount: 0,
  };
}

function parseOrder(value: unknown): CustomerOrderDetails {
  if (!isRecord(value)
    || !isOrderStatus(value.status)
    || !isPaymentStatus(value.payment_status)) {
    throw new Error('The saved order contains invalid status details. Please contact support.');
  }

  const createdAt = requiredString(value, 'created_at');
  if (!Number.isFinite(Date.parse(createdAt))) {
    throw new Error('The saved order contains an invalid date. Please contact support.');
  }

  const currencyCode = requiredString(value, 'currency_code');
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    throw new Error('The saved order contains an invalid currency. Please contact support.');
  }

  return {
    id: requiredString(value, 'id'),
    orderNumber: requiredString(value, 'order_number'),
    createdAt,
    status: value.status,
    paymentStatus: value.payment_status,
    currencyCode,
    subtotal: nonNegativeNumber(value, 'subtotal'),
    shippingAmount: nonNegativeNumber(value, 'shipping_amount'),
    discountAmount: nonNegativeNumber(value, 'discount_amount'),
    totalAmount: nonNegativeNumber(value, 'total_amount'),
    delivery: {
      recipientName: requiredString(value, 'shipping_recipient_name'),
      phone: requiredString(value, 'shipping_phone'),
      addressLine1: requiredString(value, 'shipping_address_line1'),
      addressLine2: nullableString(value, 'shipping_address_line2'),
      landmark: nullableString(value, 'shipping_landmark'),
      city: requiredString(value, 'shipping_city'),
      state: requiredString(value, 'shipping_state'),
      postalCode: requiredString(value, 'shipping_postal_code'),
      country: requiredString(value, 'shipping_country'),
    },
    items: [],
  };
}

function parseOrderItems(value: unknown, orderId: string): CustomerOrderItemDetails[] {
  if (!Array.isArray(value)) {
    throw new Error('The saved order items could not be read. Please try again.');
  }

  return value.map((item): CustomerOrderItemDetails => {
    if (!isRecord(item) || item.order_id !== orderId) {
      throw new Error('The saved order contains invalid item details. Please contact support.');
    }
    const quantity = item.quantity;
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new Error('The saved order contains an invalid item quantity. Please contact support.');
    }
    const productId = item.product_id;
    if (productId !== null && typeof productId !== 'string') {
      throw new Error('The saved order contains an invalid product reference. Please contact support.');
    }

    return {
      id: requiredString(item, 'id'),
      productId,
      productName: requiredString(item, 'product_name_snapshot'),
      unitPrice: nonNegativeNumber(item, 'unit_price'),
      quantity,
      lineTotal: nonNegativeNumber(item, 'line_total'),
    };
  });
}

export async function getCustomerOrderDetails(orderId: string): Promise<CustomerOrderDetails | null> {
  const { data: orderData, error: orderError } = await supabase
    .from('customer_orders')
    .select(
      'id, order_number, created_at, status, payment_status, currency_code, subtotal, shipping_amount, discount_amount, total_amount, shipping_recipient_name, shipping_phone, shipping_address_line1, shipping_address_line2, shipping_landmark, shipping_city, shipping_state, shipping_postal_code, shipping_country',
    )
    .eq('id', orderId)
    .maybeSingle();

  if (orderError) throw new Error(`Unable to load order details: ${orderError.message}`);
  if (!orderData) return null;

  const order = parseOrder(orderData);
  const { data: itemData, error: itemError } = await supabase
    .from('customer_order_items')
    .select('id, order_id, product_id, product_name_snapshot, unit_price, quantity, line_total')
    .eq('order_id', order.id)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });

  if (itemError) throw new Error(`Unable to load order items: ${itemError.message}`);
  return { ...order, items: parseOrderItems(itemData, order.id) };
}

export async function getCustomerOrdersPage(
  offset: number,
  pageSize: number,
): Promise<CustomerOrdersPage> {
  if (!Number.isInteger(offset) || offset < 0
    || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    throw new Error('Invalid order history page requested.');
  }

  const { data: orderData, error: orderError } = await supabase
    .from('customer_orders')
    .select('id, order_number, created_at, status, payment_status, currency_code, total_amount')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + pageSize);

  if (orderError) throw new Error(`Unable to load your orders: ${orderError.message}`);
  if (!Array.isArray(orderData)) {
    throw new Error('The order history service returned an unexpected response.');
  }

  const hasMore = orderData.length > pageSize;
  const orders = orderData.slice(0, pageSize).map(parseOrderSummary);
  if (orders.length === 0) return { orders, hasMore: false };

  const orderIds = new Set(orders.map((order) => order.id));
  const { data: itemData, error: itemError } = await supabase
    .from('customer_order_items')
    .select('order_id, quantity')
    .in('order_id', [...orderIds]);

  if (itemError) throw new Error(`Unable to load order item counts: ${itemError.message}`);
  if (!Array.isArray(itemData)) {
    throw new Error('The order history service returned invalid item counts.');
  }

  const itemCounts = new Map<string, number>();
  for (const item of itemData) {
    if (!isRecord(item) || typeof item.order_id !== 'string' || !orderIds.has(item.order_id)
      || typeof item.quantity !== 'number' || !Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error('The order history service returned invalid item counts.');
    }
    itemCounts.set(item.order_id, (itemCounts.get(item.order_id) ?? 0) + item.quantity);
  }

  return {
    orders: orders.map((order) => ({ ...order, itemCount: itemCounts.get(order.id) ?? 0 })),
    hasMore,
  };
}
