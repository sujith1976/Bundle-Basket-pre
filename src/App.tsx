import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CartProvider, WishlistProvider } from '@/store/ShopContext';
import { CatalogProvider, useCatalog } from '@/store/CatalogContext';
import { AuthProvider } from '@/store/AuthContext';
import { CatalogBoundary } from '@/components/CatalogBoundary';
import { Layout } from '@/components/Layout';
import { Homepage } from '@/pages/Homepage';
import {
  ShopAllPage,
  CategoryPage,
  PurposePage,
  CategoriesPage,
  PurposesPage,
  ProductBrowser,
} from '@/pages/Browse';
import { SmartBasketsPage, BasketDetailPage } from '@/pages/Baskets';
import { ProductDetailPage } from '@/pages/ProductDetail';
import { CartPage } from '@/pages/Cart';
import { AuthPage, VendorRegistrationPage, WishlistPage } from '@/pages/Account';
import { StaticPage, NotFoundPage } from '@/pages/Static';

export default function App() {
  return (
    <AuthProvider>
      <CatalogProvider>
        <CartProvider>
          <WishlistProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<CatalogBoundary><Homepage /></CatalogBoundary>} />
                  <Route path="/shop" element={<CatalogBoundary><ShopAllPage /></CatalogBoundary>} />
                  <Route path="/categories" element={<CatalogBoundary><CategoriesPage /></CatalogBoundary>} />
                  <Route path="/category/:categoryId" element={<CatalogBoundary><CategoryPage /></CatalogBoundary>} />
                  <Route path="/purposes" element={<CatalogBoundary><PurposesPage /></CatalogBoundary>} />
                  <Route path="/purpose/:purposeId" element={<CatalogBoundary><PurposePage /></CatalogBoundary>} />
                  <Route path="/baskets" element={<CatalogBoundary><SmartBasketsPage /></CatalogBoundary>} />
                  <Route path="/basket/:basketId" element={<CatalogBoundary><BasketDetailPage /></CatalogBoundary>} />
                  <Route path="/collection/weekly-essentials" element={<CatalogBoundary><WeeklyEssentials /></CatalogBoundary>} />
                  <Route path="/collection/festivals" element={<CatalogBoundary><Festivals /></CatalogBoundary>} />
                  <Route path="/product/:productId" element={<CatalogBoundary><ProductDetailPage /></CatalogBoundary>} />
                  <Route path="/cart" element={<CatalogBoundary><CartPage /></CatalogBoundary>} />
                  <Route path="/wishlist" element={<CatalogBoundary><WishlistPage /></CatalogBoundary>} />
                  <Route path="/login" element={<AuthPage mode="login" />} />
                  <Route path="/signup" element={<AuthPage mode="signup" />} />
                  <Route path="/vendor" element={<VendorRegistrationPage />} />
                  <Route path="/about" element={<StaticPage slug="about" />} />
                  <Route path="/contact" element={<StaticPage slug="contact" />} />
                  <Route path="/help" element={<StaticPage slug="help" />} />
                  <Route path="/privacy" element={<StaticPage slug="privacy" />} />
                  <Route path="/terms" element={<StaticPage slug="terms" />} />
                  <Route path="/account" element={<AuthPage mode="login" />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </WishlistProvider>
        </CartProvider>
      </CatalogProvider>
    </AuthProvider>
  );
}

function WeeklyEssentials() {
  const { products } = useCatalog();

  return (
    <ProductBrowser
      heading="Weekly Essentials"
      subtitle="Fresh produce and pantry staples to restock once, eat all week."
      source={products.filter((product) => product.weeklyEssential)}
    />
  );
}

function Festivals() {
  const { products } = useCatalog();

  return (
    <ProductBrowser
      heading="Festival Collections"
      subtitle="Diyas, lights, rangoli and decor for every celebration on the calendar."
      source={products.filter((product) => product.festival)}
    />
  );
}
