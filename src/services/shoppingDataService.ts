import type { TableRow } from '@/types/database';
import { supabase } from '@/lib/supabase';

export interface SavedCartItem {
  productId: string;
  quantity: number;
}

type CartItemRow = Pick<TableRow<'cart_items'>, 'product_id' | 'quantity'>;
type WishlistItemRow = Pick<TableRow<'wishlist_items'>, 'product_id'>;

export async function loadSavedCart(userId: string): Promise<SavedCartItem[]> {
  const { data, error } = await supabase
    .from('cart_items')
    .select('product_id, quantity')
    .eq('user_id', userId);

  if (error) throw new Error(`Unable to load your saved cart: ${error.message}`);
  return data.map((item: CartItemRow) => ({
    productId: item.product_id,
    quantity: item.quantity,
  }));
}

export async function saveSavedCartItem(
  userId: string,
  item: SavedCartItem,
): Promise<void> {
  const { data: updated, error: updateError } = await supabase
    .from('cart_items')
    .update({ quantity: item.quantity })
    .eq('user_id', userId)
    .eq('product_id', item.productId)
    .select('id')
    .maybeSingle();

  if (updateError) throw new Error(`Unable to update a cart item: ${updateError.message}`);
  if (updated) return;

  const { error: insertError } = await supabase.from('cart_items').insert({
    user_id: userId,
    product_id: item.productId,
    quantity: item.quantity,
  });
  if (!insertError) return;

  if (insertError.code === '23505') {
    const { data: retryData, error: retryError } = await supabase
      .from('cart_items')
      .update({ quantity: item.quantity })
      .eq('user_id', userId)
      .eq('product_id', item.productId)
      .select('id')
      .maybeSingle();
    if (retryError) throw new Error(`Unable to update a cart item: ${retryError.message}`);
    if (retryData) return;
    throw new Error(`Unable to save a cart item: ${insertError.message}`);
  }
  throw new Error(`Unable to save a cart item: ${insertError.message}`);
}

export async function removeSavedCartItem(userId: string, productId: string): Promise<void> {
  const { error } = await supabase
    .from('cart_items')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId);

  if (error) throw new Error(`Unable to remove a cart item: ${error.message}`);
}

export async function clearSavedCart(userId: string): Promise<void> {
  const { error } = await supabase.from('cart_items').delete().eq('user_id', userId);
  if (error) throw new Error(`Unable to clear your saved cart: ${error.message}`);
}

export async function loadSavedWishlist(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('wishlist_items')
    .select('product_id')
    .eq('user_id', userId);

  if (error) throw new Error(`Unable to load your saved wishlist: ${error.message}`);
  return data.map((item: WishlistItemRow) => item.product_id);
}

export async function upsertSavedWishlistItem(
  userId: string,
  productId: string,
): Promise<void> {
  const { error } = await supabase.from('wishlist_items').upsert(
    { user_id: userId, product_id: productId },
    { onConflict: 'user_id,product_id' },
  );

  if (error) throw new Error(`Unable to save a wishlist item: ${error.message}`);
}

export async function removeSavedWishlistItem(userId: string, productId: string): Promise<void> {
  const { error } = await supabase
    .from('wishlist_items')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId);

  if (error) throw new Error(`Unable to remove a wishlist item: ${error.message}`);
}
