import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bike,
  Clock,
  CreditCard,
  MapPin,
  Minus,
  Phone,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { apiRequest, formatRupees } from '../../lib/api';
import { printRestaurantBill } from '../../lib/invoicePrint';
import { OtpAuthModal, type AuthUser } from '../../components/auth/OtpAuthModal';
import { SavedAddressCard } from './SavedAddressCard';
import { AddressFormModal } from './AddressFormModal';
import type {
  DeliverySettings,
  OnlineCartLine,
  OnlineMenuCategory,
  OnlineMenuItem,
  OnlineOrderRecord,
  SavedAddress,
} from './types';

const ACTIVE_DELIVERY_ORDER_KEY = 'rasoraa_active_delivery_order';

const TIMELINE_STEPS = [
  { key: 'CREATED', label: 'Placed' },
  { key: 'CONFIRMED', label: 'Accepted' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'PACKED', label: 'Packed' },
  { key: 'OUT_FOR_DELIVERY', label: 'On the Way' },
  { key: 'COMPLETED', label: 'Delivered' },
];

function getStepIndex(status: string): number {
  if (status === 'READY') return 3;
  const idx = TIMELINE_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

export const OnlineOrderPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [menu, setMenu] = useState<OnlineMenuCategory[]>([]);
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings | null>(null);
  const [taxConfig, setTaxConfig] = useState<{
    restaurantName: string;
    legalName?: string;
    address: string;
    phone?: string;
    gstin: string;
    cgstRateBps: number;
    sgstRateBps: number;
    serviceChargeBps: number;
  }>({
    restaurantName: 'RASORAA',
    address: '39, Ambalathadayar Madam Street, Heritage Town, Pondicherry - 605 001',
    gstin: '',
    cgstRateBps: 250,
    sgstRateBps: 250,
    serviceChargeBps: 0,
  });

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(null);

  const [loading, setLoading] = useState(true);
  const [activeCat, setActiveCat] = useState('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<OnlineCartLine[]>([]);
  const [customizingItem, setCustomizingItem] = useState<{ item: OnlineMenuItem; category: string } | null>(null);
  const [selectedOptIds, setSelectedOptIds] = useState<string[]>([]);
  const [itemNote, setItemNote] = useState('');

  const [cartOpen, setCartOpen] = useState(false);
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentChoice, setPaymentChoice] = useState<'PHONEPE' | 'ON_DELIVERY'>('PHONEPE');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  const [activeOrder, setActiveOrder] = useState<OnlineOrderRecord | null>(null);
  const pollRef = useRef<number | null>(null);

  const loadAddresses = async () => {
    try {
      const list = await apiRequest<SavedAddress[]>('/v1/customers/addresses');
      setAddresses(list);
      setSelectedAddressId((prev) => {
        if (prev && list.some((a) => a.id === prev && a.isServiceable !== false)) return prev;
        const def = list.find((a) => a.isDefault && a.isServiceable !== false);
        const firstServiceable = list.find((a) => a.isServiceable !== false);
        return def?.id || firstServiceable?.id || '';
      });
    } catch {
      setAddresses([]);
    }
  };

  useEffect(() => {
    const syncAuth = () => {
      apiRequest<AuthUser>('/auth/me')
        .then((user) => {
          setAuthUser(user);
          void loadAddresses();
        })
        .catch(() => {
          setAuthUser(null);
          setAddresses([]);
        });
    };
    syncAuth();
    window.addEventListener('rasoraa-auth-changed', syncAuth);
    return () => window.removeEventListener('rasoraa-auth-changed', syncAuth);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<OnlineMenuCategory[]>('/menu'),
      apiRequest<typeof taxConfig>('/menu/tax-config').catch(() => null),
      apiRequest<DeliverySettings>('/v1/delivery/settings').catch(() => null),
    ])
      .then(([menuRes, taxRes, delRes]) => {
        if (!active) return;
        setMenu(menuRes);
        if (taxRes) setTaxConfig(taxRes);
        if (delRes) setDeliverySettings(delRes);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    try {
      const savedOrderId = sessionStorage.getItem(ACTIVE_DELIVERY_ORDER_KEY);
      if (savedOrderId) {
        apiRequest<OnlineOrderRecord>(`/orders/${savedOrderId}/status`)
          .then((ord) => {
            if (active) setActiveOrder(ord);
          })
          .catch(() => undefined);
      }
    } catch {}

    return () => {
      active = false;
    };
  }, []);

  // Verify PhonePe callback return (?phonepeOrder=...&txn=...)
  useEffect(() => {
    const orderId = params.get('phonepeOrder');
    const txnId = params.get('txn');
    if (orderId && txnId) {
      apiRequest<OnlineOrderRecord>(`/orders/${orderId}/phonepe/verify`, {
        method: 'POST',
        body: JSON.stringify({ merchantTransactionId: txnId }),
      })
        .then((verified) => {
          setActiveOrder(verified);
          try {
            sessionStorage.setItem(ACTIVE_DELIVERY_ORDER_KEY, verified.id);
          } catch {}
          setParams({}, { replace: true });
        })
        .catch(() => undefined);
    }
  }, [params, setParams]);

  // Poll active order status every 5 seconds
  useEffect(() => {
    if (!activeOrder) return;
    if (['COMPLETED', 'CANCELLED', 'REJECTED'].includes(activeOrder.status)) return;
    pollRef.current = window.setInterval(() => {
      apiRequest<OnlineOrderRecord>(`/orders/${activeOrder.id}/status`)
        .then((latest) => setActiveOrder(latest))
        .catch(() => undefined);
    }, 5000);
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, [activeOrder?.id, activeOrder?.status]);

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) || null,
    [addresses, selectedAddressId],
  );

  const visibleCategories = useMemo(
    () =>
      menu
        .filter((cat) => activeCat === 'All' || cat.name === activeCat)
        .map((cat) => ({
          ...cat,
          items: cat.items.filter((i) =>
            i.name.toLowerCase().includes(search.trim().toLowerCase()),
          ),
        }))
        .filter((cat) => cat.items.length > 0),
    [menu, activeCat, search],
  );

  const itemCount = cart.reduce((s, l) => s + l.quantity, 0);
  const foodSubtotalPaise = cart.reduce(
    (s, l) => s + (l.unitPricePaise + l.optionsPaise) * l.quantity,
    0,
  );
  const packagingPaise =
    foodSubtotalPaise > 0 ? deliverySettings?.packagingChargePaise ?? 0 : 0;
  const freeThreshold = deliverySettings?.freeDeliveryThresholdPaise ?? 0;
  const deliveryFeePaise =
    foodSubtotalPaise === 0
      ? 0
      : freeThreshold > 0 && foodSubtotalPaise >= freeThreshold
      ? 0
      : deliverySettings?.deliveryFeePaise ?? 4000;
  const cgstPaise = Math.round((foodSubtotalPaise * (taxConfig.cgstRateBps ?? 250)) / 10000);
  const sgstPaise = Math.round((foodSubtotalPaise * (taxConfig.sgstRateBps ?? 250)) / 10000);
  const estimatedTotalPaise = foodSubtotalPaise + packagingPaise + deliveryFeePaise + cgstPaise + sgstPaise;

  const openAddOrCustomize = (item: OnlineMenuItem, category: string) => {
    if (!item.isAvailable) return;
    if (item.optionGroups && item.optionGroups.length > 0) {
      const defaults = item.optionGroups.flatMap((g) =>
        g.options.filter((o) => o.isDefault).map((o) => o.id),
      );
      setSelectedOptIds(defaults);
      setItemNote('');
      setCustomizingItem({ item, category });
      return;
    }
    addToCart(item, category, [], [], 0, '');
  };

  const addToCart = (
    item: OnlineMenuItem,
    category: string,
    optIds: string[],
    optLabels: string[],
    optionsPaise: number,
    specialInstructions: string,
  ) => {
    const cartKey = `${item.id}::${[...optIds].sort().join(',')}::${specialInstructions}`;
    setCart((prev) => {
      const existing = prev.find((l) => l.cartKey === cartKey);
      if (existing) {
        return prev.map((l) => (l.cartKey === cartKey ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          cartKey,
          menuItemId: item.id,
          name: item.name,
          category,
          unitPricePaise: item.currentPricePaise,
          optionsPaise,
          selectedOptionIds: optIds,
          selectedOptionLabels: optLabels,
          specialInstructions: specialInstructions || undefined,
          quantity: 1,
        },
      ];
    });
  };

  const changeCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.cartKey === cartKey ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );
  };

  const handleOpenCheckout = () => {
    setCheckoutError('');
    if (!authUser) {
      setAuthModalOpen(true);
      return;
    }
    setCartOpen(true);
  };

  const handlePlaceDeliveryOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || cart.length === 0) return;
    setCheckoutError('');

    if (!authUser) {
      setAuthModalOpen(true);
      return;
    }
    if (!selectedAddress) {
      setCheckoutError('Please select or add a serviceable delivery address within 7 km.');
      return;
    }
    if (selectedAddress.isServiceable === false) {
      setCheckoutError(selectedAddress.unserviceableReason || 'Selected address is outside our 7 km zone.');
      return;
    }
    if (deliverySettings && foodSubtotalPaise < deliverySettings.minOrderPaise) {
      setCheckoutError(
        `Minimum order value for home delivery is ${formatRupees(deliverySettings.minOrderPaise)}.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiRequest<OnlineOrderRecord>('/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          channel: 'ONLINE_DELIVERY',
          paymentMethod: paymentChoice,
          customerName: selectedAddress.recipient,
          customerPhone: selectedAddress.phone,
          ...(authUser.email ? { customerEmail: authUser.email } : {}),
          addressId: selectedAddress.id,
          notes: deliveryNotes.trim() || undefined,
          items: cart.map((l) => ({
            menuItemId: l.menuItemId,
            quantity: l.quantity,
            ...(l.selectedOptionIds.length ? { selectedOptionIds: l.selectedOptionIds } : {}),
            ...(l.specialInstructions ? { specialInstructions: l.specialInstructions } : {}),
          })),
        }),
      });

      if (paymentChoice === 'PHONEPE') {
        const init = await apiRequest<{
          mode?: 'PHONEPE' | 'SANDBOX_DEMO';
          redirectUrl?: string;
          merchantTransactionId?: string;
        }>(`/orders/${created.id}/phonepe/initiate`, {
          method: 'POST',
          body: JSON.stringify({
            redirectUrl: `${window.location.origin}/online-order?phonepeOrder=${created.id}`,
          }),
        });
        if (init.mode === 'PHONEPE' && init.redirectUrl) {
          try {
            sessionStorage.setItem(ACTIVE_DELIVERY_ORDER_KEY, created.id);
          } catch {}
          window.location.href = init.redirectUrl;
          return;
        }
        if (init.merchantTransactionId) {
          const verified = await apiRequest<OnlineOrderRecord>(`/orders/${created.id}/phonepe/verify`, {
            method: 'POST',
            body: JSON.stringify({ merchantTransactionId: init.merchantTransactionId }),
          });
          setActiveOrder(verified);
        } else {
          setActiveOrder(created);
        }
      } else {
        setActiveOrder(created);
      }

      try {
        sessionStorage.setItem(ACTIVE_DELIVERY_ORDER_KEY, created.id);
      } catch {}
      setCart([]);
      setCartOpen(false);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Could not place delivery order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintInvoice = () => {
    if (!activeOrder) return;
    printRestaurantBill({
      restaurantName: taxConfig.legalName || taxConfig.restaurantName,
      restaurantAddress: taxConfig.address,
      gstin: taxConfig.gstin,
      invoiceNumber: activeOrder.invoice?.invoiceNumber,
      orderNumber: activeOrder.orderNumber,
      customerName: activeOrder.deliveryAddress?.recipient || authUser?.name || 'Guest',
      customerPhone: activeOrder.deliveryAddress?.phone || authUser?.phone || '',
      issuedAt: activeOrder.invoice?.issuedAt || new Date().toISOString(),
      paymentMethod: activeOrder.paymentMethod,
      paymentStatus: activeOrder.paymentStatus,
      subtotalPaise: activeOrder.subtotalPaise,
      discountPaise: activeOrder.discountPaise,
      serviceChargePaise: activeOrder.serviceChargePaise,
      gstRateBps: activeOrder.gstRateBps,
      cgstPaise: activeOrder.cgstPaise,
      sgstPaise: activeOrder.sgstPaise,
      totalPaise: activeOrder.totalPaise,
      items: activeOrder.items,
    }, 'pdf');
  };

  return (
    <main className="min-h-screen bg-[#f5f0e2] pb-28 text-[#26352b]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#d9cba9] bg-[#f5f0e2]/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <Link to="/" aria-label="Go to RASORAA home page" className="group flex items-center gap-3">
            <img
              src="/logo.png"
              alt="RASORAA"
              className="h-10 w-12 object-contain transition-transform group-hover:scale-105"
            />
            <div>
              <p className="font-serif text-lg tracking-[0.14em] group-hover:text-[#174f31]">RASORAA</p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#756548]">
                Direct Home Delivery · Puducherry
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!authUser) {
                  setAuthModalOpen(true);
                } else {
                  setEditingAddress(null);
                  setAddressModalOpen(true);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#174f31]/30 bg-[#e7f2e8] px-3 py-1.5 text-xs font-semibold text-[#174f31]"
            >
              <Bike size={14} />
              <span className="max-w-[140px] truncate">
                {selectedAddress
                  ? `${selectedAddress.label || 'HOME'} · ${selectedAddress.postalCode}`
                  : 'Set Delivery Address'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-4 pt-6">
        {/* Address & Zone Bar */}
        <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <MapPin size={18} className="mt-0.5 shrink-0 text-[#174f31]" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#174f31]">
                  Delivering within {deliverySettings?.maxRadiusKm ?? 7} km of Heritage Town
                </p>
                {selectedAddress ? (
                  <p className="mt-0.5 text-xs text-[#465347]">
                    <strong>{selectedAddress.label || 'HOME'}:</strong> {selectedAddress.line1},{' '}
                    {selectedAddress.city} – {selectedAddress.postalCode}
                    {typeof selectedAddress.distanceKm === 'number' &&
                      ` (${selectedAddress.distanceKm.toFixed(1)} km away)`}
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-[#596258]">
                    {authUser
                      ? 'Add or select a saved delivery address for 1-click checkout.'
                      : 'Sign in with Email OTP to load your saved delivery addresses.'}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!authUser) {
                  setAuthModalOpen(true);
                } else {
                  setEditingAddress(null);
                  setAddressModalOpen(true);
                }
              }}
              className="rounded-full border border-[#174f31] px-3.5 py-1.5 text-xs font-semibold text-[#174f31] hover:bg-[#174f31] hover:text-white"
            >
              {authUser ? (addresses.length ? '+ Add New Address' : 'Add Address') : 'Sign In for Saved Addresses'}
            </button>
          </div>

          {deliverySettings && !deliverySettings.onlineOrderingEnabled && (
            <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              Online delivery is currently paused by the restaurant. Please check back shortly.
            </p>
          )}
          {deliverySettings?.busyMode && deliverySettings.onlineOrderingEnabled && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              Kitchen is experiencing high demand — estimated delivery time may be slightly longer (~
              {deliverySettings.defaultPrepMinutes + 20} mins).
            </p>
          )}
        </div>

        {/* Live Order Tracking Timeline */}
        {activeOrder && (
          <div className="mt-5 rounded-2xl border border-[#174f31]/30 bg-[#f8f3e5] p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#174f31]">
                  {activeOrder.orderNumber} · HOME DELIVERY ({activeOrder.paymentMethod})
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#26352b]">
                  {activeOrder.status === 'COMPLETED'
                    ? 'Order Delivered — Enjoy Your Meal!'
                    : activeOrder.status === 'OUT_FOR_DELIVERY'
                    ? 'Rider is on the way to your doorstep'
                    : activeOrder.status === 'PACKED' || activeOrder.status === 'READY'
                    ? 'Order packed & awaiting rider pickup'
                    : activeOrder.status === 'PREPARING'
                    ? 'Chef is preparing your dishes'
                    : activeOrder.status === 'CONFIRMED'
                    ? 'Accepted by RASORAA kitchen'
                    : 'Order sent to kitchen'}
                </h2>
                {activeOrder.estimatedDeliveryAt && activeOrder.status !== 'COMPLETED' && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#596258]">
                    <Clock size={13} />
                    <span>
                      Estimated arrival:{' '}
                      {new Date(activeOrder.estimatedDeliveryAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </p>
                )}
              </div>

              {(activeOrder.paymentStatus === 'PAID' || activeOrder.invoice) && (
                <button
                  type="button"
                  onClick={handlePrintInvoice}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#174f31] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Printer size={14} />
                  <span>GST Invoice</span>
                </button>
              )}
            </div>

            {/* Stepper */}
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {TIMELINE_STEPS.map((step, idx) => {
                const currentIdx = getStepIndex(activeOrder.status);
                const done = idx <= currentIdx;
                return (
                  <div
                    key={step.key}
                    className={`rounded-xl border px-2 py-2 text-center text-[11px] font-semibold ${
                      done
                        ? 'border-[#174f31] bg-[#174f31] text-white'
                        : 'border-[#d5c7a6] bg-white/70 text-[#6c6c5b]'
                    }`}
                  >
                    {step.label}
                  </div>
                );
              })}
            </div>

            {activeOrder.deliveryAssignment?.partner && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d5c7a6] bg-white p-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <UserCheck size={16} className="text-[#174f31]" />
                  <div>
                    <p className="font-bold text-[#26352b]">
                      Delivery Partner: {activeOrder.deliveryAssignment.partner.name}
                    </p>
                    <p className="text-[#596258]">
                      {activeOrder.deliveryAssignment.partner.vehicleType}
                      {activeOrder.deliveryAssignment.partner.vehicleNumber
                        ? ` · ${activeOrder.deliveryAssignment.partner.vehicleNumber}`
                        : ''}
                    </p>
                  </div>
                </div>
                <a
                  href={`tel:${activeOrder.deliveryAssignment.partner.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#e7f2e8] px-3 py-1.5 font-semibold text-[#174f31]"
                >
                  <Phone size={12} />
                  <span>Call Rider</span>
                </a>
              </div>
            )}
          </div>
        )}

        {/* Search & Category Tabs */}
        <div className="mt-6 space-y-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#756548]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pure-veg dishes, starters, curries…"
              className="w-full rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] py-3 pl-10 pr-4 text-sm text-[#26352b] focus:border-[#174f31] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {['All', ...menu.map((c) => c.name)].map((catName) => (
              <button
                key={catName}
                type="button"
                onClick={() => setActiveCat(catName)}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeCat === catName
                    ? 'border-[#174f31] bg-[#174f31] text-white'
                    : 'border-[#d5c7a6] bg-[#f8f3e5] text-[#26352b]'
                }`}
              >
                {catName}
              </button>
            ))}
          </div>
        </div>

        {/* Menu List */}
        {loading ? (
          <div className="mt-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 animate-pulse rounded-2xl bg-[#e9dfc7]" />
            ))}
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {visibleCategories.map((cat) => (
              <div key={cat.id} className="space-y-3">
                <h2 className="border-b border-[#d5c7a6] pb-1.5 font-serif text-xl text-[#26352b]">
                  {cat.name}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {cat.items.map((item) => {
                    const matchingLines = cart.filter((l) => l.menuItemId === item.id);
                    const qtyInCart = matchingLines.reduce((s, l) => s + l.quantity, 0);
                    return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-3.5 ${
                        !item.isAvailable ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-16 w-16 shrink-0 rounded-xl object-cover"
                            loading="lazy"
                          />
                        )}
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm border border-[#174f31]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#174f31]" />
                            </span>
                            <h3 className="text-sm font-semibold text-[#26352b]">{item.name}</h3>
                          </div>
                          {item.description && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-[#596258]">{item.description}</p>
                          )}
                          <p className="mt-1.5 text-sm font-bold text-[#174f31]">
                            {formatRupees(item.currentPricePaise)}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {!item.isAvailable ? (
                          <span className="rounded-lg bg-neutral-200 px-2.5 py-1 text-[10px] font-bold uppercase text-neutral-600">
                            Out of Stock
                          </span>
                        ) : qtyInCart > 0 ? (
                          <div className="inline-flex items-center gap-2 rounded-xl border border-[#174f31] bg-[#174f31] px-2 py-1 text-white shadow-sm">
                            <button
                              type="button"
                              onClick={() => changeCartQty(matchingLines[matchingLines.length - 1].cartKey, -1)}
                              aria-label={`Remove one ${item.name}`}
                              className="rounded-md p-1 hover:bg-white/15"
                            >
                              <Minus size={13} />
                            </button>
                            <span className="min-w-[16px] text-center text-xs font-bold">{qtyInCart}</span>
                            <button
                              type="button"
                              onClick={() => {
                                if (item.optionGroups && item.optionGroups.length > 0) {
                                  openAddOrCustomize(item, cat.name);
                                } else {
                                  changeCartQty(matchingLines[0].cartKey, 1);
                                }
                              }}
                              aria-label={`Add one ${item.name}`}
                              className="rounded-md p-1 hover:bg-white/15"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openAddOrCustomize(item, cat.name)}
                            className="rounded-xl border border-[#174f31] bg-white px-3.5 py-1.5 text-xs font-bold text-[#174f31] hover:bg-[#174f31] hover:text-white"
                          >
                            {item.optionGroups && item.optionGroups.length > 0 ? 'Customize' : 'ADD'}
                          </button>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Floating Cart Bar */}
      {itemCount > 0 && (
        <div className="fixed bottom-4 left-0 right-0 z-40 px-4">
          <div className="mx-auto flex max-w-4xl items-center justify-between rounded-2xl bg-[#174f31] px-5 py-3.5 text-white shadow-2xl">
            <div>
              <p className="text-xs font-semibold text-[#e2cca6]">
                {itemCount} {itemCount === 1 ? 'item' : 'items'} in delivery cart
              </p>
              <p className="text-base font-bold">{formatRupees(foodSubtotalPaise)} + taxes &amp; delivery</p>
            </div>
            <button
              type="button"
              onClick={handleOpenCheckout}
              className="inline-flex items-center gap-2 rounded-xl bg-[#f8f3e5] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#174f31]"
            >
              <ShoppingBag size={15} />
              <span>Checkout</span>
            </button>
          </div>
        </div>
      )}

      {/* Item Customization Modal */}
      {customizingItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
          onClick={() => setCustomizingItem(null)}
        >
          <section
            className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[#f8f4e9] p-5 text-[#26352b] shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-serif text-xl font-semibold">{customizingItem.item.name}</h3>
                <p className="text-xs text-[#596258]">
                  Base price {formatRupees(customizingItem.item.currentPricePaise)}
                </p>
              </div>
              <button type="button" onClick={() => setCustomizingItem(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {customizingItem.item.optionGroups?.map((group) => (
                <div key={group.id} className="rounded-xl border border-[#d5c7a6] bg-white p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#174f31]">
                    {group.name} {group.isRequired ? '(Required)' : ''}
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {group.options.map((opt) => {
                      const checked = selectedOptIds.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className="flex cursor-pointer items-center justify-between text-xs"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type={group.maxSelect === 1 ? 'radio' : 'checkbox'}
                              name={group.id}
                              checked={checked}
                              onChange={() => {
                                if (group.maxSelect === 1) {
                                  const groupIds = new Set(group.options.map((o) => o.id));
                                  setSelectedOptIds((prev) => [
                                    ...prev.filter((id) => !groupIds.has(id)),
                                    opt.id,
                                  ]);
                                } else {
                                  setSelectedOptIds((prev) =>
                                    prev.includes(opt.id)
                                      ? prev.filter((id) => id !== opt.id)
                                      : [...prev, opt.id],
                                  );
                                }
                              }}
                            />
                            <span>{opt.name}</span>
                          </span>
                          {opt.priceDeltaPaise > 0 && (
                            <span className="font-semibold">+{formatRupees(opt.priceDeltaPaise)}</span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}

              <label className="block text-xs font-semibold">
                Special Cooking Instructions (optional)
                <input
                  value={itemNote}
                  onChange={(e) => setItemNote(e.target.value)}
                  placeholder="Less spicy, Jain preparation, etc."
                  className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2 text-xs"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  const allOpts =
                    customizingItem.item.optionGroups?.flatMap((g) => g.options) ?? [];
                  const chosen = allOpts.filter((o) => selectedOptIds.includes(o.id));
                  const delta = chosen.reduce((s, o) => s + o.priceDeltaPaise, 0);
                  addToCart(
                    customizingItem.item,
                    customizingItem.category,
                    chosen.map((c) => c.id),
                    chosen.map((c) => c.name),
                    delta,
                    itemNote.trim(),
                  );
                  setCustomizingItem(null);
                }}
                className="w-full rounded-xl bg-[#174f31] py-3 text-sm font-bold text-white"
              >
                Add Customized Item to Cart
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Checkout Drawer with Saved Addresses + Bill + Payment */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
          onClick={() => setCartOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[#f8f4e9] p-5 text-[#26352b] shadow-2xl sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#174f31]">
                  HOME DELIVERY CHECKOUT
                </p>
                <h2 className="mt-1 font-serif text-2xl">Review &amp; Place Order</h2>
              </div>
              <button type="button" onClick={() => setCartOpen(false)}>
                <X size={20} />
              </button>
            </div>

            {/* Cart Items */}
            <div className="mt-4 divide-y divide-[#e2d8c2]">
              {cart.map((line) => (
                <div key={line.cartKey} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm font-semibold">{line.name}</p>
                    {line.selectedOptionLabels.length > 0 && (
                      <p className="text-[11px] text-[#596258]">{line.selectedOptionLabels.join(', ')}</p>
                    )}
                    <p className="text-xs text-[#687060]">
                      {formatRupees(line.unitPricePaise + line.optionsPaise)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => changeCartQty(line.cartKey, -1)}>
                      <Minus size={14} />
                    </button>
                    <span className="text-sm font-semibold">{line.quantity}</span>
                    <button type="button" onClick={() => changeCartQty(line.cartKey, 1)}>
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handlePlaceDeliveryOrder} className="mt-4 space-y-4">
              {/* Saved Delivery Addresses */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#174f31]">
                    1. Select Delivery Address
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAddress(null);
                      setAddressModalOpen(true);
                    }}
                    className="text-xs font-semibold text-[#174f31] underline"
                  >
                    + Add New Address
                  </button>
                </div>

                {addresses.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#c5a880] bg-[#fffaf0] p-4 text-center text-xs text-[#596258]">
                    No saved addresses yet. Add your address once — it will be saved permanently to your account.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {addresses.map((addr) => (
                      <SavedAddressCard
                        key={addr.id}
                        address={addr}
                        selected={selectedAddressId === addr.id}
                        onSelect={() => setSelectedAddressId(addr.id)}
                        onEdit={() => {
                          setEditingAddress(addr);
                          setAddressModalOpen(true);
                        }}
                        onSetDefault={async () => {
                          await apiRequest(`/v1/customers/addresses/${addr.id}/default`, {
                            method: 'PATCH',
                          });
                          await loadAddresses();
                        }}
                        onDelete={async () => {
                          await apiRequest(`/v1/customers/addresses/${addr.id}`, {
                            method: 'DELETE',
                          });
                          await loadAddresses();
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Delivery Instructions */}
              <label className="block text-xs font-semibold">
                2. Delivery Instructions (optional)
                <input
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Ring bell, leave at gate, call on arrival…"
                  className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2.5 text-xs"
                />
              </label>

              {/* Bill Summary */}
              <div className="space-y-1.5 rounded-2xl border border-[#d9cba9] bg-white p-3.5 text-xs text-[#596052]">
                <p className="mb-1 font-bold uppercase tracking-wider text-[#174f31]">3. Bill Summary</p>
                <div className="flex justify-between">
                  <span>Food Subtotal</span>
                  <span>{formatRupees(foodSubtotalPaise)}</span>
                </div>
                {packagingPaise > 0 && (
                  <div className="flex justify-between">
                    <span>Packaging Charge</span>
                    <span>{formatRupees(packagingPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Fee</span>
                  <span>{deliveryFeePaise === 0 ? 'FREE' : formatRupees(deliveryFeePaise)}</span>
                </div>
                <div className="flex justify-between">
                  <span>CGST</span>
                  <span>{formatRupees(cgstPaise)}</span>
                </div>
                <div className="flex justify-between">
                  <span>SGST</span>
                  <span>{formatRupees(sgstPaise)}</span>
                </div>
                <div className="flex justify-between border-t border-[#e2d8c2] pt-2 text-sm font-bold text-[#26352b]">
                  <span>Total Payable</span>
                  <span>{formatRupees(estimatedTotalPaise)}</span>
                </div>
              </div>

              {/* Payment Method */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#174f31]">4. Payment Method</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentChoice('PHONEPE')}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-bold ${
                      paymentChoice === 'PHONEPE'
                        ? 'border-[#5f259f] bg-[#5f259f] text-white'
                        : 'border-[#d5c7a6] bg-white text-[#26352b]'
                    }`}
                  >
                    <Smartphone size={14} />
                    <span>UPI / PhonePe</span>
                  </button>
                  <button
                    type="button"
                    disabled={deliverySettings?.codEnabled === false}
                    onClick={() => setPaymentChoice('ON_DELIVERY')}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-bold disabled:opacity-40 ${
                      paymentChoice === 'ON_DELIVERY'
                        ? 'border-[#174f31] bg-[#174f31] text-white'
                        : 'border-[#d5c7a6] bg-white text-[#26352b]'
                    }`}
                  >
                    <CreditCard size={14} />
                    <span>Cash on Delivery</span>
                  </button>
                </div>
              </div>

              {checkoutError && (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {checkoutError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !cart.length}
                className="w-full rounded-xl bg-[#174f31] py-3.5 text-sm font-bold text-white hover:bg-[#123d26] disabled:opacity-50"
              >
                {submitting
                  ? 'Placing Delivery Order…'
                  : paymentChoice === 'PHONEPE'
                  ? `Pay ${formatRupees(estimatedTotalPaise)} via PhonePe`
                  : `Place COD Order (${formatRupees(estimatedTotalPaise)})`}
              </button>
            </form>
          </section>
        </div>
      )}

      <AddressFormModal
        open={addressModalOpen}
        initial={editingAddress}
        defaultRecipient={authUser?.name || ''}
        defaultPhone={authUser?.phone || ''}
        onClose={() => setAddressModalOpen(false)}
        onSaved={(saved) => {
          setAddressModalOpen(false);
          setSelectedAddressId(saved.id);
          void loadAddresses();
        }}
      />

      <OtpAuthModal
        open={authModalOpen}
        title="Sign In to Order Online"
        subtitle="Verify your email once to save delivery addresses and track your order live."
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setAuthUser(user);
          setAuthModalOpen(false);
          void loadAddresses();
        }}
      />
    </main>
  );
};
