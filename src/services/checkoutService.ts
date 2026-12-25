import type { Json } from '@/types/database';
import { supabase } from '@/lib/supabase';

export interface CheckoutQuoteItem {
  productId: string;
  productName: string | null;
  quantity: number;
  unitPrice: number | null;
  lineTotal: number | null;
}

export interface CheckoutIssue {
  code: string;
  message: string;
  productId?: string;
  productName?: string;
  currencyCode?: string;
  availableQuantity?: number;
  requestedQuantity?: number;
}

export interface CheckoutQuote {
  canPlaceOrder: boolean;
  currencyCode: string | null;
  items: CheckoutQuoteItem[];
  subtotal: number | null;
  shippingAmount: number | null;
  discountAmount: number | null;
  totalAmount: number | null;
  issues: CheckoutIssue[];
  fingerprint: JsonObject | null;
}

type JsonObject = { [key: string]: Json | undefined };

export interface ConfirmedOrder {
  orderId: string;
  orderNumber: string;
  currencyCode: string;
  totalAmount: number;
  duplicate: boolean;
}

export type PlaceOrderResult =
  | { ok: true; order: ConfirmedOrder }
  | { ok: false; code: 'checkout_changed' | 'checkout_invalid'; quote: CheckoutQuote };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isJson(value: unknown): value is Json {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  return isJsonObject(value);
}

function isJsonObject(value: unknown): value is JsonObject {
  return isRecord(value) && Object.values(value).every((item) => item === undefined || isJson(item));
}

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`The checkout service returned an invalid ${key}.`);
  }
  return value;
}

function nullableString(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') throw new Error('The checkout service returned invalid text data.');
  return value;
}

function nullableNumber(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('The checkout service returned invalid amount data.');
  }
  return value;
}

function parseQuote(value: unknown): CheckoutQuote {
  if (!isRecord(value) || typeof value.canPlaceOrder !== 'boolean'
    || !Array.isArray(value.items) || !Array.isArray(value.issues)) {
    throw new Error('The checkout service returned an unexpected quote.');
  }

  const items = value.items.map((item): CheckoutQuoteItem => {
    if (!isRecord(item) || typeof item.quantity !== 'number'
      || !Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error('The checkout service returned an invalid cart item.');
    }

    return {
      productId: requiredString(item, 'productId'),
      productName: nullableString(item.productName),
      quantity: item.quantity,
      unitPrice: nullableNumber(item.unitPrice),
      lineTotal: nullableNumber(item.lineTotal),
    };
  });

  const issues = value.issues.map((issue): CheckoutIssue => {
    if (!isRecord(issue)) throw new Error('The checkout service returned an invalid validation issue.');
    const parsed: CheckoutIssue = {
      code: requiredString(issue, 'code'),
      message: requiredString(issue, 'message'),
    };
    for (const key of ['productId', 'productName', 'currencyCode'] as const) {
      const field = issue[key];
      if (typeof field === 'string') parsed[key] = field;
    }
    for (const key of ['availableQuantity', 'requestedQuantity'] as const) {
      const field = issue[key];
      if (typeof field === 'number' && Number.isFinite(field)) parsed[key] = field;
    }
    return parsed;
  });

  const fingerprint = value.fingerprint;
  if (fingerprint !== null && !isJsonObject(fingerprint)) {
    throw new Error('The checkout service returned an invalid quote fingerprint.');
  }

  return {
    canPlaceOrder: value.canPlaceOrder,
    currencyCode: nullableString(value.currencyCode),
    items,
    subtotal: nullableNumber(value.subtotal),
    shippingAmount: nullableNumber(value.shippingAmount),
    discountAmount: nullableNumber(value.discountAmount),
    totalAmount: nullableNumber(value.totalAmount),
    issues,
    fingerprint: fingerprint === null ? null : fingerprint,
  };
}

export async function previewCheckout(addressId: string): Promise<CheckoutQuote> {
  const { data, error } = await supabase.rpc('preview_checkout', {
    p_address_id: addressId,
  });

  if (error) throw new Error(`Unable to prepare checkout: ${error.message}`);
  return parseQuote(data);
}

export async function placeOrder(
  addressId: string,
  idempotencyKey: string,
  quoteFingerprint: Json,
): Promise<PlaceOrderResult> {
  const { data, error } = await supabase.rpc('place_order', {
    p_address_id: addressId,
    p_idempotency_key: idempotencyKey,
    p_quote_fingerprint: quoteFingerprint,
  });

  if (error) throw new Error(`Unable to confirm your order: ${error.message}`);
  if (!isRecord(data) || typeof data.ok !== 'boolean') {
    throw new Error('The order service returned an unexpected response.');
  }

  if (data.ok) {
    if (typeof data.duplicate !== 'boolean') {
      throw new Error('The order service returned an invalid confirmation.');
    }
    const currencyCode = requiredString(data, 'currencyCode');
    const totalAmount = data.totalAmount;
    if (typeof totalAmount !== 'number' || !Number.isFinite(totalAmount) || totalAmount < 0) {
      throw new Error('The order service returned an invalid confirmed total.');
    }

    return {
      ok: true,
      order: {
        orderId: requiredString(data, 'orderId'),
        orderNumber: requiredString(data, 'orderNumber'),
        currencyCode,
        totalAmount,
        duplicate: data.duplicate,
      },
    };
  }

  if (data.code !== 'checkout_changed' && data.code !== 'checkout_invalid') {
    throw new Error('The order service returned an unrecognized checkout result.');
  }
  return {
    ok: false,
    code: data.code,
    quote: parseQuote(data.quote),
  };
}
