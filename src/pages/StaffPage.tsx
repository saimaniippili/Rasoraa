import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  UtensilsCrossed,
  QrCode,
  CalendarCheck,
  Plus,
  Pencil,
  Trash2,
  Printer,
  RefreshCw,
  CheckCircle2,
  X,
  ArrowUp,
  ArrowDown,
  Lock,
  LogOut,
} from 'lucide-react';
import { apiRequest, formatRupees } from '../lib/api';

type Order = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  channel: string;
  totalPaise: number;
  customerName: string;
  customerPhone: string;
  createdAt: string;
  table?: { code: string; displayName: string } | null;
  items: { itemName: string; quantity: number }[];
};
type Reservation = {
  id: string;
  customerName: string;
  customerPhone: string;
  date: string;
  timeSlot: string;
  guests: number;
  status: string;
  specialRequests?: string | null;
  table?: { code: string; displayName?: string };
};
type Category = { id: string; name: string; slug: string; group: string; sortOrder: number };
type Dish = {
  id: string;
  categoryId: string;
  name: string;
  description?: string | null;
  isAvailable: boolean;
  currentPricePaise: number;
  sortOrder: number;
  category: { id: string; name: string };
};
type RestaurantTable = {
  id: string;
  code: string;
  displayName: string;
  capacity: number;
  isActive: boolean;
};

