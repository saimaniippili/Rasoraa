import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, formatRupees } from '../lib/api';

type Order = { id: string; orderNumber: string; status: string; channel: string; totalPaise: number; customerName: string; customerPhone: string; items: { itemName: string; quantity: number }[] };
type Reservation = { id: string; customerName: string; customerPhone: string; date: string; timeSlot: string; guests: number; status: string; table?: { code: string } };
type Dish = { id: string; name: string; isAvailable: boolean; currentPricePaise: number; category: { name: string } };

const orderStatuses = ['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED'];
const reservationStatuses = ['CONFIRMED', 'SEATED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

export const StaffPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true); setError('');
    try {
      const [ordersResult, reservationsResult, dishesResult] = await Promise.all([
        apiRequest<Order[]>('/staff/orders'), apiRequest<Reservation[]>('/staff/reservations'), apiRequest<Dish[]>('/staff/menu-items'),
      ]);
      setOrders(ordersResult); setReservations(reservationsResult); setDishes(dishesResult);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load staff tools.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function update(path: string, body: object) {
    try { await apiRequest(path, { method: 'PATCH', body: JSON.stringify(body) }); setNotice('Saved.'); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save this change.'); }
  }

  return <main className="min-h-screen bg-[#e4d9bc] px-4 pb-16 pt-28 text-[#26352b] sm:px-8"><div className="mx-auto max-w-6xl">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16836b]">RASORAA · OPERATIONS</p><h1 className="mt-2 font-serif text-4xl">Staff dashboard</h1><p className="mt-2 text-sm text-[#596052]">Manage live orders, reservations, and dish availability.</p></div><Link to="/" className="rounded-full border border-[#cdbb91] px-4 py-2 text-sm">Back to site</Link></div>
    {error && <div role="alert" className="mt-6 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">{error} {error.includes('staff access') || error.includes('Sign in') ? <Link className="font-bold underline" to="/login">Sign in with an authorised staff phone.</Link> : null}</div>}
    {notice && <p role="status" className="mt-4 text-sm text-[#176342]">{notice}</p>}
    {loading ? <p className="mt-8">Loading staff data…</p> : <div className="mt-8 space-y-8">
      <section className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7"><h2 className="font-serif text-2xl">Orders</h2><div className="mt-4 divide-y divide-[#e2d8c2]">{orders.map((order) => <article key={order.id} className="grid gap-3 py-4 md:grid-cols-[1fr_auto_auto] md:items-center"><div><p className="font-semibold">{order.orderNumber} · {order.customerName}</p><p className="mt-1 text-xs text-[#596052]">{order.channel.replace(/_/g, ' ')} · {order.items.map((item) => `${item.quantity}× ${item.itemName}`).join(', ')}</p><p className="mt-1 text-sm">{order.customerPhone} · {formatRupees(order.totalPaise)}</p></div><span className="text-xs font-bold tracking-wide">{order.status.replace(/_/g, ' ')}</span><select aria-label={'Update status for ' + order.orderNumber} value="" onChange={(event) => void update(`/staff/orders/${order.id}/status`, { status: event.target.value })} className="rounded-lg border border-[#d9cba9] bg-white px-3 py-2 text-sm"><option value="" disabled>Change status</option>{orderStatuses.map((status) => <option key={status}>{status}</option>)}</select></article>)}{!orders.length && <p className="py-4 text-sm text-[#596052]">No orders yet.</p>}</div></section>
      <section className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7"><h2 className="font-serif text-2xl">Reservations</h2><div className="mt-4 divide-y divide-[#e2d8c2]">{reservations.map((reservation) => <article key={reservation.id} className="grid gap-3 py-4 md:grid-cols-[1fr_auto_auto] md:items-center"><div><p className="font-semibold">{reservation.customerName} · {reservation.guests} guests</p><p className="mt-1 text-sm">{reservation.date.slice(0, 10)} · {reservation.timeSlot} · {reservation.table?.code ?? 'Table pending'}</p><p className="text-xs text-[#596052]">{reservation.customerPhone}</p></div><span className="text-xs font-bold">{reservation.status}</span><select aria-label={'Update reservation for ' + reservation.customerName} value="" onChange={(event) => void update(`/staff/reservations/${reservation.id}/status`, { status: event.target.value })} className="rounded-lg border border-[#d9cba9] bg-white px-3 py-2 text-sm"><option value="" disabled>Change status</option>{reservationStatuses.map((status) => <option key={status}>{status}</option>)}</select></article>)}{!reservations.length && <p className="py-4 text-sm text-[#596052]">No reservations in the next 30 days.</p>}</div></section>
      <section className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7"><h2 className="font-serif text-2xl">Menu availability</h2><div className="mt-4 divide-y divide-[#e2d8c2]">{dishes.map((dish) => <article key={dish.id} className="flex items-center justify-between gap-4 py-3"><div><p className="text-sm font-semibold">{dish.name}</p><p className="text-xs text-[#596052]">{dish.category.name} · {formatRupees(dish.currentPricePaise)}</p></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={dish.isAvailable} onChange={(event) => void update(`/staff/menu-items/${dish.id}/availability`, { isAvailable: event.target.checked })}/>{dish.isAvailable ? 'Available' : 'Unavailable'}</label></article>)}</div></section>
    </div>}
  </div></main>;
};
