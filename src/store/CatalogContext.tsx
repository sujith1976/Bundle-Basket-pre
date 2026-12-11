import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { CatalogData } from '@/services/catalogService';
import { loadCatalogData, refreshCatalogData } from '@/services/catalogService';
import type { Category, Product, Purpose, SmartBasket, Vendor } from '@/types';

type CatalogStatus = 'loading' | 'ready' | 'error';

interface CatalogContextValue extends CatalogData {
  categoriesById: ReadonlyMap<string, Category>;
  purposesById: ReadonlyMap<string, Purpose>;
  productsById: ReadonlyMap<string, Product>;
  vendorsById: ReadonlyMap<string, Vendor>;
  smartBasketsById: ReadonlyMap<string, SmartBasket>;
  status: CatalogStatus;
  error: string | null;
  retry: () => Promise<void>;
}

const emptyCatalog: CatalogData = {
  categories: [],
  purposes: [],
  vendors: [],
  products: [],
  smartBaskets: [],
};

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<CatalogData>(emptyCatalog);
  const [status, setStatus] = useState<CatalogStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    setStatus('loading');
    setError(null);

    try {
      const data = refresh ? await refreshCatalogData() : await loadCatalogData();
      setCatalog(data);
      setStatus('ready');
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'An unexpected catalogue error occurred.');
      setStatus('error');
    }
  }, []);

  const retry = useCallback(() => load(true), [load]);

  useEffect(() => {
    void load();
  }, [load]);

  const value = useMemo<CatalogContextValue>(
    () => ({
      ...catalog,
      categoriesById: new Map(catalog.categories.map((category) => [category.id, category])),
      purposesById: new Map(catalog.purposes.map((purpose) => [purpose.id, purpose])),
      productsById: new Map(catalog.products.map((product) => [product.id, product])),
      vendorsById: new Map(catalog.vendors.map((vendor) => [vendor.id, vendor])),
      smartBasketsById: new Map(catalog.smartBaskets.map((basket) => [basket.id, basket])),
      status,
      error,
      retry,
    }),
    [catalog, status, error, retry],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error('useCatalog must be used within CatalogProvider');
  return context;
}