const orderStatuses = ['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED'];
const reservationStatuses = ['CONFIRMED', 'SEATED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

export const StaffPage: React.FC = () => {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [tab, setTab] = useState<'orders' | 'menu' | 'qr' | 'reservations'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderChannelFilter, setOrderChannelFilter] = useState<'ALL' | 'DINE_IN_QR' | 'ONLINE_DELIVERY'>('ALL');
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  // Menu Add/Edit Modal State
  const [menuSearch, setMenuSearch] = useState('');
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [showDishForm, setShowDishForm] = useState(false);
  const [dishForm, setDishForm] = useState({
    name: '',
    categoryId: '',
    priceRupees: '',
    description: '',
    isAvailable: true,
  });
  const [newCategoryName, setNewCategoryName] = useState('');

  // New Table Form State
  const [newTableCode, setNewTableCode] = useState('');
  const [newTableCapacity, setNewTableCapacity] = useState(4);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [ordersRes, reservationsRes, dishesRes, categoriesRes, tablesRes] = await Promise.all([
        apiRequest<Order[]>('/staff/orders'),
        apiRequest<Reservation[]>('/staff/reservations'),
        apiRequest<Dish[]>('/staff/menu-items'),
        apiRequest<Category[]>('/staff/menu-categories'),
        apiRequest<RestaurantTable[]>('/staff/tables'),
      ]);
      setOrders(ordersRes);
      setReservations(reservationsRes);
      setDishes(dishesRes);
      setCategories(categoriesRes);
      setTables(tablesRes);
      setAuthorized(true);
    } catch (reason) {
      const msg = reason instanceof Error ? reason.message : 'Could not load admin dashboard.';
      if (msg.includes('401') || msg.includes('403') || msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('staff access') || msg.toLowerCase().includes('sign in')) {
        setAuthorized(false);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleOwnerLogin(event: React.FormEvent) {
    event.preventDefault();
    setLoginError('');
    setLoginBusy(true);
    try {
      await apiRequest('/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      setLoginPassword('');
      await load();
    } catch (reason) {
      setLoginError(reason instanceof Error ? reason.message : 'Invalid username or password.');
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleLogout() {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setAuthorized(false);
    setOrders([]);
    setDishes([]);
    setCategories([]);
    setTables([]);
    setReservations([]);
  }

  async function patchAndReload(path: string, body: object, successMsg = 'Saved & synced to main site.') {
    setError('');
    setNotice('');
    try {
      await apiRequest(path, { method: 'PATCH', body: JSON.stringify(body) });
      setNotice(successMsg);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this change.');
    }
  }

  function openCreateDish() {
    setEditingDish(null);
    setDishForm({
      name: '',
      categoryId: categories[0]?.id || '',
      priceRupees: '',
      description: '',
      isAvailable: true,
    });
    setShowDishForm(true);
  }

  function openEditDish(dish: Dish) {
    setEditingDish(dish);
    setDishForm({
      name: dish.name,
      categoryId: dish.categoryId || dish.category.id,
      priceRupees: String(Math.round(dish.currentPricePaise / 100)),
      description: dish.description || '',
      isAvailable: dish.isAvailable,
    });
    setShowDishForm(true);
  }

  async function saveDish(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    const price = Number(dishForm.priceRupees);
    if (!dishForm.name.trim() || !dishForm.categoryId || Number.isNaN(price) || price <= 0) {
      setError('Enter a valid dish name, category, and price in rupees.');
      return;
    }
    try {
      if (editingDish) {
        await apiRequest(`/staff/menu-items/${editingDish.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: dishForm.name.trim(),
            categoryId: dishForm.categoryId,
            priceRupees: price,
            description: dishForm.description.trim(),
            isAvailable: dishForm.isAvailable,
          }),
        });
        setNotice(`Updated "${dishForm.name.trim()}" — live on main site.`);
      } else {
        await apiRequest('/staff/menu-items', {
          method: 'POST',
          body: JSON.stringify({
            name: dishForm.name.trim(),
            categoryId: dishForm.categoryId,
            priceRupees: price,
            description: dishForm.description.trim(),
            isAvailable: dishForm.isAvailable,
          }),
        });
        setNotice(`Added "${dishForm.name.trim()}" — live on main site.`);
      }
      setShowDishForm(false);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to save dish.');
    }
  }

  async function deleteDish(dish: Dish) {
    if (!window.confirm(`Delete "${dish.name}" from the menu?`)) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/staff/menu-items/${dish.id}`, { method: 'DELETE' });
      setNotice(`Removed "${dish.name}" from the main site.`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to delete dish.');
    }
  }

  async function createCategory(event: React.FormEvent) {
    event.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      const created = await apiRequest<Category>('/staff/menu-categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCategoryName.trim() }),
      });
      setNewCategoryName('');
      setNotice(`Category "${created.name}" created.`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to create category.');
    }
  }

  async function deleteCategory(cat: Category) {
    if (!window.confirm(`Delete category "${cat.name}" and all dishes inside it?`)) return;
    try {
      await apiRequest(`/staff/menu-categories/${cat.id}`, { method: 'DELETE' });
      setNotice(`Category "${cat.name}" deleted.`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to delete category.');
    }
  }

  async function addTable(event: React.FormEvent) {
    event.preventDefault();
    if (!newTableCode.trim()) return;
    try {
      await apiRequest('/staff/tables', {
        method: 'POST',
        body: JSON.stringify({ code: newTableCode.trim().toUpperCase(), capacity: newTableCapacity }),
      });
      setNewTableCode('');
      setNotice(`Table ${newTableCode.trim().toUpperCase()} added.`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not add table.');
    }
  }

  async function deleteTable(table: RestaurantTable) {
    if (!window.confirm(`Deactivate table ${table.code}?`)) return;
    try {
      await apiRequest(`/staff/tables/${table.id}`, { method: 'DELETE' });
      setNotice(`Table ${table.code} deactivated.`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update table.');
    }
  }

  const filteredOrders = useMemo(() => {
    if (orderChannelFilter === 'ALL') return orders;
    return orders.filter((o) => o.channel === orderChannelFilter);
  }, [orders, orderChannelFilter]);

  const filteredDishes = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return dishes;
    return dishes.filter(
      (d) => d.name.toLowerCase().includes(q) || d.category.name.toLowerCase().includes(q)
    );
  }, [dishes, menuSearch]);

  const mainOrigin =
    typeof window !== 'undefined'
      ? window.location.origin.replace('://admin.', '://')
      : '';
  const qrUrl = (code: string) => `${mainOrigin}/order?table=${encodeURIComponent(code)}`;
  const qrImg = (code: string) =>
    `https://api.qrserver.com/v1/create-qr-code/?size=220x220&format=svg&data=${encodeURIComponent(qrUrl(code))}`;

  // Owner Username + Password Login Gate
  if (authorized === false) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#e4d9bc] px-4 py-16 text-[#26352b]">
        <section className="w-full max-w-md rounded-3xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 shadow-xl sm:p-8">
          <div className="mb-6 text-center">
            <img src="/logo.png" alt="RASORAA" className="mx-auto mb-3 h-14 w-auto object-contain" />
            <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#e7f2e8] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#174f31]">
              <Lock size={12} />
              <span>Owner Portal</span>
            </div>
            <h1 className="font-serif text-3xl font-semibold">Admin Sign In</h1>
            <p className="mt-1 text-xs text-[#596052]">
              Sign in with your owner username and password to manage Rasoraa.
            </p>
          </div>

          <form onSubmit={handleOwnerLogin} className="space-y-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#354339]">
              Username
              <input
                required
                autoComplete="username"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="rasoraa_admin"
                className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#174f31]"
              />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#354339]">
              Password
              <input
                required
                type="password"
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter owner password"
                className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#174f31]"
              />
            </label>

            {loginError && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-xl bg-[#174f31] py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#143d22] disabled:opacity-50"
            >
              {loginBusy ? 'Signing in…' : 'Open Admin Dashboard'}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#e4d9bc] px-4 pb-16 pt-12 text-[#26352b] sm:px-8 print:bg-white print:pt-4">
      <div className="mx-auto max-w-6xl">
        {/* Top Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16836b]">
              RASORAA · OWNER ADMIN PORTAL
            </p>
            <h1 className="mt-2 font-serif text-4xl">Admin Dashboard</h1>
            <p className="mt-2 text-sm text-[#596052]">
              All edits, price updates, deletions, and order changes reflect immediately on the main website.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#cdbb91] bg-white/60 px-4 py-2 text-sm font-medium hover:bg-white"
            >
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
            <a
              href={mainOrigin || '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#cdbb91] px-4 py-2 text-sm"
            >
              View Main Site
            </a>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="mt-6 flex flex-wrap gap-2 print:hidden" aria-label="Admin sections">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
              tab === 'orders' ? 'bg-[#174f31] text-white' : 'border border-[#cdbb91] bg-[#f8f3e5] text-[#26352b]'
            }`}
          >
            <ClipboardList size={15} />
            <span>Orders ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('menu')}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
              tab === 'menu' ? 'bg-[#174f31] text-white' : 'border border-[#cdbb91] bg-[#f8f3e5] text-[#26352b]'
            }`}
          >
            <UtensilsCrossed size={15} />
            <span>Menu &amp; Prices ({dishes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
              tab === 'qr' ? 'bg-[#174f31] text-white' : 'border border-[#cdbb91] bg-[#f8f3e5] text-[#26352b]'
            }`}
          >
            <QrCode size={15} />
            <span>Table QR Codes ({tables.filter((t) => t.isActive).length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('reservations')}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
              tab === 'reservations'
                ? 'bg-[#174f31] text-white'
                : 'border border-[#cdbb91] bg-[#f8f3e5] text-[#26352b]'
            }`}
          >
            <CalendarCheck size={15} />
            <span>Bookings ({reservations.length})</span>
          </button>
        </nav>

        {error && (
          <div role="alert" className="mt-6 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 print:hidden">
            {error}{' '}
            {error.includes('staff access') || error.includes('Sign in') ? (
              <Link className="font-bold underline" to="/login">
                Sign in with an authorised admin/staff phone.
              </Link>
            ) : null}
          </div>
        )}
        {notice && (
          <p role="status" className="mt-4 rounded-xl bg-[#e7f2e8] px-4 py-2.5 text-sm font-medium text-[#176342] print:hidden">
            {notice}
          </p>
        )}

        {loading && authorized === null ? (
          <p className="mt-8">Checking owner session…</p>
        ) : (
          <div className="mt-6 space-y-8">
            {/* TAB 1: ORDERS */}
            {tab === 'orders' && (
              <section className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-2xl">Live Orders</h2>
                  <div className="flex gap-2 text-xs font-semibold">
                    {(['ALL', 'DINE_IN_QR', 'ONLINE_DELIVERY'] as const).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setOrderChannelFilter(ch)}
                        className={`rounded-full px-3.5 py-1.5 ${
                          orderChannelFilter === ch
                            ? 'bg-[#174f31] text-white'
                            : 'border border-[#d9cba9] bg-white text-[#596052]'
                        }`}
                      >
                        {ch === 'ALL' ? 'All Orders' : ch === 'DINE_IN_QR' ? 'QR Table Orders' : 'Online Delivery'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 divide-y divide-[#e2d8c2]">
                  {filteredOrders.map((order) => (
                    <article
                      key={order.id}
                      className="grid gap-3 py-4 md:grid-cols-[1fr_auto_auto] md:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">
                            {order.orderNumber} · {order.customerName}
                          </p>
                          {order.table?.code && (
                            <span className="rounded-full bg-[#174f31] px-2.5 py-0.5 text-[11px] font-bold text-white">
                              Table {order.table.code}
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              order.paymentStatus === 'PAID'
                                ? 'bg-[#e7f2e8] text-[#174f31]'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {order.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#596052]">
                          {order.channel.replace(/_/g, ' ')} ·{' '}
                          {order.items.map((item) => `${item.quantity}× ${item.itemName}`).join(', ')}
                        </p>
                        <p className="mt-1 text-sm font-medium">
                          {order.customerPhone} · {formatRupees(order.totalPaise)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {order.paymentStatus !== 'PAID' && (
                          <button
                            type="button"
                            onClick={() =>
                              void patchAndReload(
                                `/staff/orders/${order.id}/mark-paid`,
                                {},
                                `${order.orderNumber} marked as paid.`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#174f31] bg-[#e7f2e8] px-3 py-2 text-xs font-bold text-[#174f31]"
                          >
                            <CheckCircle2 size={13} />
                            <span>Mark Paid</span>
                          </button>
                        )}
                        <span className="text-xs font-bold tracking-wide">
                          {order.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <select
                        aria-label={'Update status for ' + order.orderNumber}
                        value=""
                        onChange={(event) =>
                          void patchAndReload(`/staff/orders/${order.id}/status`, {
                            status: event.target.value,
                          })
                        }
                        className="rounded-lg border border-[#d9cba9] bg-white px-3 py-2 text-sm"
                      >
                        <option value="" disabled>
                          Change status
                        </option>
                        {orderStatuses.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </article>
                  ))}
                  {!filteredOrders.length && (
                    <p className="py-6 text-center text-sm text-[#596052]">No orders found.</p>
                  )}
                </div>
              </section>
            )}

            {/* TAB 2: MENU, PRICES & PUSH UP/DOWN REORDER */}
            {tab === 'menu' && (
              <section className="space-y-6">
                {/* Category Order & Management */}
                <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-2xl">Categories (Push Up / Push Down)</h2>
                      <p className="text-xs text-[#596052]">
                        Reorder menu sections or create/remove categories. Changes reflect immediately on the main site.
                      </p>
                    </div>
                    <form onSubmit={createCategory} className="flex gap-2">
                      <input
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="New category name…"
                        className="rounded-xl border border-[#d9cba9] bg-white px-3.5 py-2 text-sm"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-[#174f31] px-4 py-2 text-xs font-bold text-white"
                      >
                        + Category
                      </button>
                    </form>
                  </div>

                  <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {categories.map((cat, idx) => (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
                      >
                        <span className="truncate font-semibold">{cat.name}</span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              void patchAndReload(
                                `/staff/menu-categories/${cat.id}/move`,
                                { direction: 'UP' },
                                `Moved "${cat.name}" up.`
                              )
                            }
                            title="Push Up"
                            className="rounded border border-[#d9cba9] p-1 hover:border-[#174f31] disabled:opacity-30"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === categories.length - 1}
                            onClick={() =>
                              void patchAndReload(
                                `/staff/menu-categories/${cat.id}/move`,
                                { direction: 'DOWN' },
                                `Moved "${cat.name}" down.`
                              )
                            }
                            title="Push Down"
                            className="rounded border border-[#d9cba9] p-1 hover:border-[#174f31] disabled:opacity-30"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteCategory(cat)}
                            title="Delete Category"
                            className="rounded border border-red-200 bg-red-50 p-1 text-red-700 hover:bg-red-100"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dishes & Prices */}
                <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-2xl">Dishes &amp; Prices</h2>
                      <p className="text-xs text-[#596052]">
                        Add, edit, update prices, push up/down within category, toggle availability, or delete.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openCreateDish}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#174f31] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
                    >
                      <Plus size={15} />
                      <span>Add Dish</span>
                    </button>
                  </div>

                  <div className="mt-4">
                    <input
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Search dishes or categories…"
                      className="w-full rounded-xl border border-[#d9cba9] bg-white px-3.5 py-2.5 text-sm sm:max-w-md"
                    />
                  </div>

                  <div className="mt-5 divide-y divide-[#e2d8c2]">
                    {filteredDishes.map((dish) => (
                      <article
                        key={dish.id}
                        className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">{dish.name}</p>
                          <p className="text-xs text-[#596052]">
                            {dish.category.name} ·{' '}
                            <strong className="text-[#174f31]">{formatRupees(dish.currentPricePaise)}</strong>
                            {dish.description ? ` · ${dish.description}` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void patchAndReload(
                                `/staff/menu-items/${dish.id}/move`,
                                { direction: 'UP' },
                                `Moved "${dish.name}" up.`
                              )
                            }
                            title="Push Up"
                            className="rounded-lg border border-[#d9cba9] bg-white p-1.5 hover:border-[#174f31]"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void patchAndReload(
                                `/staff/menu-items/${dish.id}/move`,
                                { direction: 'DOWN' },
                                `Moved "${dish.name}" down.`
                              )
                            }
                            title="Push Down"
                            className="rounded-lg border border-[#d9cba9] bg-white p-1.5 hover:border-[#174f31]"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <label className="flex items-center gap-1.5 px-1 text-xs font-medium">
                            <input
                              type="checkbox"
                              checked={dish.isAvailable}
                              onChange={(event) =>
                                void patchAndReload(`/staff/menu-items/${dish.id}/availability`, {
                                  isAvailable: event.target.checked,
                                })
                              }
                            />
                            {dish.isAvailable ? 'Available' : 'Unavailable'}
                          </label>
                          <button
                            type="button"
                            onClick={() => openEditDish(dish)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#d9cba9] bg-white px-2.5 py-1.5 text-xs font-semibold hover:border-[#174f31]"
                          >
                            <Pencil size={12} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteDish(dish)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            <Trash2 size={12} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* TAB 3: TABLE QR CODE GENERATOR */}
            {tab === 'qr' && (
              <section className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7 print:border-0 print:bg-white print:p-0">
                <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                  <div>
                    <h2 className="font-serif text-2xl">Table QR Code Generator</h2>
                    <p className="text-xs text-[#596052]">
                      Add tables and print QR codes. Guests scanning a QR code are registered to that table and prompted to Sign Up / Log In.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#174f31] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
                  >
                    <Printer size={15} />
                    <span>Print All QR Codes</span>
                  </button>
                </div>

                {/* Add New Table */}
                <form onSubmit={addTable} className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-[#ded2b7] bg-white/70 p-4 print:hidden">
                  <label className="text-xs font-semibold">
                    Table Code (e.g. T21)
                    <input
                      required
                      value={newTableCode}
                      onChange={(e) => setNewTableCode(e.target.value)}
                      placeholder="T21"
                      className="mt-1 block w-32 rounded-lg border border-[#d9cba9] bg-white px-3 py-2 text-sm uppercase"
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    Seats
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={newTableCapacity}
                      onChange={(e) => setNewTableCapacity(Number(e.target.value) || 4)}
                      className="mt-1 block w-24 rounded-lg border border-[#d9cba9] bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#174f31] px-4 py-2 text-xs font-bold text-white"
                  >
                    <Plus size={14} />
                    <span>Add Table &amp; QR</span>
                  </button>
                </form>

                {/* QR Grid */}
                <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-4">
                  {tables
                    .filter((t) => t.isActive)
                    .map((table) => (
                      <article
                        key={table.id}
                        className="break-inside-avoid rounded-2xl border border-[#ded2b7] bg-white p-4 text-center shadow-sm print:rounded-none print:border-black print:shadow-none"
                      >
                        <div className="flex items-center justify-between print:justify-center">
                          <h3 className="font-serif text-lg font-semibold">{table.displayName}</h3>
                          <button
                            type="button"
                            onClick={() => void deleteTable(table)}
                            title="Deactivate table"
                            className="text-red-600 hover:text-red-800 print:hidden"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                        <p className="text-[11px] text-[#596052] print:hidden">{table.capacity} seats</p>
                        <img
                          src={qrImg(table.code)}
                          alt={`QR code for ${table.code}`}
                          loading="lazy"
                          className="mx-auto my-2 aspect-square w-full max-w-40 object-contain"
                        />
                        <p className="break-all text-[9px] text-[#596052] print:text-black">
                          {qrUrl(table.code)}
                        </p>
                      </article>
                    ))}
                </div>
              </section>
            )}

            {/* TAB 4: RESERVATIONS / BOOKINGS */}
            {tab === 'reservations' && (
              <section className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7">
                <h2 className="font-serif text-2xl">Table Bookings &amp; Reservations</h2>
                <div className="mt-4 divide-y divide-[#e2d8c2]">
                  {reservations.map((reservation) => (
                    <article
                      key={reservation.id}
                      className="grid gap-3 py-4 md:grid-cols-[1fr_auto_auto] md:items-center"
                    >
                      <div>
                        <p className="font-semibold">
                          {reservation.customerName} · {reservation.guests} guests
                        </p>
                        <p className="mt-1 text-sm">
                          {reservation.date.slice(0, 10)} · {reservation.timeSlot} ·{' '}
                          <span className="font-semibold text-[#174f31]">
                            {reservation.table?.code ? `Table ${reservation.table.code}` : 'Table pending'}
                          </span>
                        </p>
                        <p className="text-xs text-[#596052]">
                          {reservation.customerPhone}
                          {reservation.specialRequests ? ` · ${reservation.specialRequests}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-bold">{reservation.status}</span>
                      <select
                        aria-label={'Update reservation for ' + reservation.customerName}
                        value=""
                        onChange={(event) =>
                          void patchAndReload(`/staff/reservations/${reservation.id}/status`, {
                            status: event.target.value,
                          })
                        }
                        className="rounded-lg border border-[#d9cba9] bg-white px-3 py-2 text-sm"
                      >
                        <option value="" disabled>
                          Change status
                        </option>
                        {reservationStatuses.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </article>
                  ))}
                  {!reservations.length && (
                    <p className="py-4 text-sm text-[#596052]">No reservations in the next 30 days.</p>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Dish Modal */}
      {showDishForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowDishForm(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-3xl bg-[#f8f4e9] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl">{editingDish ? 'Edit Dish' : 'Add New Dish'}</h2>
              <button type="button" onClick={() => setShowDishForm(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={saveDish} className="mt-4 space-y-3.5">
              <label className="block text-xs font-semibold">
                Dish Name
                <input
                  required
                  value={dishForm.name}
                  onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold">
                Category
                <select
                  required
                  value={dishForm.categoryId}
                  onChange={(e) => setDishForm({ ...dishForm, categoryId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold">
                Price (₹)
                <input
                  required
                  type="number"
                  min={1}
                  value={dishForm.priceRupees}
                  onChange={(e) => setDishForm({ ...dishForm, priceRupees: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold">
                Description
                <textarea
                  rows={2}
                  value={dishForm.description}
                  onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                />
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={dishForm.isAvailable}
                  onChange={(e) => setDishForm({ ...dishForm, isAvailable: e.target.checked })}
                />
                Available for ordering
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#174f31] py-3 text-sm font-bold text-white"
              >
                {editingDish ? 'Save Changes' : 'Add Dish to Menu'}
              </button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};
