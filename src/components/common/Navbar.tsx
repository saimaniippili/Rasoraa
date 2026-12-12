import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Phone, Calendar, ChevronRight, ShoppingBag, ChevronDown, UserPen, LogOut, Receipt } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../../config/restaurant.config';
import { Button } from './Button';
import { cn } from '../../lib/utils';
import { apiRequest } from '../../lib/api';
import { motion, AnimatePresence } from 'framer-motion';

type NavbarUser = {
  id: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  role: string;
};

export const Navbar: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [authUser, setAuthUser] = useState<NavbarUser | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');
  const profileRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const refreshAuthUser = () => {
    apiRequest<NavbarUser>('/auth/me')
      .then((user) => setAuthUser(user))
      .catch(() => setAuthUser(null));
  };

  useEffect(() => {
    refreshAuthUser();
    const handleAuthChanged = () => refreshAuthUser();
    window.addEventListener('rasoraa-auth-changed', handleAuthChanged);
    return () => window.removeEventListener('rasoraa-auth-changed', handleAuthChanged);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const openEditProfile = () => {
    setEditName(authUser?.name ?? '');
    setEditEmail(authUser?.email ?? '');
    setEditPhone(authUser?.phone ?? '');
    setEditError('');
    setIsProfileOpen(false);
    setIsMobileMenuOpen(false);
    setIsEditProfileOpen(true);
  };

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setEditError('');
    setEditBusy(true);
    try {
      const updated = await apiRequest<NavbarUser>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          ...(editEmail.trim() ? { email: editEmail.trim() } : {}),
          ...(editPhone.trim() ? { phone: editPhone.trim() } : {}),
        }),
      });
      setAuthUser(updated);
      window.dispatchEvent(new Event('rasoraa-auth-changed'));
      setIsEditProfileOpen(false);
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Could not update profile.');
    } finally {
      setEditBusy(false);
    }
  };

  const handleLogout = async () => {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setAuthUser(null);
    setIsProfileOpen(false);
    setIsMobileMenuOpen(false);
    window.dispatchEvent(new Event('rasoraa-auth-changed'));
  };

  const profileDisplayName =
    authUser?.name?.trim() ||
    authUser?.email?.split('@')[0] ||
    authUser?.phone ||
    'Guest';
  const profileInitial = profileDisplayName.charAt(0).toUpperCase();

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
    setIsProfileOpen(false);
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
              {authUser ? (
                <div className="relative" ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => setIsProfileOpen((prev) => !prev)}
                    className="flex items-center gap-2 rounded-full border border-[#c5a880]/70 bg-[#f3ecd9] py-1 pl-1.5 pr-3 text-xs font-semibold text-[#26352B] transition-colors hover:border-[#1B512D]"
                    aria-expanded={isProfileOpen}
                    aria-label="Open profile menu"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1B512D] text-xs font-bold text-[#FAF8F5]">
                      {profileInitial}
                    </span>
                    <span className="hidden max-w-[110px] truncate md:inline">{profileDisplayName}</span>
                    <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', isProfileOpen && 'rotate-180')} />
                  </button>

                  {isProfileOpen && (
                    <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] py-1.5 text-[#26352B] shadow-xl">
                      <div className="border-b border-[#e0d4b8] px-4 py-2.5">
                        <p className="truncate text-sm font-semibold text-[#26352B]">{profileDisplayName}</p>
                        <p className="truncate text-xs text-[#596258]">{authUser.email || authUser.phone}</p>
                      </div>
                      <button
                        type="button"
                        onClick={openEditProfile}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium text-[#26352B] transition-colors hover:bg-[#efe5cc]"
                      >
                        <UserPen className="h-4 w-4 text-[#1B512D]" />
                        <span>Edit Profile</span>
                      </button>
                      <Link
                        to="/login"
                        onClick={() => setIsProfileOpen(false)}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium text-[#26352B] transition-colors hover:bg-[#efe5cc]"
                      >
                        <Receipt className="h-4 w-4 text-[#1B512D]" />
                        <span>My Orders &amp; Account</span>
                      </Link>
                      <div className="my-1 border-t border-[#e0d4b8]" />
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>Logout</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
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
              )}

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
                {authUser ? (
                  <div className="rounded-2xl border border-[#c5a880]/60 bg-[#f3ecd9] p-3 space-y-2">
                    <div className="flex items-center gap-2.5 border-b border-[#e0d4b8] pb-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1B512D] text-xs font-bold text-[#FAF8F5]">
                        {profileInitial}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#26352B]">{profileDisplayName}</p>
                        <p className="truncate text-[11px] text-[#596258]">{authUser.email || authUser.phone}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={openEditProfile}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#1B512D]/30 bg-[#f8f3e5] py-2 px-3 text-xs font-semibold text-[#26352B]"
                      >
                        <UserPen className="w-3.5 h-3.5 text-[#1B512D]" />
                        <span>Edit Profile</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNavClick('/login')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#1B512D]/30 bg-[#f8f3e5] py-2 px-3 text-xs font-semibold text-[#26352B]"
                      >
                        <Receipt className="w-3.5 h-3.5 text-[#1B512D]" />
                        <span>My Orders</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleNavClick('/login?method=otp')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#1B512D]/40 bg-transparent hover:bg-black/5 text-[#26352B] text-xs font-sans font-semibold uppercase tracking-[0.14em] py-3 px-4 transition-colors"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Sign In</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleNavClick('/#reserve')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-sans font-semibold uppercase tracking-[0.14em] py-3 px-4 transition-colors shadow"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Book Table Reservation</span>
                </button>
                {authUser && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-sans font-semibold uppercase tracking-[0.14em] py-2.5 px-4 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Edit Profile Modal */}
      {isEditProfileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-title"
        >
          <div className="relative w-full max-w-md rounded-3xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 text-[#26352B] shadow-2xl">
            <button
              type="button"
              onClick={() => setIsEditProfileOpen(false)}
              className="absolute right-4 top-4 rounded-full p-2 text-[#596258] hover:bg-black/5"
              aria-label="Close edit profile"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 id="edit-profile-title" className="font-serif text-2xl font-semibold text-[#26352B]">
              Edit Profile
            </h2>
            <p className="mt-1 text-xs text-[#596258]">
              Update your name or contact details for reservations and receipts.
            </p>
            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#26352B]">
                  Full Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-[#d5c7a6] bg-[#efe5cc] px-3.5 py-2.5 text-sm text-[#26352B] focus:border-[#1b512d] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#26352B]">
                  Email Address
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#d5c7a6] bg-[#efe5cc] px-3.5 py-2.5 text-sm text-[#26352B] focus:border-[#1b512d] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#26352B]">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-[#d5c7a6] bg-[#efe5cc] px-3.5 py-2.5 text-sm text-[#26352B] focus:border-[#1b512d] focus:outline-none"
                />
              </div>
              {editError && (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {editError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditProfileOpen(false)}
                  className="rounded-full border border-[#d5c7a6] px-4 py-2 text-xs font-semibold text-[#596258] hover:bg-black/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="rounded-full bg-[#1b512d] px-5 py-2 text-xs font-semibold text-[#f8f3e5] hover:bg-[#143d22] disabled:opacity-50"
                >
                  {editBusy ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};










