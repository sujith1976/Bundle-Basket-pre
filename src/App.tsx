import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CartProvider, WishlistProvider } from '@/store/ShopContext';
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
import { products } from '@/data/catalog';

export default function App() {
  return (
    <CartProvider>
      <WishlistProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Homepage />} />
              <Route path="/shop" element={<ShopAllPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/category/:categoryId" element={<CategoryPage />} />
              <Route path="/purposes" element={<PurposesPage />} />
              <Route path="/purpose/:purposeId" element={<PurposePage />} />
              <Route path="/baskets" element={<SmartBasketsPage />} />
              <Route path="/basket/:basketId" element={<BasketDetailPage />} />
              <Route path="/collection/weekly-essentials" element={<WeeklyEssentials />} />
              <Route path="/collection/festivals" element={<Festivals />} />
              <Route path="/product/:productId" element={<ProductDetailPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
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
  );
}

function WeeklyEssentials() {
  return (
    <ProductBrowser
      heading="Weekly Essentials"
      subtitle="Fresh produce and pantry staples to restock once, eat all week."
      source={products.filter((p) => p.weeklyEssential)}
    />
  );
}

function Festivals() {
  return (
    <ProductBrowser
      heading="Festival Collections"
      subtitle="Diyas, lights, rangoli and decor for every celebration on the calendar."
      source={products.filter((p) => p.festival)}
    />
  );
}
