import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Minus,
  Plus,
  Search,
  ShoppingBag,
  X,
  MapPin,
  Utensils,
  ChevronDown,
  CheckCircle2,
  CreditCard,
  Smartphone,
  Receipt,
  LogOut,
  Phone,
  User as UserIcon,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest, formatRupees } from '../lib/api';

type MenuItem = {
  id: string;
  name: string;
  description?: string | null;
  currentPricePaise: number;
  dietaryTags: string[];
  imageUrl?: string | null;
};
type MenuCategory = { id: string; name: string; items: MenuItem[] };
type CartLine = { id: string; name: string; category: string; price: number; quantity: number };
type Customer = { id: string; name?: string | null; phone: string; role: string };
type OrderItemSummary = { id?: string; itemName: string; quantity: number; unitPricePaise?: number; lineTotalPaise?: number };
type OrderRecord = {
  id: string;
  orderNumber: string;
  channel?: string;
  status: string;
  paymentStatus: 'PENDING' | 'PAID' | string;
  paymentMethod?: string;
  totalPaise: number;
  createdAt: string;
  items: OrderItemSummary[];
  table?: { code: string } | null;
  payments?: { provider?: string | null; providerPaymentId?: string | null }[];
};
type Props = { online?: boolean };

const TABLE_STORAGE_KEY = 'rasoraa_table_code';

