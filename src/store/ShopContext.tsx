import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject, ReactNode } from 'react';
import type { CartLine, Product, SmartBasket } from '@/types';
import { useAuth } from '@/store/AuthContext';
import { useCatalog } from '@/store/CatalogContext';
import {
  clearSavedCart,
  loadSavedCart,
  loadSavedWishlist,
  removeSavedCartItem,
  removeSavedWishlistItem,
  saveSavedCartItem,
  upsertSavedWishlistItem,
} from '@/services/shoppingDataService';
import { partitionSmartBasketItemsByAvailability } from '@/services/catalogService';

const MAX_CART_QUANTITY = 99;
const CLEAR_PENDING_WRITES = '__clear__';

interface BasketAddResult {
  addedQuantity: number;
  unavailableItemNames: string[];
}

interface CartContextValue {
  cartItems: Array<{ productId: string; quantity: number }>;
  lines: CartLine[];
  count: number;
  subtotal: number;
  savings: number;
  total: number;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  notice: string | null;
  retry: () => Promise<void>;
  synchronizeCartFromDatabase: () => Promise<Array<{ productId: string; quantity: number }>>;
  addToCart: (productId: string, quantity?: number) => void;
  removeLine: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;
  addBasketToCart: (basket: SmartBasket) => BasketAddResult;
}

interface ScopedCart {
  userId: string;
  items: Array<{ productId: string; quantity: number }>;
}

interface CartMergeIntent {
  quantity: number;
  targetQuantity: number;
}

type LoadState = { userId: string; status: 'loading' | 'ready' | 'error' } | null;

const CartContext = createContext<CartContextValue | null>(null);

function enqueueAccountRun(
  runsByUser: MutableRefObject<Map<string, Promise<void>>>,
  userId: string,
  run: () => Promise<void>,
): Promise<void> {
  const previous = runsByUser.current.get(userId) ?? Promise.resolve();
  const operation = previous.catch(() => undefined).then(run);
  const settled = operation.then(() => undefined, () => undefined);
  runsByUser.current.set(userId, settled);
  void settled.then(() => {
    if (runsByUser.current.get(userId) === settled) runsByUser.current.delete(userId);
  });
  return operation;
}

function maxQuantity(product: Product): number {
  return Math.min(product.stockQuantity ?? MAX_CART_QUANTITY, MAX_CART_QUANTITY);
}

