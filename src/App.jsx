import { lazy, Suspense, useEffect } from 'react';
import { trackPageView } from './utils/analytics';
import { retryDynamicImport } from './utils/navResilience';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { CartProvider } from './context/CartContext';
import { ThemeProvider } from './context/ThemeContext';
import { SettingsProvider } from './context/SettingsContext';
import { getAnalysisRoute } from './utils/adminAnalysisTabs';

import Layout from './components/Layout';
import Toast from './components/Toast';
import MergeDataModal from './components/MergeDataModal';
import ProfileSetupModal from './components/ProfileSetupModal';
import LoginPopup from './components/LoginPopup';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import ScrollToTop from './components/ScrollToTop';
import AppLifecycle from './components/AppLifecycle';
import VisitorTracker from './components/VisitorTracker';

function lazyWithRetry(importer) {
  return lazy(() => retryDynamicImport(importer));
}

// Lazy-load page components so only the home page is fetched on first visit
import HomePage from './pages/HomePage';
const ShopPage = lazyWithRetry(() => import('./pages/ShopPage'));
const CartPage = lazyWithRetry(() => import('./pages/CartPage'));
const WishlistPage = lazyWithRetry(() => import('./pages/WishlistPage'));
const AccountPage = lazyWithRetry(() => import('./pages/AccountPage'));
const AdminHome = lazyWithRetry(() => import('./pages/AdminHome'));
const AdminDashboard = lazyWithRetry(() => import('./pages/AdminDashboard'));
const AdminUsersPage = lazyWithRetry(() => import('./pages/AdminUsersPage'));
const AdminAnalysisPage = lazyWithRetry(() => import('./pages/AdminAnalysisPage'));
const FAQPage = lazyWithRetry(() => import('./pages/FAQPage'));
const PoliciesPage = lazyWithRetry(() => import('./pages/PoliciesPage'));
const ContactPage = lazyWithRetry(() => import('./pages/ContactPage'));
const AboutPage = lazyWithRetry(() => import('./pages/AboutPage'));
const ReviewsPage = lazyWithRetry(() => import('./pages/ReviewsPage'));
const OrderPage = lazyWithRetry(() => import('./pages/OrderPage'));
const AdminOrdersPage = lazyWithRetry(() => import('./pages/AdminOrdersPage'));
const AdminCheckoutTrackingPage = lazyWithRetry(() => import('./pages/AdminCheckoutTrackingPage'));
const AdminSiteTrackingPage = lazyWithRetry(() => import('./pages/AdminSiteTrackingPage'));
const AdminCreateOrderPage = lazyWithRetry(() => import('./pages/AdminCreateOrderPage'));
const UserOrdersPage = lazyWithRetry(() => import('./pages/UserOrdersPage'));
const AdminLimitedPage = lazyWithRetry(() => import('./pages/AdminLimitedPage'));
const AdminExportPage = lazyWithRetry(() => import('./pages/AdminExportPage'));
const AdminSettingsPage = lazyWithRetry(() => import('./pages/AdminSettingsPage'));
const AdminPlantTesterPage = lazyWithRetry(() => import('./pages/AdminPlantTesterPage'));

