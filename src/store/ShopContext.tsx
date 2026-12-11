import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { CartLine, SmartBasket } from '@/types';
import { useCatalog } from '@/store/CatalogContext';
import { partitionSmartBasketItemsByAvailability } from '@/services/catalogService';

interface BasketAddResult {
  addedQuantity: number;
  unavailableItemNames: string[];
}

interface CartContextValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  savings: number;
  total: number;
  addToCart: (productId: string, quantity?: number) => void;
  removeLine: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;
  addBasketToCart: (basket: SmartBasket) => BasketAddResult;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { productsById } = useCatalog();
  const [items, setItems] = useState<{ productId: string; quantity: number }[]>([]);

  const addToCart = useCallback((productId: string, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === productId ? { ...i, quantity: i.quantity + quantity } : i,
        );
      }
      return [...prev, { productId, quantity }];
    });
  }, []);

  const addBasketToCart = useCallback((basket: SmartBasket): BasketAddResult => {
    const { availableItems, unavailableItems } = partitionSmartBasketItemsByAvailability(
      basket,
      productsById,
    );

    if (availableItems.length > 0) {
      setItems((prev) => {
        const next = [...prev];
        for (const item of availableItems) {
          const idx = next.findIndex((i) => i.productId === item.productId);
          if (idx >= 0) {
            next[idx] = { ...next[idx], quantity: next[idx].quantity + item.quantity };
          } else {
            next.push({ ...item });
          }
        }
        return next;
      });
    }

    return {
      addedQuantity: availableItems.reduce((sum, item) => sum + item.quantity, 0),
      unavailableItemNames: unavailableItems.map((item) => item.name),
    };
  }, [productsById]);

  const removeLine = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setItems((prev) =>
      quantity <= 0
        ? prev.filter((i) => i.productId !== productId)
        : prev.map((i) => (i.productId === productId ? { ...i, quantity } : i)),
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const { lines, count, subtotal, savings, total } = useMemo(() => {
  const lines: CartLine[] = [];
    let subtotal = 0;
    let original = 0;
    let count = 0;
    for (const item of items) {
      const product = productsById.get(item.productId);
      if (!product) continue;
      lines.push({ productId: item.productId, quantity: item.quantity, product });
      subtotal += product.price * item.quantity;
      original += product.originalPrice * item.quantity;
      count += item.quantity;
    }
    return { lines, count, subtotal, savings: original - subtotal, total: subtotal };
  }, [items, productsById]);

  const isInCart = useCallback(
    (productId: string) => items.some((i) => i.productId === productId),
    [items],
  );

  const value = useMemo(
    () => ({ lines, count, subtotal, savings, total, addToCart, removeLine, setQuantity, clearCart, isInCart, addBasketToCart }),
    [lines, count, subtotal, savings, total, addToCart, removeLine, setQuantity, clearCart, isInCart, addBasketToCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}

interface WishlistContextValue {
  ids: string[];
  toggle: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  count: number;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);

  const toggle = useCallback((productId: string) => {
    setIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  }, []);

  const isWishlisted = useCallback((productId: string) => ids.includes(productId), [ids]);

  const value = useMemo(
    () => ({ ids, toggle, isWishlisted, count: ids.length }),
    [ids, toggle, isWishlisted],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
