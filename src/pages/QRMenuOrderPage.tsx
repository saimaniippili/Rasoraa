import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  BellRing,
  Flame,
  Clock,
  Printer,
  FileDown,
} from 'lucide-react';
import { apiRequest, formatRupees } from '../lib/api';
import { printRestaurantBill } from '../lib/invoicePrint';
import { OtpAuthModal, type AuthUser } from '../components/auth/OtpAuthModal';

type MenuItem = {
  id: string;
  name: string;
  description?: string | null;
  currentPricePaise: number;
  isAvailable?: boolean;
  dietaryTags: string[];
  imageUrl?: string | null;
};
type TaxConfig = {
  restaurantName: string;
  legalName?: string;
  address: string;
  gstin: string;
  gstRateBps: number;
  cgstRateBps: number;
  sgstRateBps: number;
  serviceChargeBps: number;
};
type MenuCategory = { id: string; name: string; items: MenuItem[] };
type CartLine = { id: string; name: string; category: string; price: number; quantity: number };
type OrderItemSummary = { id?: string; itemName: string; quantity: number; unitPricePaise?: number; lineTotalPaise?: number };
type OrderStatusStep = { id: string; status: string; note?: string | null; createdAt: string };
type InvoiceRecord = {
  id: string;
  invoiceNumber: string;
  orderNumber: string;
  tableCode?: string | null;
  restaurantName: string;
  restaurantAddress: string;
  gstin: string;
  issuedAt: string;
  subtotalPaise: number;
  discountPaise: number;
  serviceChargePaise: number;
  gstRateBps: number;
  cgstPaise: number;
  sgstPaise: number;
  taxPaise: number;
  totalPaise: number;
  paymentMethod: string;
  paymentStatus: string;
};
type OrderRecord = {
  id: string;
  orderNumber: string;
  channel?: string;
  status: string;
  paymentStatus: 'PENDING' | 'PAID' | 'REFUNDED' | string;
  subtotalPaise?: number;
  discountPaise?: number;
  serviceChargePaise?: number;
  gstRateBps?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  taxPaise?: number;
  totalPaise: number;
  createdAt: string;
  items: OrderItemSummary[];
  statusHistory?: OrderStatusStep[];
  invoice?: InvoiceRecord | null;
  table?: { code: string } | null;
  payments?: { provider?: string | null; providerPaymentId?: string | null }[];
};
type Props = { online?: boolean };

const TABLE_STORAGE_KEY = 'rasoraa_table_code';

function playReadyChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.08, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.36);
    });
  } catch {}
}

