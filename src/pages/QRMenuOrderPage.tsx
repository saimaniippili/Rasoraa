import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Minus, Plus, Search, ShoppingBag, X, MapPin, Utensils, ChevronDown } from 'lucide-react';
import { apiRequest, formatRupees } from '../lib/api';

type MenuItem = { id: string; name: string; description?: string | null; currentPricePaise: number; dietaryTags: string[] };
type MenuCategory = { id: string; name: string; items: MenuItem[] };
type CartLine = { id: string; name: string; category: string; price: number; quantity: number };
type Props = { online?: boolean };

export const QRMenuOrderPage: React.FC<Props> = ({ online = false }) => {
  const [params] = useSearchParams();
  const rawTable = params.get('table')?.trim() ?? '';
  const table = /^[A-Za-z0-9-]{1,16}$/.test(rawTable) ? rawTable : 'T01';
  const [menu, setMenu] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuError, setMenuError] = useState('');
  const [active, setActive] = useState('All');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState({ line1: '', landmark: '', city: 'Puducherry', state: 'Puducherry', postalCode: '' });
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<MenuCategory[]>('/menu').then((categories) => setMenu(categories.filter((category) => category.items.length > 0)))
      .catch((error: Error) => setMenuError(error.message)).finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => ['All', ...menu.map((category) => category.name)], [menu]);
  const visible = menu.filter((category) => active === 'All' || category.name === active)
    .map((category) => ({ ...category, items: category.items.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase())) }))
    .filter((category) => category.items.length);
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const total = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);

  function changeQuantity(item: MenuItem | CartLine, category: string, delta: number) {
    setCart((current) => {
      const found = current.find((line) => line.id === item.id);
      if (!found && delta > 0) return [...current, { id: item.id, name: item.name, category, price: 'currentPricePaise' in item ? item.currentPricePaise : item.price, quantity: 1 }];
      return current.map((line) => line.id === item.id ? { ...line, quantity: line.quantity + delta } : line).filter((line) => line.quantity > 0);
    });
    setNotice('');
  }

  async function placeOrder(event: React.FormEvent) {
    event.preventDefault();
    if (submitting || cart.length === 0) return;
    setSubmitting(true);
    setNotice('');
    try {
      const result = await apiRequest<{ orderNumber: string }>('/orders', {
        method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          channel: online ? 'ONLINE_DELIVERY' : 'DINE_IN_QR',
          paymentMethod: online ? 'ON_DELIVERY' : 'AT_RESTAURANT',
          customerName: name.trim(), customerPhone: phone.trim(),
          ...(online ? { deliveryAddress: { recipient: name.trim(), phone: phone.trim(), ...address } } : { tableCode: table }),
          items: cart.map(({ id, quantity }) => ({ menuItemId: id, quantity })),
        }),
      });
      setNotice(`Order ${result.orderNumber} placed. ${online ? 'Please pay on delivery.' : 'Please pay at the restaurant.'}`);
      setCart([]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not place the order. Please try again.');
    } finally { setSubmitting(false); }
  }

  return <main className="min-h-screen bg-[#f5f0e2] pb-28 text-[#26352b]">
    <header className="sticky top-0 z-30 border-b border-[#d9cba9] bg-[#f5f0e2]/95 px-4 py-3 backdrop-blur-md"><div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
      <div className="flex items-center gap-3"><img src="/logo.png" alt="RASORAA" className="h-11 w-14 object-contain"/><div><p className="font-serif text-lg tracking-[0.14em]">RASORAA</p><p className="text-[10px] uppercase tracking-[0.12em] text-[#756548]">Pure vegetarian dining</p></div></div>
      {online ? <Link to="/order" className="rounded-full border border-[#cdbb91] bg-white/50 px-3 py-1.5 text-xs font-semibold">Dine-in QR</Link> : <span className="rounded-full border border-[#cdbb91] bg-white/50 px-3 py-1.5 text-xs font-semibold">Table {table}</span>}
    </div></header>
    <section className="mx-auto max-w-3xl px-4 pt-6"><div className="flex items-center gap-2 text-xs font-medium text-[#16836b]"><MapPin size={14}/><span>39, Ambalathadayar Madam St, opposite YES BANK, Heritage Town, Puducherry, 605001</span></div>
      <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">{online ? 'Order online' : 'Explore our menu'}</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#596052]">{online ? 'Choose dishes for delivery. Pay on delivery for now.' : 'Choose dishes for your table. All prices are in Indian rupees.'}</p>
      <label className="mt-5 flex items-center gap-2 rounded-xl border border-[#d9cba9] bg-white/70 px-3 py-3"><Search size={18} className="text-[#7b6b4b]"/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dishes" className="w-full bg-transparent text-sm outline-none" aria-label="Search dishes"/></label>
      <nav aria-label="Menu categories" className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2">{categories.map((category) => <button key={category} type="button" onClick={() => { setActive(category); if (category !== 'All') setCollapsed((prev) => { const next = new Set(prev); next.delete(category); return next; }); }} className={'shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ' + (active === category ? 'border-[#174f31] bg-[#174f31] text-white' : 'border-[#d9cba9] bg-white/60 text-[#374338]')}>{category}</button>)}</nav>
    </section>
    <section className="mx-auto max-w-3xl space-y-7 px-4 pb-8 pt-3" aria-label="Menu dishes">
      {loading && <p className="rounded-xl border border-[#ded2b7] bg-white/60 p-5 text-center text-sm">Loading menu…</p>}
      {menuError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{menuError}. Check that the backend is running.</p>}
      {visible.map((category) => { const expanded = !collapsed.has(category.name) || !!search.trim(); const sectionId = 'category-' + category.id; return <div key={category.id}>
        <button type="button" onClick={() => setCollapsed((prev) => { const next = new Set(prev); next.has(category.name) ? next.delete(category.name) : next.add(category.name); return next; })} aria-expanded={expanded} aria-controls={sectionId} className="mb-3 flex w-full items-center gap-2 border-b border-[#d9cba9] pb-2 text-left"><Utensils size={15} className="text-[#16836b]"/><span className="font-serif text-xl">{category.name}</span><span className="ml-auto text-xs text-[#687060]">{category.items.length} dishes</span><ChevronDown size={17} className={'transition-transform ' + (expanded ? 'rotate-180' : '')}/></button>
        <div id={sectionId} hidden={!expanded} className="divide-y divide-[#e2d8c2] rounded-2xl border border-[#ded2b7] bg-white/60 px-4">{category.items.map((item) => { const quantity = cart.find((line) => line.id === item.id)?.quantity ?? 0; return <article key={item.id} className="flex items-center justify-between gap-3 py-3.5"><div className="min-w-0"><h3 className="text-sm font-semibold leading-snug">{item.name}</h3>{item.description && <p className="mt-1 text-xs text-[#687060]">{item.description}</p>}<p className="mt-1 text-sm font-medium text-[#167451]">{formatRupees(item.currentPricePaise)}</p></div>{quantity === 0 ? <button type="button" onClick={() => changeQuantity(item, category.name, 1)} className="shrink-0 rounded-full border border-[#1b6a43] px-4 py-1.5 text-xs font-bold uppercase text-[#175638]">Add</button> : <div className="flex shrink-0 items-center gap-3 rounded-full bg-[#174f31] px-2 py-1 text-white"><button type="button" onClick={() => changeQuantity(item, category.name, -1)} aria-label={'Remove one ' + item.name}><Minus size={15}/></button><span className="min-w-4 text-center text-sm">{quantity}</span><button type="button" onClick={() => changeQuantity(item, category.name, 1)} aria-label={'Add one ' + item.name}><Plus size={15}/></button></div>}</article>; })}</div>
      </div>; })}
      {!loading && !menuError && visible.length === 0 && <p className="rounded-xl border border-[#ded2b7] bg-white/60 p-5 text-center text-sm">No dishes match your search.</p>}
    </section>
    {itemCount > 0 && <button type="button" onClick={() => setCartOpen(true)} className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-3xl items-center justify-between rounded-2xl bg-[#174f31] px-5 py-4 text-white shadow-xl"><span className="flex items-center gap-3"><ShoppingBag size={20}/><span className="text-sm font-semibold">View order · {itemCount} items</span></span><span className="text-sm font-bold">{formatRupees(total)} →</span></button>}
    {cartOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={() => setCartOpen(false)}><section role="dialog" aria-modal="true" aria-labelledby="cart-title" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[#f8f4e9] p-5 shadow-2xl sm:rounded-3xl sm:p-7" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#16836b]">{online ? 'Delivery order' : `Table ${table}`}</p><h2 id="cart-title" className="mt-1 font-serif text-2xl">Your order</h2></div><button type="button" onClick={() => setCartOpen(false)} aria-label="Close order"><X size={20}/></button></div>
      <div className="mt-5 divide-y divide-[#e2d8c2]">{cart.map((line) => <div key={line.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold">{line.name}</p><p className="mt-1 text-xs text-[#687060]">{formatRupees(line.price)} each</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => changeQuantity(line, line.category, -1)} aria-label={'Remove one ' + line.name}><Minus size={14}/></button><span>{line.quantity}</span><button type="button" onClick={() => changeQuantity(line, line.category, 1)} aria-label={'Add one ' + line.name}><Plus size={14}/></button></div></div>)}</div>
      <div className="mt-4 flex justify-between border-t border-[#d9cba9] pt-4 font-bold"><span>Total</span><span>{formatRupees(total)}</span></div>
      <form onSubmit={placeOrder} className="mt-5 space-y-3"><label className="block text-xs font-semibold">Your name<input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm" placeholder="Name for the order"/></label><label className="block text-xs font-semibold">Phone number<input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm" placeholder="+91"/></label>
      {online && <><label className="block text-xs font-semibold">Delivery address<input required value={address.line1} onChange={(e) => setAddress({ ...address, line1: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm" placeholder="House, street, area"/></label><label className="block text-xs font-semibold">Landmark (optional)<input value={address.landmark} onChange={(e) => setAddress({ ...address, landmark: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"/></label><div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold">City<input required value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"/></label><label className="block text-xs font-semibold">Postal code<input required value={address.postalCode} onChange={(e) => setAddress({ ...address, postalCode: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-3 text-sm"/></label></div></>}
      {notice && <p role="status" className="rounded-xl bg-[#e7f2e8] p-3 text-xs text-[#174f31]">{notice}</p>}<button type="submit" disabled={submitting || !cart.length} className="w-full rounded-xl bg-[#174f31] px-4 py-3.5 text-sm font-bold text-white disabled:opacity-50">{submitting ? 'Placing order…' : online ? 'Place order · Pay on delivery' : 'Place order · Pay at restaurant'}</button><p className="text-center text-[11px] text-[#6c6c5b]">{online ? 'Delivery details and availability will be confirmed by restaurant staff.' : 'The restaurant receives this order with your table number.'}</p></form>
    </section></div>}
  </main>;
};