function useWriteQueue(
  userId: string | null,
  pendingWrites: MutableRefObject<Map<string, Map<string, number | null>>>,
  queueByUser: MutableRefObject<Map<string, Promise<void>>>,
  setIsSaving: (saving: boolean) => void,
  setError: (message: string | null) => void,
  saveItem: (userId: string, productId: string, quantity: number | null) => Promise<void>,
) {
  const activeUserId = useRef(userId);
  activeUserId.current = userId;
  const activeFlushes = useRef(new Map<string, number>());

  const flush = useCallback((targetUserId: string): Promise<void> => {
    const previous = queueByUser.current.get(targetUserId) ?? Promise.resolve();
    const operation = previous.catch(() => undefined).then(async () => {
      const writes = pendingWrites.current.get(targetUserId);
      if (!writes) return;

      while (writes.size > 0) {
        const [productId, quantity] = writes.entries().next().value as [string, number | null];
        await saveItem(targetUserId, productId, quantity);
        if (writes.get(productId) === quantity) writes.delete(productId);
      }
    });
    const settled = operation.then(() => undefined, () => undefined);
    queueByUser.current.set(targetUserId, settled);

    activeFlushes.current.set(targetUserId, (activeFlushes.current.get(targetUserId) ?? 0) + 1);
    if (activeUserId.current === targetUserId) setIsSaving(true);
    return operation
      .then(() => {
        if (activeUserId.current === targetUserId) setError(null);
      })
      .catch((cause: unknown) => {
        if (activeUserId.current === targetUserId) {
          setError(cause instanceof Error ? cause.message : 'Unable to save shopping changes.');
        }
        throw cause;
      })
      .finally(() => {
        const remaining = Math.max(0, (activeFlushes.current.get(targetUserId) ?? 1) - 1);
        if (remaining === 0) activeFlushes.current.delete(targetUserId);
        else activeFlushes.current.set(targetUserId, remaining);
        if (activeUserId.current === targetUserId) setIsSaving(remaining > 0);
      });
  }, [pendingWrites, queueByUser, saveItem, setError, setIsSaving]);

  const schedule = useCallback((targetUserId: string, productId: string, quantity: number | null) => {
    const writes = pendingWrites.current.get(targetUserId) ?? new Map<string, number | null>();
    pendingWrites.current.set(targetUserId, writes);

    if (productId === CLEAR_PENDING_WRITES) {
      writes.clear();
    }
    writes.set(productId, quantity);
    void flush(targetUserId).catch(() => undefined);
  }, [flush, pendingWrites]);

  const retry = useCallback(async () => {
    if (userId) await flush(userId);
  }, [flush, userId]);

  return { schedule, flush, retry };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { productsById } = useCatalog();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [guestItems, setGuestItems] = useState<Array<{ productId: string; quantity: number }>>([]);
  const guestItemsRef = useRef(guestItems);
  const [accountCart, setAccountCart] = useState<ScopedCart | null>(null);
  const accountCartRef = useRef<ScopedCart | null>(null);
  const [loadState, setLoadState] = useState<LoadState>(null);
  const [retryVersion, setRetryVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const pendingWrites = useRef(new Map<string, Map<string, number | null>>());
  const queueByUser = useRef(new Map<string, Promise<void>>());
  const mergeIntentsByUser = useRef(new Map<string, Map<string, CartMergeIntent>>());
  const mergeRunsByUser = useRef(new Map<string, Promise<void>>());
  const currentUserId = user?.id ?? null;
  const activeUserId = useRef(currentUserId);
  activeUserId.current = currentUserId;
  const loadGeneration = useRef(0);
  const observedUserId = useRef<string | null>(null);
  const accountReady = Boolean(
    currentUserId
    && accountCart?.userId === currentUserId
    && loadState?.userId === currentUserId
    && loadState.status !== 'loading',
  );
  const items = useMemo(
    () => accountReady ? accountCart?.items ?? [] : guestItems,
    [accountCart?.items, accountReady, guestItems],
  );
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const isLoading = isAuthLoading
    || Boolean(currentUserId && (
      loadState?.userId !== currentUserId || loadState.status !== 'ready'
    ));

  const updateGuestItems = useCallback((next: Array<{ productId: string; quantity: number }>) => {
    guestItemsRef.current = next;
    setGuestItems(next);
  }, []);

  const updateAccountCart = useCallback((userId: string, next: Array<{ productId: string; quantity: number }>) => {
    const scopedCart = { userId, items: next };
    accountCartRef.current = scopedCart;
    setAccountCart(scopedCart);
  }, []);

  const saveItem = useCallback((userId: string, productId: string, quantity: number | null) =>
    productId === CLEAR_PENDING_WRITES
      ? clearSavedCart(userId)
      : quantity === null
      ? removeSavedCartItem(userId, productId)
      : saveSavedCartItem(userId, { productId, quantity }), []);

  const { schedule: scheduleWrite, retry: retryWrites } = useWriteQueue(
    currentUserId,
    pendingWrites,
    queueByUser,
    setIsSaving,
    setError,
    saveItem,
  );

  useEffect(() => {
    if (isAuthLoading) return;
    const previousUserId = observedUserId.current;
    if (previousUserId && previousUserId !== currentUserId) {
      const previousQueue = queueByUser.current.get(previousUserId);
      if (previousQueue) {
        void previousQueue.finally(() => {
          if (queueByUser.current.get(previousUserId) === previousQueue) {
            queueByUser.current.delete(previousUserId);
          }
        });
      }
    }
    observedUserId.current = currentUserId;
    if (!currentUserId) {
      accountCartRef.current = null;
      setAccountCart(null);
      setLoadState(null);
      setError(null);
      setNotice(null);
      return;
    }

    const userId = currentUserId;
    if (accountCartRef.current && accountCartRef.current.userId !== userId) {
      accountCartRef.current = null;
      setAccountCart(null);
    }
    let cancelled = false;
    setError(null);
    setNotice(null);
    setLoadState({ userId, status: 'loading' });
    const generation = ++loadGeneration.current;
    const isCurrentRun = () =>
      !cancelled
      && loadGeneration.current === generation
      && activeUserId.current === userId;

    const loadAndMerge = async () => {
      const mergedByProduct = new Map<string, number>();
      const skippedNames: string[] = [];
      let mergedGuestItemCount = 0;
      let loadedSavedItems = false;
      let mergingProductName: string | null = null;
      try {
        await queueByUser.current.get(userId);
        if (!isCurrentRun()) return;
        await retryWrites();
        if (!isCurrentRun()) return;
        const savedItems = await loadSavedCart(userId);
        if (!isCurrentRun()) return;
        loadedSavedItems = true;
        for (const item of savedItems) mergedByProduct.set(item.productId, item.quantity);

        const mergeIntents = mergeIntentsByUser.current.get(userId)
          ?? new Map<string, CartMergeIntent>();
        mergeIntentsByUser.current.set(userId, mergeIntents);
        const consumeGuestQuantity = (productId: string, quantity: number) => {
          const nextGuestItems = guestItemsRef.current
            .map((item) => item.productId === productId
              ? { ...item, quantity: Math.max(0, item.quantity - quantity) }
              : item)
            .filter((item) => item.quantity > 0);
          updateGuestItems(nextGuestItems);
        };

        for (const guestItem of [...guestItemsRef.current]) {
          if (!isCurrentRun()) return;
          let remainingGuestQuantity = guestItem.quantity;
          const existingQuantity = mergedByProduct.get(guestItem.productId) ?? 0;
          const previousIntent = mergeIntents.get(guestItem.productId);
          if (previousIntent && existingQuantity >= previousIntent.targetQuantity) {
            const alreadyMerged = Math.min(remainingGuestQuantity, previousIntent.quantity);
            remainingGuestQuantity -= alreadyMerged;
            mergeIntents.delete(guestItem.productId);
            if (alreadyMerged > 0) {
              consumeGuestQuantity(guestItem.productId, alreadyMerged);
              mergedGuestItemCount += 1;
            }
          }

          if (remainingGuestQuantity === 0) continue;
          const product = productsById.get(guestItem.productId);
          if (!product || !product.inStock || product.stockQuantity === 0) {
            skippedNames.push(product?.name ?? 'Unavailable product');
            continue;
          }

          const intent = mergeIntents.get(guestItem.productId);
          const quantityToAdd = Math.min(
            intent?.quantity ?? remainingGuestQuantity,
            remainingGuestQuantity,
            Math.max(0, maxQuantity(product) - existingQuantity),
          );
          if (quantityToAdd === 0) {
            skippedNames.push(product.name);
            continue;
          }

          const mergedQuantity = existingQuantity + quantityToAdd;
          mergeIntents.set(guestItem.productId, {
            quantity: quantityToAdd,
            targetQuantity: mergedQuantity,
          });
          mergingProductName = product.name;
          await saveSavedCartItem(userId, {
            productId: guestItem.productId,
            quantity: mergedQuantity,
          });
          if (!isCurrentRun()) return;
          mergingProductName = null;
          mergeIntents.delete(guestItem.productId);
          mergedByProduct.set(guestItem.productId, mergedQuantity);
          consumeGuestQuantity(guestItem.productId, quantityToAdd);
          mergedGuestItemCount += 1;
          remainingGuestQuantity -= quantityToAdd;
          if (remainingGuestQuantity > 0) skippedNames.push(product.name);
        }

        if (isCurrentRun()) {
          updateAccountCart(userId, [...mergedByProduct].map(([productId, quantity]) => ({
            productId,
            quantity,
          })));
          setLoadState({ userId, status: 'ready' });
          if (guestItemsRef.current.length > 0) {
            setNotice(`Some guest cart items could not be merged because they are unavailable or exceed current stock: ${[...new Set(skippedNames)].join(', ')}. They remain in guest state on this device.`);
          } else if (mergedGuestItemCount > 0) {
            setNotice('Your guest cart was merged with your saved cart.');
          } else if (savedItems.length > 0) {
            setNotice('Your saved cart is ready.');
          }
        }
      } catch (cause: unknown) {
        if (isCurrentRun()) {
          if (loadedSavedItems) {
            updateAccountCart(userId, [...mergedByProduct].map(([productId, quantity]) => ({
              productId,
              quantity,
            })));
            if (guestItemsRef.current.length > 0) {
              const names = [...new Set(skippedNames)];
              setNotice(names.length > 0
                ? `Some guest cart items were not synchronized and remain in guest state: ${names.join(', ')}.`
                : 'Guest cart items remain on this device and can be merged after synchronization is retried.');
            }
          }
          setLoadState({ userId, status: 'error' });
          const message = cause instanceof Error ? cause.message : 'Unable to synchronize your cart.';
          setError(mergingProductName ? `Unable to merge ${mergingProductName}: ${message}` : message);
        }
      }
    };

    void enqueueAccountRun(mergeRunsByUser, userId, async () => {
      if (isCurrentRun()) await loadAndMerge();
    }).catch((cause: unknown) => {
      if (!isCurrentRun()) return;
      setLoadState({ userId, status: 'error' });
      setError(cause instanceof Error ? cause.message : 'Unable to synchronize your cart.');
    });
    return () => { cancelled = true; };
  }, [currentUserId, isAuthLoading, productsById, retryVersion, retryWrites, updateAccountCart, updateGuestItems]);

  const mutateItems = useCallback((
    update: (previous: Array<{ productId: string; quantity: number }>) => Array<{ productId: string; quantity: number }>,
  ) => {
    if (currentUserId && (!accountReady || loadState?.status !== 'ready')) {
      setError(loadState?.userId === currentUserId && loadState.status === 'error'
        ? 'Your saved cart could not be synchronized. Retry before changing it.'
        : 'Your saved cart is still synchronizing. Retry before changing it.');
      return;
    }

    const previous = itemsRef.current;
    const next = update(previous);
    if (next === previous) return;
    if (accountReady && currentUserId) {
      itemsRef.current = next;
      updateAccountCart(currentUserId, next);
      const previousQuantities = new Map(previous.map((item) => [item.productId, item.quantity]));
      const nextIds = new Set(next.map((item) => item.productId));
      next
        .filter((item) => previousQuantities.get(item.productId) !== item.quantity)
        .forEach((item) => scheduleWrite(currentUserId, item.productId, item.quantity));
      previous
        .filter((item) => !nextIds.has(item.productId))
        .forEach((item) => scheduleWrite(currentUserId, item.productId, null));
      return;
    }

    itemsRef.current = next;
    updateGuestItems(next);
    return next;
  }, [accountReady, currentUserId, loadState?.status, loadState?.userId, scheduleWrite, updateAccountCart, updateGuestItems]);

  const addToCart = useCallback((productId: string, quantity = 1) => {
    const product = productsById.get(productId);
    if (!product || !product.inStock || product.stockQuantity === 0) {
      return;
    }
    const amount = Math.floor(quantity);
    if (!Number.isFinite(amount) || amount < 1) {
      return;
    }

    mutateItems((previous) => {
      const existing = previous.find((item) => item.productId === productId);
      const currentQuantity = existing?.quantity ?? 0;
      const nextQuantity = Math.min(currentQuantity + amount, maxQuantity(product));
      if (nextQuantity <= currentQuantity) return previous;
      return existing
        ? previous.map((item) => item.productId === productId
          ? { ...item, quantity: nextQuantity }
          : item)
        : [...previous, { productId, quantity: nextQuantity }];
    });
  }, [mutateItems, productsById]);

  const addBasketToCart = useCallback((basket: SmartBasket): BasketAddResult => {
    const partition = partitionSmartBasketItemsByAvailability(basket, productsById);
    const unavailableItemNames = partition.unavailableItems.map((item) => item.name);
    let addedQuantity = 0;

    mutateItems((previous) => {
      const next = [...previous];
      for (const basketItem of partition.availableItems) {
        const product = productsById.get(basketItem.productId);
        if (!product || product.stockQuantity === 0) {
          unavailableItemNames.push(product?.name ?? 'Unavailable product');
          continue;
        }
        const index = next.findIndex((item) => item.productId === basketItem.productId);
        const currentQuantity = index >= 0 ? next[index].quantity : 0;
        const quantityToAdd = Math.min(
          basketItem.quantity,
          Math.max(0, maxQuantity(product) - currentQuantity),
        );
        if (quantityToAdd < basketItem.quantity) unavailableItemNames.push(product.name);
        if (quantityToAdd === 0) continue;
        addedQuantity += quantityToAdd;
        if (index >= 0) {
          next[index] = { ...next[index], quantity: currentQuantity + quantityToAdd };
        } else {
          next.push({ productId: basketItem.productId, quantity: quantityToAdd });
        }
      }
      return addedQuantity > 0 ? next : previous;
    });

    return { addedQuantity, unavailableItemNames: [...new Set(unavailableItemNames)] };
  }, [mutateItems, productsById]);

  const removeLine = useCallback((productId: string) => {
    mutateItems((previous) => previous.filter((item) => item.productId !== productId));
  }, [mutateItems]);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    const product = productsById.get(productId);
    const currentQuantity = itemsRef.current.find((item) => item.productId === productId)?.quantity ?? 0;
    let nextQuantity = Math.floor(quantity);
    if (!Number.isFinite(nextQuantity)) return;
    if (nextQuantity <= 0) {
      mutateItems((previous) => previous.filter((item) => item.productId !== productId));
      return;
    }
    if (!product?.inStock || product.stockQuantity === 0) return;

    const maximum = maxQuantity(product);
    if (nextQuantity > currentQuantity && nextQuantity > maximum) return;
    if (nextQuantity < currentQuantity && nextQuantity > maximum) nextQuantity = maximum;
    if (nextQuantity <= 0) return;

    mutateItems((previous) => previous.map((item) => item.productId === productId
      ? { ...item, quantity: nextQuantity }
      : item));
  }, [mutateItems, productsById]);

  const clearCart = useCallback(() => {
    if (currentUserId && (!accountReady || loadState?.status !== 'ready')) {
      setError(loadState?.userId === currentUserId && loadState.status === 'error'
        ? 'Your saved cart could not be synchronized. Retry before changing it.'
        : 'Your saved cart is still synchronizing. Retry before changing it.');
      return;
    }
    if (accountReady && currentUserId) {
      updateAccountCart(currentUserId, []);
      itemsRef.current = [];
      scheduleWrite(currentUserId, CLEAR_PENDING_WRITES, null);
      return;
    }
    itemsRef.current = [];
    updateGuestItems([]);
  }, [accountReady, currentUserId, loadState?.status, loadState?.userId, scheduleWrite, setError, updateAccountCart, updateGuestItems]);

  const retry = useCallback(async () => {
    if (currentUserId && accountReady && loadState?.status !== 'error') {
      await retryWrites();
      return;
    }
    setRetryVersion((version) => version + 1);
  }, [accountReady, currentUserId, loadState?.status, retryWrites]);

  const synchronizeCartFromDatabase = useCallback(async () => {
    if (!currentUserId) throw new Error('Sign in before synchronizing your cart.');
    if (isAuthLoading || !accountReady || loadState?.status !== 'ready') {
      throw new Error('Your saved cart is not ready yet. Retry cart synchronization and try again.');
    }

    const userId = currentUserId;
    let savedItems: Awaited<ReturnType<typeof loadSavedCart>> = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await retryWrites();
      if (activeUserId.current !== userId) {
        throw new Error('Your account changed. Refresh checkout before continuing.');
      }

      savedItems = await loadSavedCart(userId);
      if (activeUserId.current !== userId) {
        throw new Error('Your account changed. Refresh checkout before continuing.');
      }
      if ((pendingWrites.current.get(userId)?.size ?? 0) === 0) break;
    }

    if ((pendingWrites.current.get(userId)?.size ?? 0) > 0) {
      throw new Error('Your cart is still changing. Wait for synchronization and try again.');
    }

    const next = savedItems.map(({ productId, quantity }) => ({ productId, quantity }));
    itemsRef.current = next;
    updateAccountCart(userId, next);
    setError(null);
    return next;
  }, [
    accountReady,
    currentUserId,
    isAuthLoading,
    loadState?.status,
    retryWrites,
    updateAccountCart,
  ]);

  const { lines, count, subtotal, savings, total } = useMemo(() => {
    const cartLines: CartLine[] = [];
    let subtotal = 0;
    let original = 0;
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    for (const item of items) {
      const product = productsById.get(item.productId);
      if (!product) continue;
      cartLines.push({ productId: item.productId, quantity: item.quantity, product });
      subtotal += product.price * item.quantity;
      original += product.originalPrice * item.quantity;
    }
    return { lines: cartLines, count, subtotal, savings: original - subtotal, total: subtotal };
  }, [items, productsById]);

  const isInCart = useCallback(
    (productId: string) => items.some((item) => item.productId === productId),
    [items],
  );

  const value = useMemo(
    () => ({
      cartItems: items,
      lines,
      count,
      subtotal,
      savings,
      total,
      isLoading,
      isSaving,
      error,
      notice,
      retry,
      synchronizeCartFromDatabase,
      addToCart,
      removeLine,
      setQuantity,
      clearCart,
      isInCart,
      addBasketToCart,
    }),
    [
      items, lines, count, subtotal, savings, total, isLoading, isSaving, error, notice, retry,
      synchronizeCartFromDatabase, addToCart,
      removeLine, setQuantity, clearCart, isInCart, addBasketToCart,
    ],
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
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  notice: string | null;
  retry: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { productsById } = useCatalog();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [guestIds, setGuestIds] = useState<string[]>([]);
  const guestIdsRef = useRef(guestIds);
  const [accountWishlist, setAccountWishlist] = useState<{ userId: string; ids: string[] } | null>(null);
  const accountWishlistRef = useRef<{ userId: string; ids: string[] } | null>(null);
  const [loadState, setLoadState] = useState<LoadState>(null);
  const [retryVersion, setRetryVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const pendingWrites = useRef(new Map<string, Map<string, number | null>>());
  const queueByUser = useRef(new Map<string, Promise<void>>());
  const mergeRunsByUser = useRef(new Map<string, Promise<void>>());
  const currentUserId = user?.id ?? null;
  const activeUserId = useRef(currentUserId);
  activeUserId.current = currentUserId;
  const loadGeneration = useRef(0);
  const observedUserId = useRef<string | null>(null);
  const accountReady = Boolean(
    currentUserId
    && accountWishlist?.userId === currentUserId
    && loadState?.userId === currentUserId
    && loadState.status !== 'loading',
  );
  const ids = useMemo(
    () => accountReady ? accountWishlist?.ids ?? [] : guestIds,
    [accountReady, accountWishlist?.ids, guestIds],
  );
  const isLoading = isAuthLoading
    || Boolean(currentUserId && (
      loadState?.userId !== currentUserId || loadState.status !== 'ready'
    ));

  const updateGuestIds = useCallback((next: string[]) => {
    guestIdsRef.current = next;
    setGuestIds(next);
  }, []);

  const updateAccountWishlist = useCallback((userId: string, next: string[]) => {
    const scopedWishlist = { userId, ids: next };
    accountWishlistRef.current = scopedWishlist;
    setAccountWishlist(scopedWishlist);
  }, []);

  const saveItem = useCallback((userId: string, productId: string, quantity: number | null) =>
    quantity === null
      ? removeSavedWishlistItem(userId, productId)
      : upsertSavedWishlistItem(userId, productId), []);

  const { schedule: scheduleWrite, retry: retryWrites } = useWriteQueue(
    currentUserId,
    pendingWrites,
    queueByUser,
    setIsSaving,
    setError,
    saveItem,
  );

  useEffect(() => {
    if (isAuthLoading) return;
    const previousUserId = observedUserId.current;
    if (previousUserId && previousUserId !== currentUserId) {
      const previousQueue = queueByUser.current.get(previousUserId);
      if (previousQueue) {
        void previousQueue.finally(() => {
          if (queueByUser.current.get(previousUserId) === previousQueue) {
            queueByUser.current.delete(previousUserId);
          }
        });
      }
    }
    observedUserId.current = currentUserId;
    if (!currentUserId) {
      accountWishlistRef.current = null;
      setAccountWishlist(null);
      setLoadState(null);
      setError(null);
      setNotice(null);
      return;
    }

    const userId = currentUserId;
    if (accountWishlistRef.current && accountWishlistRef.current.userId !== userId) {
      accountWishlistRef.current = null;
      setAccountWishlist(null);
    }
    let cancelled = false;
    setError(null);
    setNotice(null);
    setLoadState({ userId, status: 'loading' });
    const generation = ++loadGeneration.current;
    const isCurrentRun = () =>
      !cancelled
      && loadGeneration.current === generation
      && activeUserId.current === userId;

    const loadAndMerge = async () => {
      const mergedIds = new Set<string>();
      let mergedGuestItemCount = 0;
      let loadedSavedIds = false;
      try {
        await queueByUser.current.get(userId);
        if (!isCurrentRun()) return;
        await retryWrites();
        if (!isCurrentRun()) return;
        const savedIds = await loadSavedWishlist(userId);
        if (!isCurrentRun()) return;
        loadedSavedIds = true;
        savedIds.forEach((id) => mergedIds.add(id));

        for (const guestId of [...guestIdsRef.current]) {
          if (!isCurrentRun()) return;
          if (!productsById.has(guestId)) continue;
          await upsertSavedWishlistItem(userId, guestId);
          if (!isCurrentRun()) return;
          mergedGuestItemCount += 1;
          mergedIds.add(guestId);
          updateGuestIds(guestIdsRef.current.filter((id) => id !== guestId));
        }

        if (isCurrentRun()) {
          updateAccountWishlist(userId, [...mergedIds]);
          setLoadState({ userId, status: 'ready' });
          if (guestIdsRef.current.length > 0) {
            setNotice('Some guest wishlist items are not currently in the published catalogue. They remain in guest state on this device.');
          } else if (mergedGuestItemCount > 0) {
            setNotice('Your guest wishlist was merged with your saved wishlist.');
          } else if (savedIds.length > 0) {
            setNotice('Your saved wishlist is ready.');
          }
        }
      } catch (cause: unknown) {
        if (isCurrentRun()) {
          if (loadedSavedIds) {
            updateAccountWishlist(userId, [...mergedIds]);
            if (guestIdsRef.current.length > 0) {
              setNotice('Some guest wishlist items could not be synchronized and remain in guest state on this device.');
            }
          }
          setLoadState({ userId, status: 'error' });
          setError(cause instanceof Error ? cause.message : 'Unable to synchronize your wishlist.');
        }
      }
    };

    void enqueueAccountRun(mergeRunsByUser, userId, async () => {
      if (isCurrentRun()) await loadAndMerge();
    }).catch((cause: unknown) => {
      if (!isCurrentRun()) return;
      setLoadState({ userId, status: 'error' });
      setError(cause instanceof Error ? cause.message : 'Unable to synchronize your wishlist.');
    });
    return () => { cancelled = true; };
  }, [currentUserId, isAuthLoading, productsById, retryVersion, retryWrites, updateAccountWishlist, updateGuestIds]);

  const toggle = useCallback((productId: string) => {
    if (currentUserId && (!accountReady || loadState?.status !== 'ready')) {
      setError(loadState?.userId === currentUserId && loadState.status === 'error'
        ? 'Your saved wishlist could not be synchronized. Retry before changing it.'
        : 'Your saved wishlist is still synchronizing. Retry before changing it.');
      return;
    }

    const previousIds = accountReady && currentUserId
      ? accountWishlistRef.current?.ids ?? []
      : guestIdsRef.current;
    const removing = previousIds.includes(productId);
    if (!productsById.has(productId) && !removing) return;
    const next = removing
      ? previousIds.filter((id) => id !== productId)
      : [...previousIds, productId];

    if (accountReady && currentUserId) {
      updateAccountWishlist(currentUserId, next);
      scheduleWrite(currentUserId, productId, removing ? null : 1);
    } else {
      updateGuestIds(next);
    }
  }, [
    accountReady, currentUserId, loadState?.status, loadState?.userId, productsById, scheduleWrite, setError,
    updateAccountWishlist, updateGuestIds,
  ]);

  const retry = useCallback(async () => {
    if (currentUserId && accountReady && loadState?.status !== 'error') {
      await retryWrites();
      return;
    }
    setRetryVersion((version) => version + 1);
  }, [accountReady, currentUserId, loadState?.status, retryWrites]);

  const isWishlisted = useCallback((productId: string) => ids.includes(productId), [ids]);
  const value = useMemo(
    () => ({
      ids,
      toggle,
      isWishlisted,
      count: ids.length,
      isLoading,
      isSaving,
      error,
      notice,
      retry,
    }),
    [ids, toggle, isWishlisted, isLoading, isSaving, error, notice, retry],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
