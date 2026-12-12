import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Outlet, Navigate } from 'react-router-dom';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { ScrollToTop } from './components/common/ScrollToTop';
import { HomePage } from './pages/HomePage';
import { AlertTriangle } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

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

  const [showConstructionNotice, setShowConstructionNotice] = React.useState(
    () =>
      !isAdminSubdomain &&
      !['/order', '/online-order', '/rider', '/qr-codes', '/login', '/owner-portal'].includes(
        window.location.pathname
      )
  );
  const prefersReducedMotion = useReducedMotion();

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
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
      <AnimatePresence>
        {showConstructionNotice && (
          <motion.div
            key="construction-notice-overlay"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.3 }}
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="construction-notice-title"
              aria-describedby="construction-notice-description"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 280, damping: 25 }
              }
              className="w-full max-w-md rounded-2xl border border-[#D5C7A6] bg-[#F3ECD9] p-6 text-center shadow-2xl sm:p-8"
            >
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.75, rotate: -8 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { delay: 0.12, duration: 0.35, ease: 'easeOut' }
                }
              >
                <AlertTriangle className="mx-auto mb-4 h-8 w-8 text-[#C5A880]" aria-hidden="true" />
              </motion.div>
              <h2 id="construction-notice-title" className="font-serif text-2xl text-[#26352B]">
                Under Construction
              </h2>
              <p id="construction-notice-description" className="mt-3 text-sm leading-relaxed text-[#465347]">
                This website is still being prepared. Some pages or features may be incomplete.
              </p>
              <button
                type="button"
                onClick={() => setShowConstructionNotice(false)}
                className="mt-6 rounded-full border border-[#8E6C3C]/60 px-5 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#26352B] transition-colors hover:bg-white/5"
              >
                Continue to site
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </BrowserRouter>
  );
};

export default App;

