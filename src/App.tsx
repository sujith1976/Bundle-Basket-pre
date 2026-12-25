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
import { OrdersPage } from '@/pages/Orders';
import { CheckoutPage } from '@/pages/Checkout';
import { OrderConfirmationPage } from '@/pages/OrderConfirmation';
import { AuthPage, VendorRegistrationPage, WishlistPage } from '@/pages/Account';
import { StaticPage, NotFoundPage } from '@/pages/Static';
import { VendorAccessBoundary } from '@/components/VendorWorkspace';
import { VendorDashboardPage } from '@/pages/VendorDashboard';
import { VendorProductsPage } from '@/pages/VendorProducts';
import { VendorProductEditorPage } from '@/pages/VendorProductEditor';
import { VendorOrdersPage, VendorOrderDetailPage } from '@/pages/VendorOrders';
import { AdminAccessBoundary } from '@/components/AdminWorkspace';
import {
  AdminDashboardPage,
  AdminProductDetailPage,
  AdminProductReviewsPage,
  AdminVendorApplicationsPage,
  AdminVendorsPage,
} from '@/pages/AdminPages';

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
                  <Route path="/orders" element={<OrdersPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
                  <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
                  <Route path="/wishlist" element={<CatalogBoundary><WishlistPage /></CatalogBoundary>} />
                  <Route path="/login" element={<AuthPage mode="login" />} />
                  <Route path="/signup" element={<AuthPage mode="signup" />} />
                  <Route path="/vendor" element={<VendorRegistrationPage />} />
                  <Route path="/vendor/dashboard" element={<VendorAccessBoundary><VendorDashboardPage /></VendorAccessBoundary>} />
                  <Route path="/vendor/products" element={<VendorAccessBoundary><VendorProductsPage /></VendorAccessBoundary>} />
                  <Route path="/vendor/products/new" element={<VendorAccessBoundary><VendorProductEditorPage /></VendorAccessBoundary>} />
                  <Route path="/vendor/products/:productId" element={<VendorAccessBoundary><VendorProductEditorPage /></VendorAccessBoundary>} />
                  <Route path="/vendor/orders" element={<VendorAccessBoundary><VendorOrdersPage /></VendorAccessBoundary>} />
                  <Route path="/vendor/orders/:orderId" element={<VendorAccessBoundary><VendorOrderDetailPage /></VendorAccessBoundary>} />
                  <Route element={<AdminAccessBoundary />}>
                    <Route path="/admin" element={<AdminDashboardPage />} />
                    <Route path="/admin/vendors" element={<AdminVendorsPage />} />
                    <Route path="/admin/vendor-applications" element={<AdminVendorApplicationsPage />} />
                    <Route path="/admin/products" element={<AdminProductReviewsPage />} />
                    <Route path="/admin/products/:productId" element={<AdminProductDetailPage />} />
                  </Route>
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