export const QRMenuOrderPage: React.FC<Props> = ({ online = false }) => {
  const [params, setParams] = useSearchParams();
  const rawTable = params.get('table')?.trim() ?? '';
  const validParamTable = /^[A-Za-z0-9-]{1,16}$/.test(rawTable) ? rawTable.toUpperCase() : '';

  const [table, setTable] = useState<string>(() => {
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

  const activeOrderStorageKey = online ? 'rasoraa_active_order_online' : `rasoraa_active_order_${table}`;

  // Menu & Cart state
  const [menu, setMenu] = useState<MenuCategory[]>([]);
  const [taxConfig, setTaxConfig] = useState<TaxConfig>({
    restaurantName: 'RASORAA',
    address: '39, Ambalathadayar Madam Street, Heritage Town, Pondicherry - 605 001',
    gstin: '',
    gstRateBps: 500,
    cgstRateBps: 250,
    sgstRateBps: 250,
    serviceChargeBps: 0,
  });
  const [loading, setLoading] = useState(true);
  const [menuError, setMenuError] = useState('');
  const [active, setActive] = useState('All');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [deliveryLine1, setDeliveryLine1] = useState('');
  const [deliveryLine2, setDeliveryLine2] = useState('');
  const [deliveryLandmark, setDeliveryLandmark] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('Puducherry');
  const [deliveryPostalCode, setDeliveryPostalCode] = useState('605001');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<{ item: MenuItem; category: string } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Active Order, Kitchen Notification & PhonePe Payment state
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [billOpen, setBillOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payMessage, setPayMessage] = useState('');
  const [phonePeDemoTxnId, setPhonePeDemoTxnId] = useState<string | null>(null);
  const prevStatusRef = useRef<string | null>(null);

  // Pre-fill profile if logged in, and restore active table order if any
  useEffect(() => {
    apiRequest<AuthUser>('/auth/me')
      .then((user) => {
        setAuthUser(user);
        if (user.name) setName(user.name);
        if (user.phone) setPhone(user.phone);
        if (user.email) setEmail(user.email);
      })
      .catch(() => undefined);

    try {
      const savedOrderId = sessionStorage.getItem(activeOrderStorageKey);
      if (savedOrderId) {
        apiRequest<OrderRecord>(`/orders/${savedOrderId}/status`)
          .then((ord) => {
            setActiveOrder(ord);
            prevStatusRef.current = ord.status;
          })
          .catch(() => sessionStorage.removeItem(activeOrderStorageKey));
      }
    } catch {}
  }, [activeOrderStorageKey]);

  // Handle return from PhonePe redirect (?txnId=...)
  useEffect(() => {
    const txnId = params.get('txnId');
    if (!txnId || !activeOrder) return;
    setBillOpen(true);
    setPaying(true);
    apiRequest<OrderRecord>(`/orders/${activeOrder.id}/phonepe/verify`, {
      method: 'POST',
      body: JSON.stringify({ merchantTransactionId: txnId }),
    })
      .then((updated) => {
        setActiveOrder(updated);
        setPayMessage('PhonePe payment verified! Thank you for dining at RASORAA.');
        params.delete('txnId');
        setParams(params, { replace: true });
      })
      .catch((err) => {
        setPayMessage(err instanceof Error ? err.message : 'Could not verify PhonePe payment.');
      })
      .finally(() => setPaying(false));
  }, [params, activeOrder?.id]);

  // Poll live order status every 4 seconds to notify when cooked & ready for serving
  useEffect(() => {
    if (!activeOrder || activeOrder.paymentStatus === 'PAID') return;
    const timer = window.setInterval(async () => {
      try {
        const updated = await apiRequest<OrderRecord>(`/orders/${activeOrder.id}/status`);
        if (
          prevStatusRef.current !== 'READY' &&
          updated.status === 'READY'
        ) {
          playReadyChime();
        }
        prevStatusRef.current = updated.status;
        setActiveOrder(updated);
      } catch {}
    }, 4000);
    return () => window.clearInterval(timer);
  }, [activeOrder?.id, activeOrder?.paymentStatus]);

  // Load menu & tax config + refresh availability every 20s without manual page reload
  useEffect(() => {
    let activeFlag = true;
    const fetchMenuAndTax = () => {
      apiRequest<MenuCategory[]>('/menu')
        .then((categories) => {
          if (activeFlag) setMenu(categories.filter((category) => category.items.length > 0));
        })
        .catch((error: Error) => {
          if (activeFlag) setMenuError(error.message);
        })
        .finally(() => {
          if (activeFlag) setLoading(false);
        });
      apiRequest<TaxConfig>('/menu/tax-config')
        .then((cfg) => {
          if (activeFlag && cfg) setTaxConfig(cfg);
        })
        .catch(() => undefined);
    };
    fetchMenuAndTax();
    const timer = window.setInterval(fetchMenuAndTax, 20000);
    return () => {
      activeFlag = false;
      window.clearInterval(timer);
    };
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
  const subtotal = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const serviceCharge = Math.round((subtotal * (taxConfig.serviceChargeBps || 0)) / 10000);
  const cgst = Math.round(((subtotal + serviceCharge) * (taxConfig.cgstRateBps ?? 250)) / 10000);
  const sgst = Math.round(((subtotal + serviceCharge) * (taxConfig.sgstRateBps ?? 250)) / 10000);
  const total = subtotal + serviceCharge + cgst + sgst;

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

  async function placeOrder(event: React.FormEvent) {
    event.preventDefault();
    if (submitting || cart.length === 0) return;
    if (online && (!deliveryLine1.trim() || !deliveryCity.trim() || !deliveryPostalCode.trim())) {
      setNotice('Please enter your delivery street address, city, and pincode.');
      return;
    }
    setSubmitting(true);
    setNotice('');
    try {
      const result = await apiRequest<OrderRecord>('/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          channel: online ? 'ONLINE_DELIVERY' : 'DINE_IN_QR',
          paymentMethod: online ? 'ON_DELIVERY' : 'AT_RESTAURANT',
          customerName: name.trim(),
          customerPhone: phone.trim(),
          ...(email.trim() ? { customerEmail: email.trim() } : {}),
          ...(online
            ? {
                deliveryAddress: {
                  recipient: name.trim(),
                  phone: phone.trim(),
                  line1: deliveryLine1.trim(),
                  ...(deliveryLine2.trim() ? { line2: deliveryLine2.trim() } : {}),
                  ...(deliveryLandmark.trim() ? { landmark: deliveryLandmark.trim() } : {}),
                  city: deliveryCity.trim(),
                  state: 'Puducherry',
                  postalCode: deliveryPostalCode.trim(),
                },
              }
            : { tableCode: table }),
          items: cart.map(({ id, quantity }) => ({ menuItemId: id, quantity })),
        }),
      });
      setActiveOrder(result);
      prevStatusRef.current = result.status;
      try {
        sessionStorage.setItem(activeOrderStorageKey, result.id);
      } catch {}
      setCart([]);
      setCartOpen(false);
      setPayMessage('');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not place the order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function startPhonePePayment() {
    if (!activeOrder || paying) return;
    setPaying(true);
    setPayMessage('');
    try {
      const res = await apiRequest<{
        mode?: 'PHONEPE' | 'SANDBOX_DEMO';
        redirectUrl?: string;
        merchantTransactionId?: string;
        alreadyPaid?: boolean;
      }>(`/orders/${activeOrder.id}/phonepe/initiate`, {
        method: 'POST',
        body: JSON.stringify({
          redirectUrl: `${window.location.origin}/order?table=${encodeURIComponent(table)}`,
        }),
      });
      if (res.alreadyPaid) {
        const refreshed = await apiRequest<OrderRecord>(`/orders/${activeOrder.id}/status`);
        setActiveOrder(refreshed);
        return;
      }
      if (res.mode === 'PHONEPE' && res.redirectUrl) {
        window.location.href = res.redirectUrl;
        return;
      }
      if (res.merchantTransactionId) {
        setPhonePeDemoTxnId(res.merchantTransactionId);
      }
    } catch (error) {
      setPayMessage(error instanceof Error ? error.message : 'Could not start PhonePe payment.');
    } finally {
      setPaying(false);
    }
  }

  async function completeSandboxPhonePePayment() {
    if (!activeOrder || !phonePeDemoTxnId || paying) return;
    setPaying(true);
    setPayMessage('');
    try {
      const updated = await apiRequest<OrderRecord>(`/orders/${activeOrder.id}/phonepe/verify`, {
        method: 'POST',
        body: JSON.stringify({ merchantTransactionId: phonePeDemoTxnId }),
      });
      setActiveOrder(updated);
      setPhonePeDemoTxnId(null);
      setPayMessage('Payment successful via PhonePe! Thank you for dining with RASORAA.');
    } catch (error) {
      setPayMessage(error instanceof Error ? error.message : 'PhonePe verification failed.');
    } finally {
      setPaying(false);
    }
  }

  const isReadyToServe = activeOrder?.status === 'READY' || activeOrder?.status === 'COMPLETED';
  const isPreparing = activeOrder?.status === 'PREPARING' || activeOrder?.status === 'CONFIRMED';

  return (
    <main className="min-h-screen bg-[#f5f0e2] pb-28 text-[#26352b]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#d9cba9] bg-[#f5f0e2]/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <Link to="/" aria-label="Go to RASORAA home page" className="group flex items-center gap-3">
            <img src="/logo.png" alt="RASORAA" className="h-11 w-14 object-contain transition-transform duration-200 group-hover:scale-105" />
            <div>
              <p className="font-serif text-lg tracking-[0.14em] transition-colors group-hover:text-[#174f31]">RASORAA</p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#756548]">
                Pure vegetarian dining
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#174f31]/30 bg-[#e7f2e8] px-3 py-1.5 text-xs font-semibold text-[#174f31]">
              <span className="h-2 w-2 rounded-full bg-[#174f31]" />
              {online ? 'Home Delivery' : `Table ${table}`}
            </span>

            {activeOrder && (
              <button
                type="button"
                onClick={() => setBillOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#5f259f] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Receipt size={13} />
                <span>{activeOrder.paymentStatus === 'PAID' ? 'Receipt' : 'Pay Bill'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-3xl px-4 pt-6">
        <div className="flex items-center gap-2 text-xs font-medium text-[#16836b]">
          <MapPin size={14} />
          <span>39, Ambalathadayar Madam St, Heritage Town, Puducherry, 605001</span>
        </div>
        <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
          {online ? 'Order Online · Doorstep Delivery' : `Menu for Table ${table}`}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#596052]">
          {online
            ? 'Browse our 100% pure vegetarian menu, enter your delivery address, and track your order live from kitchen to doorstep.'
            : 'Add dishes to your cart and place your order directly to the kitchen. Pay easily with PhonePe after your meal.'}
        </p>

        {/* Live Kitchen Order Tracker & Ready-for-Serving Notification */}
        {activeOrder && (
          <div
            role="status"
            className={`mt-5 rounded-2xl border p-4 shadow-sm transition-all ${
              activeOrder.paymentStatus === 'PAID'
                ? 'border-[#174f31]/30 bg-[#e7f2e8]'
                : isReadyToServe
                ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/30'
                : 'border-[#d5c7a6] bg-[#f8f3e5]'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    activeOrder.paymentStatus === 'PAID'
                      ? 'bg-[#174f31] text-white'
                      : isReadyToServe
                      ? 'animate-bounce bg-emerald-600 text-white'
                      : isPreparing
                      ? 'bg-amber-600 text-white'
                      : 'bg-[#174f31]/15 text-[#174f31]'
                  }`}
                >
                  {activeOrder.paymentStatus === 'PAID' ? (
                    <CheckCircle2 size={18} />
                  ) : isReadyToServe ? (
                    <BellRing size={18} />
                  ) : isPreparing ? (
                    <Flame size={18} />
                  ) : (
                    <Clock size={18} />
                  )}
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#174f31]">
                    {activeOrder.orderNumber} · {online ? 'Home Delivery' : `Table ${activeOrder.table?.code || table}`}
                  </p>
                  <p className="mt-0.5 font-serif text-lg font-semibold text-[#26352b]">
                    {activeOrder.paymentStatus === 'PAID'
                      ? 'Bill Paid via PhonePe — Thank You!'
                      : isReadyToServe
                      ? online
                        ? 'Your order is packed and ready for dispatch!'
                        : 'Your items are cooked and ready for serving!'
                      : isPreparing
                      ? 'Chef is preparing your order…'
                      : activeOrder.status === 'CONFIRMED'
                      ? 'Order accepted by kitchen'
                      : 'Order sent to the kitchen'}
                  </p>
                  <p className="mt-1 text-xs text-[#596052]">
                    {activeOrder.items.map((i) => `${i.quantity}× ${i.itemName}`).join(', ')} · Total:{' '}
                    <strong>{formatRupees(activeOrder.totalPaise)}</strong>
                  </p>
                  {activeOrder.statusHistory && activeOrder.statusHistory.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {activeOrder.statusHistory.map((step) => (
                        <span
                          key={step.id}
                          className="inline-flex items-center gap-1 rounded-full border border-[#d5c7a6] bg-white/80 px-2.5 py-0.5 text-[10px] font-medium text-[#26352b]"
                        >
                          <span className="font-bold text-[#174f31]">{step.status}</span>
                          <span className="text-[#6c6c5b]">
                            {new Date(step.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setBillOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm ${
                  activeOrder.paymentStatus === 'PAID'
                    ? 'bg-[#174f31]'
                    : 'bg-[#5f259f] hover:bg-[#4c1d80]'
                }`}
              >
                <Smartphone size={14} />
                <span>
                  {activeOrder.paymentStatus === 'PAID'
                    ? 'View Receipt'
                    : `Pay with PhonePe · ${formatRupees(activeOrder.totalPaise)}`}
                </span>
              </button>
            </div>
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

      {/* Menu Dishes */}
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
                  const unavailable = item.isAvailable === false;
                  return (
                    <article
                      key={item.id}
                      className={`flex items-center justify-between gap-3 py-3.5 ${unavailable ? 'opacity-65' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewItem({ item, category: category.name })}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none"
                      >
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className={`h-16 w-16 shrink-0 rounded-xl border border-[#ded2b7] object-cover ${unavailable ? 'grayscale' : ''}`}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border border-[#174f31]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#174f31]" />
                            </span>
                            <h3 className="text-sm font-semibold leading-snug">{item.name}</h3>
                            {unavailable && (
                              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                                Out of Stock
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <p className="mt-1 line-clamp-2 text-xs text-[#687060]">{item.description}</p>
                          )}
                          <p className="mt-1 text-sm font-medium text-[#167451]">
                            {formatRupees(item.currentPricePaise)}
                          </p>
                        </div>
                      </button>
                      {unavailable ? (
                        <span className="shrink-0 rounded-full border border-neutral-300 bg-neutral-100 px-3 py-1.5 text-[10px] font-bold uppercase text-neutral-500">
                          Unavailable
                        </span>
                      ) : quantity === 0 ? (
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

      {/* Floating Cart Button */}
      {itemCount > 0 && (
        <button
          type="button"
          onClick={async () => {
            if (authUser) {
              setCartOpen(true);
              return;
            }
            try {
              const user = await apiRequest<AuthUser>('/auth/me');
              setAuthUser(user);
              if (user.name && !name) setName(user.name);
              if (user.phone && !phone) setPhone(user.phone);
              if (user.email && !email) setEmail(user.email);
              setCartOpen(true);
            } catch {
              setAuthModalOpen(true);
            }
          }}
          className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-3xl items-center justify-between rounded-2xl bg-[#174f31] px-5 py-4 text-white shadow-xl"
        >
          <span className="flex items-center gap-3">
            <ShoppingBag size={20} />
            <span className="text-sm font-semibold">View cart · {itemCount} items</span>
          </span>
          <span className="text-sm font-bold">{formatRupees(total)} →</span>
        </button>
      )}

      {/* Cart & Place Order Modal */}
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
                  {online ? 'Delivery order' : `Table ${table}`}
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

            <div className="mt-4 space-y-1.5 border-t border-[#d9cba9] pt-4 text-xs text-[#596052]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupees(subtotal)}</span>
              </div>
              {serviceCharge > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge</span>
                  <span>{formatRupees(serviceCharge)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>CGST ({((taxConfig.cgstRateBps ?? 250) / 100).toFixed(2).replace(/\.00$/, '')}%)</span>
                <span>{formatRupees(cgst)}</span>
              </div>
              <div className="flex justify-between">
                <span>SGST ({((taxConfig.sgstRateBps ?? 250) / 100).toFixed(2).replace(/\.00$/, '')}%)</span>
                <span>{formatRupees(sgst)}</span>
              </div>
              <div className="flex justify-between border-t border-[#e2d8c2] pt-2 text-sm font-bold text-[#26352b]">
                <span>Estimated Total</span>
                <span>{formatRupees(total)}</span>
              </div>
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

              <label className="block text-xs font-semibold">
                Email for Thank-You &amp; Receipt (optional)
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"
                  placeholder="guest@example.com"
                />
              </label>

              {online ? (
                <div className="space-y-3 rounded-2xl border border-[#d9cba9] bg-[#f3ecd9]/70 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#174f31]">
                    Delivery Address (Puducherry)
                  </p>
                  <label className="block text-xs font-semibold">
                    House / Flat / Street Address *
                    <input
                      required
                      value={deliveryLine1}
                      onChange={(e) => setDeliveryLine1(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                      placeholder="No. 14, Mission Street"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block text-xs font-semibold">
                      Area / Apartment
                      <input
                        value={deliveryLine2}
                        onChange={(e) => setDeliveryLine2(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                        placeholder="White Town"
                      />
                    </label>
                    <label className="block text-xs font-semibold">
                      Landmark
                      <input
                        value={deliveryLandmark}
                        onChange={(e) => setDeliveryLandmark(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                        placeholder="Near Bharathi Park"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block text-xs font-semibold">
                      City *
                      <input
                        required
                        value={deliveryCity}
                        onChange={(e) => setDeliveryCity(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold">
                      Pincode *
                      <input
                        required
                        inputMode="numeric"
                        maxLength={6}
                        value={deliveryPostalCode}
                        onChange={(e) => setDeliveryPostalCode(e.target.value.replace(/\D/g, ''))}
                        className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                        placeholder="605001"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                !validParamTable && (
                  <label className="block text-xs font-semibold">
                    Table number
                    <select
                      value={table}
                      onChange={(e) => {
                        const next = e.target.value;
                        setTable(next);
                        try {
                          sessionStorage.setItem(TABLE_STORAGE_KEY, next);
                        } catch {}
                      }}
                      className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"
                    >
                      {Array.from({ length: 12 }, (_, idx) => {
                        const code = `T${String(idx + 1).padStart(2, '0')}`;
                        return (
                          <option key={code} value={code}>
                            Table {code}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                )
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
                {submitting ? 'Sending to Kitchen…' : online ? 'Place Delivery Order' : 'Place Order'}
              </button>
              <p className="text-center text-[11px] text-[#6c6c5b]">
                {online
                  ? 'Pay on delivery via Cash or UPI. Track your order status live from kitchen to doorstep.'
                  : `You will be notified when Table ${table}'s order is cooked and ready, and can pay via PhonePe after dining.`}
              </p>
            </form>
          </section>
        </div>
      )}

      {/* Bill & PhonePe Payment Gateway Modal */}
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
                  {activeOrder.paymentStatus === 'PAID' ? 'PhonePe Payment Receipt' : 'Table Bill & PhonePe Pay'}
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
                  <p className="text-sm font-bold">Paid Successfully via PhonePe</p>
                  <p className="text-xs">
                    {activeOrder.payments?.[0]?.providerPaymentId
                      ? `Transaction ID: ${activeOrder.payments[0].providerPaymentId}`
                      : 'Thank you for dining with RASORAA!'}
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
              <div className="space-y-1.5 py-3 text-xs text-[#596052]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatRupees(activeOrder.subtotalPaise ?? activeOrder.totalPaise)}</span>
                </div>
                {(activeOrder.serviceChargePaise ?? 0) > 0 && (
                  <div className="flex justify-between">
                    <span>Service Charge</span>
                    <span>{formatRupees(activeOrder.serviceChargePaise || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>CGST ({((activeOrder.gstRateBps ?? 500) / 200).toFixed(2).replace(/\.00$/, '')}%)</span>
                  <span>{formatRupees(activeOrder.cgstPaise ?? 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>SGST ({((activeOrder.gstRateBps ?? 500) / 200).toFixed(2).replace(/\.00$/, '')}%)</span>
                  <span>{formatRupees(activeOrder.sgstPaise ?? 0)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between py-3.5 text-base font-bold text-[#174f31]">
                <span>Total Bill</span>
                <span>{formatRupees(activeOrder.totalPaise)}</span>
              </div>
            </div>

            {activeOrder.invoice && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printRestaurantBill(
                      {
                        ...activeOrder.invoice!,
                        items: activeOrder.items,
                      },
                      'thermal'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d5c7a6] bg-white py-2.5 text-xs font-semibold text-[#26352b] hover:bg-[#f3ecd9]"
                >
                  <Printer size={14} />
                  <span>Thermal Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printRestaurantBill(
                      {
                        ...activeOrder.invoice!,
                        items: activeOrder.items,
                      },
                      'pdf'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d5c7a6] bg-white py-2.5 text-xs font-semibold text-[#26352b] hover:bg-[#f3ecd9]"
                >
                  <FileDown size={14} />
                  <span>Download PDF</span>
                </button>
              </div>
            )}

            {payMessage && (
              <p role="status" className="mt-4 rounded-xl bg-[#e7f2e8] p-3 text-xs text-[#174f31]">
                {payMessage}
              </p>
            )}

            {activeOrder.paymentStatus !== 'PAID' ? (
              phonePeDemoTxnId ? (
                <div className="mt-5 rounded-2xl border border-[#5f259f]/30 bg-white p-5 shadow-inner">
                  <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#5f259f] text-sm font-bold text-white">
                        पे
                      </span>
                      <div>
                        <p className="text-sm font-bold text-[#5f259f]">PhonePe Checkout</p>
                        <p className="text-[11px] text-neutral-500">Txn: {phonePeDemoTxnId}</p>
                      </div>
                    </div>
                    <span className="font-mono text-base font-bold text-[#26352b]">
                      {formatRupees(activeOrder.totalPaise)}
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-neutral-600">
                    Pay using PhonePe UPI, GPay, Paytm, or Debit/Credit Card. *(Sandbox Demo Mode active until live PhonePe Merchant ID is added to `backend/.env`.)*
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-neutral-700">
                    <div className="flex items-center gap-2 rounded-xl border border-[#5f259f]/30 bg-[#5f259f]/5 p-2.5 font-semibold text-[#5f259f]">
                      <Smartphone size={16} />
                      <span>UPI / PhonePe</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-neutral-200 p-2.5 font-semibold">
                      <CreditCard size={16} />
                      <span>Card / NetBanking</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={paying}
                    onClick={completeSandboxPhonePePayment}
                    className="mt-4 w-full rounded-xl bg-[#5f259f] py-3.5 text-sm font-bold text-white hover:bg-[#4c1d80] disabled:opacity-50"
                  >
                    {paying ? 'Verifying Payment…' : `Complete PhonePe Pay · ${formatRupees(activeOrder.totalPaise)}`}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={paying}
                  onClick={startPhonePePayment}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#5f259f] py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#4c1d80] disabled:opacity-50"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded bg-white text-xs font-extrabold text-[#5f259f]">
                    पे
                  </span>
                  <span>{paying ? 'Connecting to PhonePe…' : `Pay with PhonePe · ${formatRupees(activeOrder.totalPaise)}`}</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => {
                  setBillOpen(false);
                  setActiveOrder(null);
                  try {
                    sessionStorage.removeItem(activeOrderStorageKey);
                  } catch {}
                }}
                className="mt-5 w-full rounded-xl bg-[#174f31] py-3.5 text-sm font-bold text-white"
              >
                Order More Dishes
              </button>
            )}
          </section>
        </div>
      )}

      {/* Swiggy / Zomato-style Dish Preview Sheet */}
      {previewItem && (() => {
        const { item, category } = previewItem;
        const previewQty = cart.find((line) => line.id === item.id)?.quantity ?? 0;
        const previewUnavailable = item.isAvailable === false;
        return (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => setPreviewItem(null)}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="dish-preview-title"
              className="w-full max-w-md overflow-hidden rounded-t-3xl bg-[#f8f4e9] text-[#26352b] shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className={`h-56 w-full object-cover ${previewUnavailable ? 'grayscale' : ''}`}
                  />
                ) : (
                  <div className="flex h-40 w-full flex-col items-center justify-center bg-gradient-to-br from-[#e7f2e8] to-[#e4d9bc]">
                    <img src="/logo.png" alt="RASORAA" className="h-14 w-auto object-contain opacity-90" />
                    <span className="mt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#174f31]">
                      100% Pure Veg &amp; Jain Kitchen
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close dish preview"
                  className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#26352b] shadow-md hover:bg-white"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] border border-[#174f31]">
                    <span className="h-2 w-2 rounded-full bg-[#174f31]" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#16836b]">
                    {category}
                  </span>
                  {item.dietaryTags?.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#e7f2e8] px-2 py-0.5 text-[10px] font-bold uppercase text-[#174f31]"
                    >
                      {tag}
                    </span>
                  ))}
                  {previewUnavailable && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                      Out of Stock
                    </span>
                  )}
                </div>

                <h2 id="dish-preview-title" className="mt-2 font-serif text-2xl font-medium text-[#26352b]">
                  {item.name}
                </h2>
                <p className="mt-1 text-lg font-bold text-[#174f31]">
                  {formatRupees(item.currentPricePaise)}
                </p>

                <p className="mt-3 text-sm leading-relaxed text-[#596052]">
                  {item.description ||
                    'Freshly prepared upon order over living embers using 100% pure vegetarian ingredients.'}
                </p>

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#e2d8c2] pt-4">
                  {previewUnavailable ? (
                    <span className="w-full rounded-xl bg-neutral-200 py-3 text-center text-xs font-bold uppercase text-neutral-600">
                      Currently Unavailable
                    </span>
                  ) : previewQty === 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        changeQuantity(item, category, 1);
                        setPreviewItem(null);
                      }}
                      className="w-full rounded-xl bg-[#174f31] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#143d22]"
                    >
                      Add Item · {formatRupees(item.currentPricePaise)}
                    </button>
                  ) : (
                    <div className="flex w-full items-center justify-between rounded-xl bg-[#174f31] px-4 py-2.5 text-white">
                      <button
                        type="button"
                        onClick={() => changeQuantity(item, category, -1)}
                        className="p-1"
                        aria-label={'Remove one ' + item.name}
                      >
                        <Minus size={18} />
                      </button>
                      <span className="text-sm font-bold">
                        {previewQty} in Cart · {formatRupees(item.currentPricePaise * previewQty)}
                      </span>
                      <button
                        type="button"
                        onClick={() => changeQuantity(item, category, 1)}
                        className="p-1"
                        aria-label={'Add one ' + item.name}
                      >
                        <Plus size={18} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        );
      })()}

      <OtpAuthModal
        open={authModalOpen}
        title="Sign In to Review Cart & Order"
        subtitle="Verify your email or mobile number once to place your order and receive live updates."
        initialName={name}
        initialPhone={phone}
        initialEmail={email}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setAuthUser(user);
          if (user.name) setName(user.name);
          if (user.phone) setPhone(user.phone);
          if (user.email) setEmail(user.email);
          setAuthModalOpen(false);
          setCartOpen(true);
        }}
      />
    </main>
  );
};