const NotFoundPage = lazyWithRetry(() => import('./pages/NotFoundPage'));
const ProductPage = lazyWithRetry(() => import('./pages/ProductPage'));
const InstaReviewsPage = lazyWithRetry(() => import('./pages/InstaReviewsPage'));
const GuidesPage = lazyWithRetry(() => import('./pages/GuidesPage'));
const ContentHubPage = lazyWithRetry(() => import('./pages/ContentHubPage'));
const ProductModalWrapper = lazyWithRetry(() => import('./components/ProductModalWrapper'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[40vh]">
      <div className="w-8 h-8 rounded-full border-2 border-[var(--color-forest)] border-t-transparent animate-spin" />
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  useEffect(() => {
    trackPageView(location.pathname + location.search);
  }, [location.pathname, location.search]);
  const backgroundLocation = location.state?.backgroundLocation;
  const routeResetKey = `${(backgroundLocation || location).pathname}${(backgroundLocation || location).search}`;
  const modalResetKey = `${location.pathname}${location.search}`;

  return (
    <>
      <ErrorBoundary scope="route" resetKey={routeResetKey}>
        <Suspense fallback={<PageLoader />}>
          <Routes location={backgroundLocation || location}>
          {/* Standard Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/index.html" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/shop.html" element={<ShopPage />} />
          <Route path="/category/:categoryName" element={<ShopPage />} />
          <Route path="/plant/:productId" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/cart.html" element={<CartPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/wishlist.html" element={<WishlistPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/account.html" element={<AccountPage />} />
          <Route 
            path="/orders" 
            element={
              <ProtectedRoute>
                <UserOrdersPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/orders.html" 
            element={
              <ProtectedRoute>
                <UserOrdersPage />
              </ProtectedRoute>
            } 
          />
          <Route path="/faq" element={<FAQPage />} />
          <Route path="/faq.html" element={<FAQPage />} />
          <Route path="/policies" element={<PoliciesPage />} />
          <Route path="/policies.html" element={<PoliciesPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/contact.html" element={<ContactPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/about.html" element={<AboutPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/reviews.html" element={<ReviewsPage />} />
          <Route path="/insta-reviews" element={<InstaReviewsPage />} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path="/guides.html" element={<GuidesPage />} />
          <Route path="/guides/:hubSlug" element={<ContentHubPage />} />
          <Route path="/order/:orderId" element={<OrderPage />} />
          <Route 
            path="/admin" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminHome />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin.html" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminHome />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/users" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminUsersPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/users.html" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminUsersPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/orders" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminOrdersPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/orders.html" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminOrdersPage />
              </ProtectedRoute>
            } 
          />
          <Route
            path="/admin/checkout-attempts"
            element={
              <ProtectedRoute requireAdmin>
                <AdminCheckoutTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/checkout-attempts.html"
            element={
              <ProtectedRoute requireAdmin>
                <AdminCheckoutTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/site-tracking"
            element={
              <ProtectedRoute requireAdmin>
                <AdminSiteTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/site-tracking.html"
            element={
              <ProtectedRoute requireAdmin>
                <AdminSiteTrackingPage />
              </ProtectedRoute>
            }
          />
          <Route 
            path="/admin/orders/new" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminCreateOrderPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/orders/new.html" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminCreateOrderPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/products" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/products.html" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/limited" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminLimitedPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/limited.html" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminLimitedPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/export" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminExportPage />
              </ProtectedRoute>
            } 
          />
          <Route
            path="/admin/export.html"
            element={
              <ProtectedRoute requireAdmin>
                <AdminExportPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analysis"
            element={
              <ProtectedRoute requireAdmin>
                <AdminAnalysisPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analysis.html"
            element={
              <ProtectedRoute requireAdmin>
                <AdminAnalysisPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/plant-analysis"
            element={
              <ProtectedRoute requireAdmin>
                <Navigate to={getAnalysisRoute('plants')} replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/plant-analysis.html"
            element={
              <ProtectedRoute requireAdmin>
                <Navigate to={getAnalysisRoute('plants')} replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/order-analysis"
            element={
              <ProtectedRoute requireAdmin>
                <Navigate to={getAnalysisRoute('orders')} replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/order-analysis.html"
            element={
              <ProtectedRoute requireAdmin>
                <Navigate to={getAnalysisRoute('orders')} replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/plant-tester"
            element={
              <ProtectedRoute requireAdmin>
                <AdminPlantTesterPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin/settings" 
            element={
              <ProtectedRoute requireAdmin>
                <AdminSettingsPage />
              </ProtectedRoute>
            } 
          />
          {/* 404 Catch-all */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>
      </ErrorBoundary>

      {/* Render the modal OVER the background route if backgroundLocation is present */}
      {backgroundLocation && (
        <ErrorBoundary scope="modal" resetKey={modalResetKey}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/plant/:productId" element={<ProductModalWrapper />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      )}
    </>
  );
}

function App() {
  return (
    <ErrorBoundary>
    <BrowserRouter>
      <AppLifecycle />
      <VisitorTracker />
      <ScrollToTop />
      <ThemeProvider>
        <SettingsProvider>
        <AuthProvider>
          <ToastProvider>
            <CartProvider>
              <Layout>
                <AppRoutes />
              </Layout>
              <Toast />
              <MergeDataModal />
              <ProfileSetupModal />
              <LoginPopup />
            </CartProvider>
          </ToastProvider>
        </AuthProvider>
        </SettingsProvider>
      </ThemeProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
