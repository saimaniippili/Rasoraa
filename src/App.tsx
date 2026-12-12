import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Outlet, Navigate } from 'react-router-dom';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { ScrollToTop } from './components/common/ScrollToTop';
import { HomePage } from './pages/HomePage';

const MenuPage = lazy(() => import('./pages/MenuPage').then((m) => ({ default: m.MenuPage })));
const StoryPage = lazy(() => import('./pages/StoryPage').then((m) => ({ default: m.StoryPage })));
const ReservationsPage = lazy(() => import('./pages/ReservationsPage').then((m) => ({ default: m.ReservationsPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const QRMenuOrderPage = lazy(() => import('./pages/QRMenuOrderPage').then((m) => ({ default: m.QRMenuOrderPage })));
const OnlineOrderPage = lazy(() => import('./features/online-ordering/OnlineOrderPage').then((m) => ({ default: m.OnlineOrderPage })));
const RiderPwaPage = lazy(() => import('./features/online-ordering/RiderPwaPage').then((m) => ({ default: m.RiderPwaPage })));
const TableQrCodesPage = lazy(() => import('./pages/TableQrCodesPage').then((m) => ({ default: m.TableQrCodesPage })));
const StaffPage = lazy(() => import('./pages/StaffPage').then((m) => ({ default: m.StaffPage })));
const OffersPage = lazy(() => import('./pages/OffersPage').then((m) => ({ default: m.OffersPage })));

const RouteFallback: React.FC = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#e4d9bc] text-[#26352b]">
    <p className="font-serif text-lg tracking-wide">Loading RASORAA…</p>
  </div>
);

const InnerPageLayout: React.FC = () => {
  return (
    <div className="flex flex-col min-h-screen bg-canvas text-ink antialiased">
      <Navbar />
      <div className="flex-1">
        <Outlet />
      </div>
      <Footer />
    </div>
  );
};

export const App: React.FC = () => {
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isAdminSubdomain = hostname.startsWith('admin.');

  // Dedicated separate Owner Admin site when accessed via admin.<domain>
  if (isAdminSubdomain) {
    return (
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="*" element={<StaffPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    );
  }

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
        {/* Editorial Home Experience with native bespoke header & footer */}
        <Route path="/" element={<HomePage />} />
        <Route path="/order" element={<QRMenuOrderPage />} />
        <Route path="/online-order" element={<OnlineOrderPage />} />
        <Route path="/rider" element={<RiderPwaPage />} />
        <Route path="/qr-codes" element={<TableQrCodesPage />} />
        <Route path="/owner-portal" element={<StaffPage />} />

        {/* 5-Step Dedicated Table Reservation Suite */}
        <Route path="/reservations" element={<ReservationsPage />} />
        <Route path="/contact" element={<Navigate to="/#contact" replace />} />

        {/* Inner Detailed Pages with standard luxury layout */}
        <Route element={<InnerPageLayout />}>
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/story" element={<StoryPage />} />
          <Route path="/offers" element={<OffersPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;

