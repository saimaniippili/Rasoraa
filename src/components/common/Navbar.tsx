import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Phone, Calendar, ChevronRight, ShoppingBag } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../../config/restaurant.config';
import { Button } from './Button';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

export const Navbar: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleNavClick = (path: string) => {
    setIsMobileMenuOpen(false);
    if (path === '/') {
      if (location.pathname === '/' && !location.hash) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        navigate('/');
      }
      return;
    }
    const [targetPath, hash] = path.split('#');
    if (hash && location.pathname === (targetPath || '/')) {
      navigate(path);
      window.setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }
    navigate(path);
  };

  const isHome = location.pathname === '/';

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 25);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'About Us', path: '/#about' },
    { name: 'Menu', path: '/#menu' },
    { name: 'Gallery', path: '/#gallery' },
    { name: 'Offers & Groups', path: '/offers' },
    { name: 'Contact', path: '/#contact' },
  ];

  const isNavSolid = isScrolled || !isHome;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 transition-all duration-300">
      {/* Main Navigation Bar */}
      <nav
        className={cn(
          'transition-all duration-300',
          isNavSolid
            ? 'bg-[#e4d9bc]/95 backdrop-blur-md shadow-sm border-b border-[#c5a880]/50 py-3'
            : 'bg-[#e4d9bc]/95 border-b border-[#c5a880]/50 py-3'
        )}
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Logo Anchor */}
            <Link
              to="/"
              className="flex items-center focus:outline-none group pr-2 sm:pr-5 xl:pr-7 sm:border-r border-[#C5A880]/30 shrink-0"
              aria-label="RASORAA Homepage"
            >
              <div
                className={cn(
                  'rounded-lg p-1 sm:p-1.5 transition-all duration-300 flex items-center bg-transparent border border-transparent shadow-none'
                )}
              >
                <img
                  src={RESTAURANT_CONFIG.brand.logoUrl}
                  alt={RESTAURANT_CONFIG.brand.name}
                  className="h-9 sm:h-11 md:h-12 w-auto object-contain transition-transform group-hover:scale-[1.02]"
                />
              </div>
              <span className="hidden sm:ml-3 sm:flex flex-col leading-tight">
                <span className="font-serif text-base sm:text-xl tracking-[0.14em] sm:tracking-[0.16em] text-[#26352B]">{RESTAURANT_CONFIG.brand.name}</span>
                <span className="mt-0.5 sm:mt-1 text-[7px] sm:text-[8px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.18em] text-[#8E6C3C]">Authentic Multi Cuisine Veg Restaurant</span>
              </span>
            </Link>

            {/* Desktop Navigation Links */}
            <div className="hidden lg:flex items-center gap-5 xl:gap-7 px-5 xl:px-7 border-r border-[#C5A880]/30">
              {navLinks.map((link) => {
                const isActive = link.path === '/' ? location.pathname === '/' && !location.hash : link.path.includes('#') ? location.pathname + location.hash === link.path : location.pathname === link.path;
                return (
                  <Link
                    key={link.name}
                    to={link.path}
                    className={cn(
                      'relative text-sm font-sans font-semibold tracking-wide transition-colors py-1',
                      isNavSolid
                        ? isActive
                          ? 'text-[#1B512D] font-bold'
                          : 'text-[#26352B] hover:text-[#1B512D]'
                        : isActive
                          ? 'text-[#1B512D] font-bold'
                          : 'text-[#26352B] hover:text-[#1B512D]'
                    )}
                  >
                    {link.name}
                    {isActive && (
                      <motion.span
                        layoutId="activeNavIndicator"
                        className={cn(
                          'absolute -bottom-1 left-0 right-0 h-[2.5px] rounded-full',
                          isNavSolid ? 'bg-forest' : 'bg-forest'
                        )}
                        transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                      />
                    )}
                  </Link>
                );
              })}
            </div>

            {/* Right Action CTAs */}
            <div className="hidden sm:flex items-center space-x-3.5">
              <Link to="/online-order" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#174f31] transition-colors hover:bg-black/5" aria-label="Order online">
                <ShoppingBag className="h-4 w-4" /><span>Order Online</span>
              </Link>
              <Link
                to="/login?method=otp"
                className={cn(
                  'flex items-center space-x-1.5 text-xs font-sans font-semibold px-3 py-2 rounded-lg transition-colors',
                  isNavSolid
                    ? 'text-[#26352B] hover:text-[#1B512D] hover:bg-black/5'
                    : 'text-[#26352B] hover:text-[#1B512D] hover:bg-black/5'
                )}
                aria-label="Phone Sign In"
              >
                <Phone className="w-4 h-4" />
                <span className="hidden md:inline">Sign In</span>
              </Link>

              <Link to="/#reserve">
                <Button
                  variant="primary"
                  size="sm"
                  icon={Calendar}
                  iconPosition="left"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white shadow"
                >
                  Reserve Table
                </Button>
              </Link>
            </div>

            {/* Mobile Actions */}
            <div className="flex lg:hidden items-center space-x-1.5 sm:space-x-2">
              <button
                type="button"
                onClick={() => handleNavClick('/online-order')}
                className="sm:hidden inline-flex items-center gap-1 rounded-full bg-[#174f31] text-white text-[11px] font-semibold px-2.5 py-1.5 shadow"
              >
                <ShoppingBag className="w-3 h-3" />
                <span>Order</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('/#reserve')}
                className="sm:hidden inline-flex items-center rounded-full bg-emerald-600 text-white text-[11px] font-semibold px-2.5 py-1.5 shadow"
              >
                Book
              </button>

              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className={cn(
                  'p-2 rounded-lg focus:outline-none transition-colors',
                  isNavSolid
                    ? 'text-[#26352B] hover:bg-black/5'
                    : 'text-[#26352B] hover:bg-black/5'
                )}
                aria-label="Toggle mobile menu"
              >
                {isMobileMenuOpen ? (
                  <X className="w-6 h-6" />
                ) : (
                  <Menu className="w-6 h-6" />
                )}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="lg:hidden bg-[#e4d9bc] border-b border-[#c5a880]/50 shadow-xl overflow-hidden"
          >
            <div className="px-5 pt-3 pb-6 space-y-1.5 text-[#26352B]">
              <div className="py-2.5 mb-2 border-b border-[#C5A880]/20 flex items-center justify-between text-xs text-[#465347] font-medium">
                <span className="flex items-center space-x-2">
                  <span className="w-3 h-3 rounded-[2px] border-2 border-[#C5A880] flex items-center justify-center p-[1px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C5A880]" />
                  </span>
                  <span className="font-bold text-[#C5A880]">100% Pure Indian Vegetarian</span>
                </span>
                <span className="text-[#6b7064] font-medium">Puducherry</span>
              </div>

              {navLinks.map((link) => {
                const isActive = link.path === '/' ? location.pathname === '/' && !location.hash : link.path.includes('#') ? location.pathname + location.hash === link.path : location.pathname === link.path;
                return (
                  <button
                    key={link.name}
                    type="button"
                    onClick={() => handleNavClick(link.path)}
                    className={cn(
                      'w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-sans font-semibold transition-colors rounded-lg text-left',
                      isActive
                        ? 'bg-black/5 text-[#1B512D] font-bold'
                        : 'text-[#26352B] hover:bg-black/5 hover:text-[#1B512D]'
                    )}
                  >
                    <span>{link.name}</span>
                    <ChevronRight className="w-4 h-4 opacity-40" />
                  </button>
                );
              })}

              <div className="pt-4 mt-2 border-t border-[#c5a880]/50 flex flex-col space-y-2">
                <button
                  type="button"
                  onClick={() => handleNavClick('/online-order')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#174f31] hover:bg-[#123d26] text-white text-xs font-sans font-semibold uppercase tracking-[0.14em] py-3 px-4 transition-colors shadow"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Order Online</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('/login?method=otp')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#1B512D]/40 bg-transparent hover:bg-black/5 text-[#26352B] text-xs font-sans font-semibold uppercase tracking-[0.14em] py-3 px-4 transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  <span>Phone Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('/#reserve')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-sans font-semibold uppercase tracking-[0.14em] py-3 px-4 transition-colors shadow"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Book Table Reservation</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};