export const QRMenuOrderPage: React.FC<Props> = ({ online = false }) => {
  const [params] = useSearchParams();
  const rawTable = params.get('table')?.trim() ?? '';
  const validParamTable = /^[A-Za-z0-9-]{1,16}$/.test(rawTable) ? rawTable.toUpperCase() : '';

  const [table] = useState<string>(() => {
    if (validParamTable) {
      try {
        sessionStorage.setItem(TABLE_STORAGE_KEY, validParamTable);
      } catch {}
      return validParamTable;
    }
    try {
      const saved = sessionStorage.getItem(TABLE_STORAGE_KEY);
      if (saved && /^[A-Za-z0-9-]{1,16}$/.test(saved)) return saved;
    } catch {}
    return 'T01';
  });

  useEffect(() => {
    if (validParamTable) {
      try {
        sessionStorage.setItem(TABLE_STORAGE_KEY, validParamTable);
      } catch {}
    }
  }, [validParamTable]);

  // Auth state
  const [authChecked, setAuthChecked] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Menu & Cart state
  const [menu, setMenu] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuError, setMenuError] = useState('');
  const [active, setActive] = useState('All');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState({
    line1: '',
    landmark: '',
    city: 'Puducherry',
    state: 'Puducherry',
    postalCode: '',
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Active Order & Bill Payment state
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [billOpen, setBillOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<'UPI' | 'CARD' | 'COUNTER'>('UPI');
  const [paying, setPaying] = useState(false);
  const [payMessage, setPayMessage] = useState('');

  // Check session & load active order
  useEffect(() => {
    apiRequest<Customer>('/auth/me')
      .then(async (user) => {
        setCustomer(user);
        setName(user.name || '');
        setPhone(user.phone || '');
        try {
          const orders = await apiRequest<OrderRecord[]>('/me/orders');
          const recentDineIn = orders.find(
            (o) => (o.channel === 'DINE_IN_QR' || !online) && o.paymentStatus !== 'PAID'
          );
          if (recentDineIn) setActiveOrder(recentDineIn);
        } catch {}
      })
      .catch(() => setCustomer(null))
      .finally(() => setAuthChecked(true));
  }, [online]);

  // Load menu
  useEffect(() => {
    apiRequest<MenuCategory[]>('/menu')
      .then((categories) => setMenu(categories.filter((category) => category.items.length > 0)))
      .catch((error: Error) => setMenuError(error.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => ['All', ...menu.map((category) => category.name)], [menu]);
  const visible = menu
    .filter((category) => active === 'All' || category.name === active)
    .map((category) => ({
      ...category,
      items: category.items.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase())),
    }))
    .filter((category) => category.items.length);

  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const total = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);

  function changeQuantity(item: MenuItem | CartLine, category: string, delta: number) {
    setCart((current) => {
      const found = current.find((line) => line.id === item.id);
      if (!found && delta > 0) {
        return [
          ...current,
          {
            id: item.id,
            name: item.name,
            category,
            price: 'currentPricePaise' in item ? item.currentPricePaise : item.price,
            quantity: 1,
          },
        ];
      }
      return current
        .map((line) => (line.id === item.id ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0);
    });
    setNotice('');
  }

  async function handleRequestOtp(event: React.FormEvent) {
    event.preventDefault();
    const digits = authPhone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      setAuthError('Enter a valid 10 to 15 digit mobile number.');
      return;
    }
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await apiRequest<{ message: string; devOtp?: string }>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone: authPhone }),
      });
      setOtpSent(true);
      setOtp('');
      setDevOtpHint(res.devOtp || '');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not send verification code.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleVerifyOtp(event: React.FormEvent) {
    event.preventDefault();
    if (!otpSent) return;
    setAuthError('');
    setAuthBusy(true);
    try {
      const result = await apiRequest<{ user: Customer }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          phone: authPhone,
          code: otp,
          ...(authMode === 'signup' && authName.trim() ? { name: authName.trim() } : {}),
        }),
      });
      setCustomer(result.user);
      setName(result.user.name || authName.trim() || '');
      setPhone(result.user.phone || authPhone);
      setOtpSent(false);
      setOtp('');
      setDevOtpHint('');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Invalid verification code.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setCustomer(null);
    setActiveOrder(null);
    setBillOpen(false);
    setOtpSent(false);
    setOtp('');
  }

  async function placeOrder(event: React.FormEvent) {
    event.preventDefault();
    if (submitting || cart.length === 0) return;
    setSubmitting(true);
    setNotice('');
    try {
      const finalName = (name.trim() || customer?.name || 'Guest').trim();
      const finalPhone = (phone.trim() || customer?.phone || '').trim();
      const result = await apiRequest<OrderRecord>('/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          channel: online ? 'ONLINE_DELIVERY' : 'DINE_IN_QR',
          paymentMethod: online ? 'ON_DELIVERY' : 'AT_RESTAURANT',
          customerName: finalName,
          customerPhone: finalPhone,
          ...(online
            ? { deliveryAddress: { recipient: finalName, phone: finalPhone, ...address } }
            : { tableCode: table }),
          items: cart.map(({ id, quantity }) => ({ menuItemId: id, quantity })),
        }),
      });
      setActiveOrder(result);
      setCart([]);
      setCartOpen(false);
      setPayMessage('');
      setBillOpen(true);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not place the order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePayBill() {
    if (!activeOrder || paying) return;
    if (payMethod === 'COUNTER') {
      setPayMessage('Please settle your bill at the restaurant counter. Thank you for dining with RASORAA!');
      return;
    }
    setPaying(true);
    setPayMessage('');
    try {
      const updated = await apiRequest<OrderRecord>(`/orders/${activeOrder.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ method: payMethod }),
      });
      setActiveOrder(updated);
      setPayMessage(`Payment successful via ${payMethod}! Thank you for dining at RASORAA.`);
    } catch (error) {
      setPayMessage(error instanceof Error ? error.message : 'Payment failed. Please try again.');
    } finally {
      setPaying(false);
    }
  }

  // Require Sign Up / Log In for QR Dine-In before browsing & ordering
  const requiresAuthGate = !online && authChecked && !customer;

  return (
    <main className="min-h-screen bg-[#f5f0e2] pb-28 text-[#26352b]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#d9cba9] bg-[#f5f0e2]/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="RASORAA" className="h-11 w-14 object-contain" />
            <div>
              <p className="font-serif text-lg tracking-[0.14em]">RASORAA</p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#756548]">
                Pure vegetarian dining
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {online ? (
              <Link
                to="/order"
                className="rounded-full border border-[#cdbb91] bg-white/50 px-3 py-1.5 text-xs font-semibold"
              >
                Dine-in QR
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#174f31]/30 bg-[#e7f2e8] px-3 py-1.5 text-xs font-semibold text-[#174f31]">
                <span className="h-2 w-2 rounded-full bg-[#174f31]" />
                Table {table}
              </span>
            )}

            {activeOrder && (
              <button
                type="button"
                onClick={() => setBillOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#174f31] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Receipt size={13} />
                <span>{activeOrder.paymentStatus === 'PAID' ? 'Receipt' : 'Pay Bill'}</span>
              </button>
            )}

            {customer && (
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="rounded-full border border-[#cdbb91] bg-white/60 p-1.5 text-[#596052] hover:text-[#26352b]"
              >
                <LogOut size={14} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* QR Scan Table Registration + Sign Up / Log In Gate */}
      {requiresAuthGate ? (
        <section className="mx-auto max-w-md px-4 pt-8">
          <div className="rounded-3xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 shadow-lg sm:p-8">
            <div className="mb-5 text-center">
              <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#174f31]/30 bg-[#e7f2e8] px-3.5 py-1 text-xs font-semibold text-[#174f31]">
                <ShieldCheck size={14} />
                <span>Table {table} Registered</span>
              </div>
              <h1 className="font-serif text-2xl font-semibold text-[#26352b]">
                {authMode === 'signup' ? 'Quick Sign Up to Order' : 'Welcome Back'}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#596052]">
                Your table <strong className="text-[#26352b]">{table}</strong> is linked. Sign up or log in with your mobile number to view the menu and place your order.
              </p>
            </div>

            {/* Mode Toggle */}
            <div className="mb-5 grid grid-cols-2 rounded-xl border border-[#d9cba9] bg-[#efe7d2] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError('');
                }}
                className={`rounded-lg py-2 transition-colors ${
                  authMode === 'signup' ? 'bg-[#174f31] text-white' : 'text-[#596052]'
                }`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`rounded-lg py-2 transition-colors ${
                  authMode === 'login' ? 'bg-[#174f31] text-white' : 'text-[#596052]'
                }`}
              >
                Log In
              </button>
            </div>

            <form onSubmit={otpSent ? handleVerifyOtp : handleRequestOtp} className="space-y-4">
              {authMode === 'signup' && (
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#354339]">
                    Your Name
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8e6c3c]" />
                    <input
                      type="text"
                      required
                      readOnly={otpSent}
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full rounded-xl border border-[#d9cba9] bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-[#174f31]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#354339]">
                  Mobile Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8e6c3c]" />
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    readOnly={otpSent}
                    value={authPhone}
                    onChange={(e) => setAuthPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-[#d9cba9] bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-[#174f31]"
                  />
                </div>
              </div>

              {otpSent && (
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#354339]">
                    6-Digit OTP Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit code"
                    className="w-full rounded-xl border border-[#d9cba9] bg-white px-4 py-3 text-center font-mono text-base tracking-[0.35em] outline-none focus:border-[#174f31]"
                  />
                  {devOtpHint && (
                    <p className="mt-1.5 rounded-lg bg-[#e7f2e8] px-3 py-1.5 text-center font-mono text-xs text-[#174f31]">
                      Dev OTP: <strong>{devOtpHint}</strong>
                    </p>
                  )}
                </div>
              )}

              {authError && (
                <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-xl bg-[#174f31] py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#143d22] disabled:opacity-50"
              >
                {authBusy
                  ? 'Please wait…'
                  : otpSent
                  ? 'Verify & View Menu'
                  : 'Send Verification Code'}
              </button>

              {otpSent && (
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setOtp('');
                    setDevOtpHint('');
                  }}
                  className="w-full text-center text-xs font-medium text-[#596052] hover:underline"
                >
                  Change mobile number
                </button>
              )}
            </form>
          </div>
        </section>
      ) : (
        <>
          {/* Logged-in Guest & Table Banner */}
          <section className="mx-auto max-w-3xl px-4 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#16836b]">
              <div className="flex items-center gap-2">
                <MapPin size={14} />
                <span>39, Ambalathadayar Madam St, Heritage Town, Puducherry</span>
              </div>
              {customer && (
                <span className="rounded-full bg-[#e7f2e8] px-3 py-1 font-semibold text-[#174f31]">
                  {customer.name ? `${customer.name} · ` : ''}
                  {customer.phone}
                </span>
              )}
            </div>

            <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
              {online ? 'Order online' : `Menu for Table ${table}`}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#596052]">
              {online
                ? 'Choose dishes for delivery. Pay on delivery for now.'
                : 'Select your dishes below. Once your order is placed, you can pay your bill directly from your phone.'}
            </p>

            {/* Active Order / Pay Bill Banner */}
            {activeOrder && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#174f31]/30 bg-[#e7f2e8] p-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#174f31]">
                    {activeOrder.paymentStatus === 'PAID' ? 'Bill Paid' : 'Active Table Order'} ·{' '}
                    {activeOrder.orderNumber}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#26352b]">
                    Total: {formatRupees(activeOrder.totalPaise)} · Status: {activeOrder.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBillOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#174f31] px-4 py-2 text-xs font-bold text-white"
                >
                  <CreditCard size={14} />
                  <span>{activeOrder.paymentStatus === 'PAID' ? 'View Receipt' : 'Pay Bill'}</span>
                </button>
              </div>
            )}

            <label className="mt-5 flex items-center gap-2 rounded-xl border border-[#d9cba9] bg-white/70 px-3 py-3">
              <Search size={18} className="text-[#7b6b4b]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes"
                className="w-full bg-transparent text-sm outline-none"
                aria-label="Search dishes"
              />
            </label>

            <nav
              aria-label="Menu categories"
              className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2"
            >
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setActive(category);
                    if (category !== 'All')
                      setCollapsed((prev) => {
                        const next = new Set(prev);
                        next.delete(category);
                        return next;
                      });
                  }}
                  className={
                    'shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ' +
                    (active === category
                      ? 'border-[#174f31] bg-[#174f31] text-white'
                      : 'border-[#d9cba9] bg-white/60 text-[#374338]')
                  }
                >
                  {category}
                </button>
              ))}
            </nav>
          </section>

          {/* Menu Categories & Dishes */}
          <section className="mx-auto max-w-3xl space-y-7 px-4 pb-8 pt-3" aria-label="Menu dishes">
            {loading && (
              <p className="rounded-xl border border-[#ded2b7] bg-white/60 p-5 text-center text-sm">
                Loading menu…
              </p>
            )}
            {menuError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                {menuError}. Check that the backend is running.
              </p>
            )}
            {visible.map((category) => {
              const expanded = !collapsed.has(category.name) || !!search.trim();
              const sectionId = 'category-' + category.id;
              return (
                <div key={category.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsed((prev) => {
                        const next = new Set(prev);
                        next.has(category.name) ? next.delete(category.name) : next.add(category.name);
                        return next;
                      })
                    }
                    aria-expanded={expanded}
                    aria-controls={sectionId}
                    className="mb-3 flex w-full items-center gap-2 border-b border-[#d9cba9] pb-2 text-left"
                  >
                    <Utensils size={15} className="text-[#16836b]" />
                    <span className="font-serif text-xl">{category.name}</span>
                    <span className="ml-auto text-xs text-[#687060]">{category.items.length} dishes</span>
                    <ChevronDown
                      size={17}
                      className={'transition-transform ' + (expanded ? 'rotate-180' : '')}
                    />
                  </button>
                  <div
                    id={sectionId}
                    hidden={!expanded}
                    className="divide-y divide-[#e2d8c2] rounded-2xl border border-[#ded2b7] bg-white/60 px-4"
                  >
                    {category.items.map((item) => {
                      const quantity = cart.find((line) => line.id === item.id)?.quantity ?? 0;
                      return (
                        <article key={item.id} className="flex items-center justify-between gap-3 py-3.5">
                          <div className="flex min-w-0 items-center gap-3">
                            {item.imageUrl && (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="h-14 w-14 shrink-0 rounded-xl border border-[#ded2b7] object-cover"
                              />
                            )}
                            <div className="min-w-0">
                              <h3 className="text-sm font-semibold leading-snug">{item.name}</h3>
                              {item.description && (
                                <p className="mt-1 text-xs text-[#687060]">{item.description}</p>
                              )}
                              <p className="mt-1 text-sm font-medium text-[#167451]">
                                {formatRupees(item.currentPricePaise)}
                              </p>
                            </div>
                          </div>
                          {quantity === 0 ? (
                            <button
                              type="button"
                              onClick={() => changeQuantity(item, category.name, 1)}
                              className="shrink-0 rounded-full border border-[#1b6a43] px-4 py-1.5 text-xs font-bold uppercase text-[#175638]"
                            >
                              Add
                            </button>
                          ) : (
                            <div className="flex shrink-0 items-center gap-3 rounded-full bg-[#174f31] px-2 py-1 text-white">
                              <button
                                type="button"
                                onClick={() => changeQuantity(item, category.name, -1)}
                                aria-label={'Remove one ' + item.name}
                              >
                                <Minus size={15} />
                              </button>
                              <span className="min-w-4 text-center text-sm">{quantity}</span>
                              <button
                                type="button"
                                onClick={() => changeQuantity(item, category.name, 1)}
                                aria-label={'Add one ' + item.name}
                              >
                                <Plus size={15} />
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {!loading && !menuError && visible.length === 0 && (
              <p className="rounded-xl border border-[#ded2b7] bg-white/60 p-5 text-center text-sm">
                No dishes match your search.
              </p>
            )}
          </section>
        </>
      )}

      {/* Floating Cart Button */}
      {!requiresAuthGate && itemCount > 0 && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-3xl items-center justify-between rounded-2xl bg-[#174f31] px-5 py-4 text-white shadow-xl"
        >
          <span className="flex items-center gap-3">
            <ShoppingBag size={20} />
            <span className="text-sm font-semibold">View order · {itemCount} items</span>
          </span>
          <span className="text-sm font-bold">{formatRupees(total)} →</span>
        </button>
      )}

      {/* Cart & Checkout Modal */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          onClick={() => setCartOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[#f8f4e9] p-5 shadow-2xl sm:rounded-3xl sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#16836b]">
                  {online ? 'Delivery order' : `Registered Table ${table}`}
                </p>
                <h2 id="cart-title" className="mt-1 font-serif text-2xl">
                  Your order
                </h2>
              </div>
              <button type="button" onClick={() => setCartOpen(false)} aria-label="Close order">
                <X size={20} />
              </button>
            </div>

            <div className="mt-5 divide-y divide-[#e2d8c2]">
              {cart.map((line) => (
                <div key={line.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold">{line.name}</p>
                    <p className="mt-1 text-xs text-[#687060]">{formatRupees(line.price)} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => changeQuantity(line, line.category, -1)}
                      aria-label={'Remove one ' + line.name}
                    >
                      <Minus size={14} />
                    </button>
                    <span>{line.quantity}</span>
                    <button
                      type="button"
                      onClick={() => changeQuantity(line, line.category, 1)}
                      aria-label={'Add one ' + line.name}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-between border-t border-[#d9cba9] pt-4 font-bold">
              <span>Total</span>
              <span>{formatRupees(total)}</span>
            </div>

            <form onSubmit={placeOrder} className="mt-5 space-y-3">
              <label className="block text-xs font-semibold">
                Your name
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"
                  placeholder="Name for the order"
                />
              </label>
              <label className="block text-xs font-semibold">
                Phone number
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"
                  placeholder="+91"
                />
              </label>

              {online && (
                <>
                  <label className="block text-xs font-semibold">
                    Delivery address
                    <input
                      required
                      value={address.line1}
                      onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"
                      placeholder="House, street, area"
                    />
                  </label>
                  <label className="block text-xs font-semibold">
                    Landmark (optional)
                    <input
                      value={address.landmark}
                      onChange={(e) => setAddress({ ...address, landmark: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs font-semibold">
                      City
                      <input
                        required
                        value={address.city}
                        onChange={(e) => setAddress({ ...address, city: e.target.value })}
                        className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold">
                      Postal code
                      <input
                        required
                        value={address.postalCode}
                        onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
                        className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"
                      />
                    </label>
                  </div>
                </>
              )}

              {notice && (
                <p role="status" className="rounded-xl bg-[#e7f2e8] p-3 text-xs text-[#174f31]">
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !cart.length}
                className="w-full rounded-xl bg-[#174f31] px-4 py-3.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {submitting ? 'Placing order…' : 'Place Order'}
              </button>
              <p className="text-center text-[11px] text-[#6c6c5b]">
                {online
                  ? 'Delivery details and availability will be confirmed by restaurant staff.'
                  : `Order will be sent to the kitchen for Table ${table}. You can pay the bill right after.`}
              </p>
            </form>
          </section>
        </div>
      )}

      {/* Bill & Payment Modal (Post-Order Completion) */}
      {billOpen && activeOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
          onClick={() => setBillOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="bill-title"
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[#f8f4e9] p-5 shadow-2xl sm:rounded-3xl sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#16836b]">
                  Table {activeOrder.table?.code || table} · {activeOrder.orderNumber}
                </p>
                <h2 id="bill-title" className="mt-1 font-serif text-2xl">
                  {activeOrder.paymentStatus === 'PAID' ? 'Payment Receipt' : 'Order Placed · Pay Bill'}
                </h2>
              </div>
              <button type="button" onClick={() => setBillOpen(false)} aria-label="Close bill">
                <X size={20} />
              </button>
            </div>

            {activeOrder.paymentStatus === 'PAID' && (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#174f31]/30 bg-[#e7f2e8] p-4 text-[#174f31]">
                <CheckCircle2 size={24} className="shrink-0" />
                <div>
                  <p className="text-sm font-bold">Bill Paid Successfully</p>
                  <p className="text-xs">
                    {activeOrder.payments?.[0]?.provider
                      ? `Paid via ${activeOrder.payments[0].provider} (${activeOrder.payments[0].providerPaymentId})`
                      : 'Payment settled. Thank you for dining with RASORAA!'}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-5 divide-y divide-[#e2d8c2] rounded-2xl border border-[#ded2b7] bg-white/70 px-4">
              {activeOrder.items.map((item, idx) => (
                <div key={item.id || idx} className="flex items-center justify-between py-3 text-sm">
                  <span>
                    {item.quantity}× {item.itemName}
                  </span>
                  <span className="font-medium">
                    {item.lineTotalPaise ? formatRupees(item.lineTotalPaise) : ''}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between py-3.5 text-base font-bold text-[#174f31]">
                <span>Total Bill</span>
                <span>{formatRupees(activeOrder.totalPaise)}</span>
              </div>
            </div>

            {activeOrder.paymentStatus !== 'PAID' ? (
              <div className="mt-5 space-y-4">
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#354339]">
                    Choose Payment Method
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setPayMethod('UPI')}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 ${
                        payMethod === 'UPI'
                          ? 'border-[#174f31] bg-[#e7f2e8] text-[#174f31]'
                          : 'border-[#d9cba9] bg-white text-[#596052]'
                      }`}
                    >
                      <Smartphone size={18} />
                      <span>UPI / QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayMethod('CARD')}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 ${
                        payMethod === 'CARD'
                          ? 'border-[#174f31] bg-[#e7f2e8] text-[#174f31]'
                          : 'border-[#d9cba9] bg-white text-[#596052]'
                      }`}
                    >
                      <CreditCard size={18} />
                      <span>Card</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayMethod('COUNTER')}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 ${
                        payMethod === 'COUNTER'
                          ? 'border-[#174f31] bg-[#e7f2e8] text-[#174f31]'
                          : 'border-[#d9cba9] bg-white text-[#596052]'
                      }`}
                    >
                      <Receipt size={18} />
                      <span>At Counter</span>
                    </button>
                  </div>
                </div>

                {payMessage && (
                  <p role="status" className="rounded-xl bg-[#e7f2e8] p-3 text-xs text-[#174f31]">
                    {payMessage}
                  </p>
                )}

                <button
                  type="button"
                  disabled={paying}
                  onClick={handlePayBill}
                  className="w-full rounded-xl bg-[#174f31] py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#143d22] disabled:opacity-50"
                >
                  {paying
                    ? 'Processing Payment…'
                    : payMethod === 'COUNTER'
                    ? 'Confirm Pay at Counter'
                    : `Pay Bill · ${formatRupees(activeOrder.totalPaise)}`}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setBillOpen(false);
                  setActiveOrder(null);
                }}
                className="mt-5 w-full rounded-xl bg-[#174f31] py-3.5 text-sm font-bold text-white"
              >
                Order More Dishes
              </button>
            )}
          </section>
        </div>
      )}
    </main>
  );
};
