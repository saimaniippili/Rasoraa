import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  UtensilsCrossed,
  QrCode,
  CalendarCheck,
  Images,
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
  Eye,
  EyeOff,
  Upload,
  Receipt,
  FileDown,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
  Bike,
} from 'lucide-react';
import { apiRequest, formatRupees } from '../lib/api';
import { printRestaurantBill } from '../lib/invoicePrint';
import { AdminDeliveryPanel } from '../features/online-ordering/AdminDeliveryPanel';

type InvoiceRecord = {
  id: string;
  invoiceNumber: string;
  orderId: string;
  orderNumber: string;
  tableCode?: string | null;
  restaurantName: string;
  restaurantAddress: string;
  gstin: string;
  customerName: string;
  customerPhone: string;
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
  issuedAt: string;
};
type RestaurantSettings = {
  restaurantName: string;
  legalName: string;
  address: string;
  phone: string;
  gstin: string;
  gstRateBps: number;
  cgstRateBps: number;
  sgstRateBps: number;
  serviceChargeBps: number;
  invoicePrefix: string;
};
type Order = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod?: string;
  channel: string;
  subtotalPaise?: number;
  discountPaise?: number;
  serviceChargePaise?: number;
  gstRateBps?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  taxPaise?: number;
  totalPaise: number;
  customerName: string;
  customerPhone: string;
  createdAt: string;
  table?: { code: string; displayName: string } | null;
  items: { itemName: string; quantity: number; unitPricePaise?: number; lineTotalPaise?: number }[];
  invoice?: InvoiceRecord | null;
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
  imageUrl?: string | null;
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
type ShowcaseCard = {
  id: string;
  placement: 'HERO' | 'GALLERY';
  title: string;
  shortName?: string | null;
  badge?: string | null;
  category: string;
  subtitle: string;
  priceRupees?: number | null;
  imageUrl: string;
  isJain: boolean;
  isSignature: boolean;
  sortOrder: number;
};

const deliveryOrderStatusOptions: { value: string; label: string }[] = [
  { value: 'CONFIRMED', label: 'Accepted' },
  { value: 'PREPARING', label: 'Preparing' },
  { value: 'PACKED', label: 'Packed' },
  { value: 'OUT_FOR_DELIVERY', label: 'On the Way' },
  { value: 'COMPLETED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const dineInOrderStatusOptions: { value: string; label: string }[] = [
  { value: 'CONFIRMED', label: 'Accepted' },
  { value: 'PREPARING', label: 'Preparing' },
  { value: 'READY', label: 'Ready to Serve' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function formatOrderStatusLabel(status: string, channel?: string): string {
  if (channel === 'ONLINE_DELIVERY') {
    const map: Record<string, string> = {
      CREATED: 'Placed',
      CONFIRMED: 'Accepted',
      PREPARING: 'Preparing',
      READY: 'Packed',
      PACKED: 'Packed',
      OUT_FOR_DELIVERY: 'On the Way',
      COMPLETED: 'Delivered',
      CANCELLED: 'Cancelled',
    };
    return map[status] || status.replace(/_/g, ' ');
  }
  const dineInMap: Record<string, string> = {
    CREATED: 'Placed',
    CONFIRMED: 'Accepted',
    PREPARING: 'Preparing',
    READY: 'Ready to Serve',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
  };
  return dineInMap[status] || status.replace(/_/g, ' ');
}
const reservationStatuses = ['CONFIRMED', 'SEATED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

async function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, w, h);
        const mime = file.type === 'image/png' || file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const StaffPage: React.FC = () => {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [tab, setTab] = useState<'orders' | 'menu' | 'carousels' | 'qr' | 'reservations' | 'delivery' | 'billing'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ridersList, setRidersList] = useState<{ id: string; name: string; phone: string; isActive: boolean }[]>([]);
  const [orderChannelFilter, setOrderChannelFilter] = useState<'ALL' | 'DINE_IN_QR' | 'ONLINE_DELIVERY'>('ALL');
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [showcaseCards, setShowcaseCards] = useState<ShowcaseCard[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [settingsForm, setSettingsForm] = useState({
    restaurantName: 'RASORAA',
    legalName: 'RASORAA Pure Veg & Jain Restaurant',
    address: '39, Ambalathadayar Madam Street, Heritage Town, Pondicherry - 605 001',
    phone: '+91 94845 94845',
    gstin: '',
    gstPercent: '5',
    serviceChargePercent: '0',
    invoicePrefix: 'INV',
  });

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  function playNewOrderChime() {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.11);
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + idx * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.11 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.11);
        osc.stop(ctx.currentTime + idx * 0.11 + 0.36);
      });
    } catch {
      // Ignore autoplay errors until staff interacts with page
    }
  }

  // Menu Add/Edit Modal State
  const [menuSearch, setMenuSearch] = useState('');
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [showDishForm, setShowDishForm] = useState(false);
  const [dishForm, setDishForm] = useState({
    name: '',
    categoryId: '',
    priceRupees: '',
    description: '',
    imageUrl: '',
    isAvailable: true,
  });
  const [newCategoryName, setNewCategoryName] = useState('');

  // Carousel Add/Edit Modal State
  const [carouselPlacement, setCarouselPlacement] = useState<'HERO' | 'GALLERY'>('GALLERY');
  const [editingCard, setEditingCard] = useState<ShowcaseCard | null>(null);
  const [showCardForm, setShowCardForm] = useState(false);
  const [cardForm, setCardForm] = useState({
    placement: 'GALLERY' as 'HERO' | 'GALLERY',
    title: '',
    shortName: '',
    badge: '',
    category: '',
    subtitle: '',
    priceRupees: '',
    imageUrl: '',
    isJain: true,
    isSignature: false,
  });

  // New Table Form State
  const [newTableCode, setNewTableCode] = useState('');
  const [newTableCapacity, setNewTableCapacity] = useState(4);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [ordersRes, reservationsRes, dishesRes, categoriesRes, tablesRes, showcaseRes, invoicesRes, settingsRes, ridersRes] =
        await Promise.all([
          apiRequest<Order[]>('/staff/orders'),
          apiRequest<Reservation[]>('/staff/reservations'),
          apiRequest<Dish[]>('/staff/menu-items'),
          apiRequest<Category[]>('/staff/menu-categories'),
          apiRequest<RestaurantTable[]>('/staff/tables'),
          apiRequest<ShowcaseCard[]>('/staff/showcase'),
          apiRequest<InvoiceRecord[]>('/staff/invoices').catch(() => [] as InvoiceRecord[]),
          apiRequest<RestaurantSettings>('/staff/settings').catch(() => null),
          apiRequest<{ id: string; name: string; phone: string; isActive: boolean }[]>('/staff/riders').catch(() => []),
        ]);
      knownOrderIdsRef.current = new Set(ordersRes.map((o) => o.id));
      setOrders(ordersRes);
      setRidersList(ridersRes);
      setReservations(reservationsRes);
      setDishes(dishesRes);
      setCategories(categoriesRes);
      setTables(tablesRes);
      setShowcaseCards(showcaseRes);
      setInvoices(invoicesRes);
      if (settingsRes) {
        setSettingsForm({
          restaurantName: settingsRes.restaurantName,
          legalName: settingsRes.legalName,
          address: settingsRes.address,
          phone: settingsRes.phone,
          gstin: settingsRes.gstin || '',
          gstPercent: String((settingsRes.gstRateBps ?? 500) / 100),
          serviceChargePercent: String((settingsRes.serviceChargeBps ?? 0) / 100),
          invoicePrefix: settingsRes.invoicePrefix || 'INV',
        });
      }
      setAuthorized(true);
    } catch (reason) {
      const msg = reason instanceof Error ? reason.message : 'Could not load admin dashboard.';
      if (
        msg.includes('401') ||
        msg.includes('403') ||
        msg.toLowerCase().includes('unauthorized') ||
        msg.toLowerCase().includes('staff access') ||
        msg.toLowerCase().includes('sign in')
      ) {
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

  // Unlock Web Audio on first user interaction so order chimes play immediately
  useEffect(() => {
    const unlockAudio = () => {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === 'suspended') {
          void audioCtxRef.current.resume();
        }
      } catch {}
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => {
    if (!authorized) return;

    const handleNewOrdersAlert = (newOrders: Order[]) => {
      if (newOrders.length === 0) return;
      if (soundEnabled) {
        playNewOrderChime();
        window.setTimeout(() => playNewOrderChime(), 550);
      }
      const numbers = newOrders.map((o) => o.orderNumber).join(', ');
      setNotice(`New order received (${numbers})`);
      const prevTitle = document.title;
      document.title = `🔔 New Order (${numbers}) — RASORAA Admin`;
      window.setTimeout(() => {
        document.title = prevTitle;
      }, 6000);
    };

    let eventSource: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      eventSource = new EventSource('/api/staff/orders/stream', { withCredentials: true });
      eventSource.addEventListener('order.created', (event: MessageEvent) => {
        try {
          const payload = JSON.parse(event.data) as { order?: Order };
          const incoming = payload.order;
          if (!incoming) return;
          const prevIds = knownOrderIdsRef.current;
          const isNew = !prevIds || !prevIds.has(incoming.id);
          if (knownOrderIdsRef.current) {
            knownOrderIdsRef.current.add(incoming.id);
          } else {
            knownOrderIdsRef.current = new Set([incoming.id]);
          }
          setOrders((prev) => {
            if (prev.some((o) => o.id === incoming.id)) {
              return prev.map((o) => (o.id === incoming.id ? incoming : o));
            }
            return [incoming, ...prev];
          });
          if (isNew) {
            handleNewOrdersAlert([incoming]);
          }
        } catch {
          // Ignore malformed SSE payload
        }
      });

      eventSource.addEventListener('order.updated', (event: MessageEvent) => {
        try {
          const payload = JSON.parse(event.data) as { order?: Order };
          const updated = payload.order;
          if (!updated) return;
          setOrders((prev) =>
            prev.some((o) => o.id === updated.id)
              ? prev.map((o) => (o.id === updated.id ? updated : o))
              : [updated, ...prev],
          );
        } catch {
          // Ignore malformed SSE payload
        }
      });
    }

    const pollOrders = async () => {
      try {
        const latestOrders = await apiRequest<Order[]>('/staff/orders');
        const prevIds = knownOrderIdsRef.current;
        if (prevIds) {
          const newOrders = latestOrders.filter((o) => !prevIds.has(o.id));
          if (newOrders.length > 0) {
            handleNewOrdersAlert(newOrders);
          }
        }
        knownOrderIdsRef.current = new Set(latestOrders.map((o) => o.id));
        setOrders(latestOrders);
      } catch {
        // Ignore transient polling errors
      }
    };
    const timer = window.setInterval(() => {
      void pollOrders();
    }, 8000);

    return () => {
      if (eventSource) eventSource.close();
      window.clearInterval(timer);
    };
  }, [authorized, soundEnabled]);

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
    setShowcaseCards([]);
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
      imageUrl: '',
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
      imageUrl: dish.imageUrl || '',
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
      const payload = {
        name: dishForm.name.trim(),
        categoryId: dishForm.categoryId,
        priceRupees: price,
        description: dishForm.description.trim(),
        imageUrl: dishForm.imageUrl.trim(),
        isAvailable: dishForm.isAvailable,
      };
      if (editingDish) {
        await apiRequest(`/staff/menu-items/${editingDish.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setNotice(`Updated "${payload.name}" — live on main site.`);
      } else {
        await apiRequest('/staff/menu-items', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice(`Added "${payload.name}" — live on main site.`);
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

  function openCreateCard() {
    setEditingCard(null);
    setCardForm({
      placement: carouselPlacement,
      title: '',
      shortName: '',
      badge: carouselPlacement === 'HERO' ? 'IMPERIAL SIGNATURE' : '',
      category: '',
      subtitle: '',
      priceRupees: '399',
      imageUrl: '/dish-tandoor.jpg',
      isJain: true,
      isSignature: false,
    });
    setShowCardForm(true);
  }

  function openEditCard(card: ShowcaseCard) {
    setEditingCard(card);
    setCardForm({
      placement: card.placement,
      title: card.title,
      shortName: card.shortName || '',
      badge: card.badge || '',
      category: card.category,
      subtitle: card.subtitle,
      priceRupees: card.priceRupees ? String(card.priceRupees) : '',
      imageUrl: card.imageUrl,
      isJain: card.isJain,
      isSignature: card.isSignature,
    });
    setShowCardForm(true);
  }

  async function saveCard(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!cardForm.title.trim() || !cardForm.category.trim() || !cardForm.subtitle.trim() || !cardForm.imageUrl.trim()) {
      setError('Title, category, description, and image are required.');
      return;
    }
    const priceNum = cardForm.priceRupees.trim() ? Number(cardForm.priceRupees) : undefined;
    try {
      if (editingCard) {
        await apiRequest(`/staff/showcase/${editingCard.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: cardForm.title.trim(),
            shortName: cardForm.shortName.trim(),
            badge: cardForm.badge.trim(),
            category: cardForm.category.trim(),
            subtitle: cardForm.subtitle.trim(),
            ...(priceNum ? { priceRupees: priceNum } : {}),
            imageUrl: cardForm.imageUrl.trim(),
            isJain: cardForm.isJain,
            isSignature: cardForm.isSignature,
          }),
        });
        setNotice(`Updated carousel card "${cardForm.title.trim()}" — live on main site.`);
      } else {
        await apiRequest('/staff/showcase', {
          method: 'POST',
          body: JSON.stringify({
            placement: cardForm.placement,
            title: cardForm.title.trim(),
            shortName: cardForm.shortName.trim() || undefined,
            badge: cardForm.badge.trim() || undefined,
            category: cardForm.category.trim(),
            subtitle: cardForm.subtitle.trim(),
            ...(priceNum ? { priceRupees: priceNum } : {}),
            imageUrl: cardForm.imageUrl.trim(),
            isJain: cardForm.isJain,
            isSignature: cardForm.isSignature,
          }),
        });
        setNotice(`Added carousel card "${cardForm.title.trim()}" — live on main site.`);
      }
      setShowCardForm(false);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to save carousel card.');
    }
  }

  async function deleteCard(card: ShowcaseCard) {
    if (!window.confirm(`Delete "${card.title}" from the carousel?`)) return;
    try {
      await apiRequest(`/staff/showcase/${card.id}`, { method: 'DELETE' });
      setNotice(`Removed "${card.title}" from the carousel.`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to delete card.');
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

  const activeCarouselCards = useMemo(
    () => showcaseCards.filter((c) => c.placement === carouselPlacement),
    [showcaseCards, carouselPlacement]
  );

  const mainOrigin =
    typeof window !== 'undefined' ? window.location.origin.replace('://admin.', '://') : '';
  const qrUrl = (code: string) => `${mainOrigin}/order?table=${encodeURIComponent(code)}`;
  const qrImg = (code: string) =>
    `https://api.qrserver.com/v1/create-qr-code/?size=220x220&format=svg&data=${encodeURIComponent(qrUrl(code))}`;

  // Initial session check / waking up Render free-tier server
  if (authorized === null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#e4d9bc] px-4 py-16 text-[#26352b]">
        <section className="w-full max-w-md rounded-3xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 text-center shadow-xl sm:p-8">
          <img src="/logo.png" alt="RASORAA" className="mx-auto mb-3 h-14 w-auto object-contain" />
          <h1 className="font-serif text-2xl">Owner Admin Portal</h1>
          {error ? (
            <div className="mt-4 space-y-3">
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void load()}
                className="w-full rounded-xl bg-[#174f31] py-3 text-sm font-bold text-white"
              >
                Retry Connection
              </button>
              <button
                type="button"
                onClick={() => setAuthorized(false)}
                className="w-full rounded-xl border border-[#d5c7a6] bg-white py-2.5 text-xs font-semibold text-[#26352b]"
              >
                Go to Login Screen
              </button>
            </div>
          ) : (
            <p className="mt-2 text-sm text-[#596052]">
              Connecting to RASORAA server… (first load may take ~20–30s if server was sleeping)
            </p>
          )}
        </section>
      </main>
    );
  }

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
              <div className="relative mt-1.5">
                <input
                  required
                  type={showLoginPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter owner password"
                  className="w-full rounded-xl border border-[#d9cba9] bg-white px-3.5 py-3 pr-12 text-sm outline-none focus:border-[#174f31]"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((visible) => !visible)}
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showLoginPassword}
                  className="absolute inset-y-0 right-0 flex items-center px-3.5 text-[#596052] hover:text-[#174f31] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#174f31]"
                >
                  {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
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
              All edits, images, prices, deletions, and carousel changes reflect immediately on the main website.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playNewOrderChime();
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                soundEnabled
                  ? 'border-[#174f31]/30 bg-[#e7f2e8] text-[#174f31]'
                  : 'border-[#cdbb91] bg-white/60 text-[#596052]'
              }`}
              title={soundEnabled ? 'Order sound alerts active (click to mute)' : 'Order sound alerts muted (click to enable)'}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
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
            onClick={() => setTab('carousels')}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
              tab === 'carousels' ? 'bg-[#174f31] text-white' : 'border border-[#cdbb91] bg-[#f8f3e5] text-[#26352b]'
            }`}
          >
            <Images size={15} />
            <span>Carousels &amp; Images ({showcaseCards.length})</span>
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
          <button
            type="button"
            onClick={() => setTab('delivery')}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
              tab === 'delivery'
                ? 'bg-[#174f31] text-white'
                : 'border border-[#cdbb91] bg-[#f8f3e5] text-[#26352b]'
            }`}
          >
            <Bike size={15} />
            <span>Delivery &amp; Riders ({ridersList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('billing')}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
              tab === 'billing'
                ? 'bg-[#174f31] text-white'
                : 'border border-[#cdbb91] bg-[#f8f3e5] text-[#26352b]'
            }`}
          >
            <Receipt size={15} />
            <span>GST &amp; Invoices ({invoices.length})</span>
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

                      <div className="flex flex-wrap items-center gap-2">
                        {order.paymentStatus === 'PENDING' && (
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
                        {order.paymentStatus === 'PAID' && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Refund ${order.orderNumber}?`)) return;
                              try {
                                await apiRequest(`/staff/orders/${order.id}/refund`, {
                                  method: 'POST',
                                  body: JSON.stringify({ reason: 'Refunded by admin' }),
                                });
                                setNotice(`${order.orderNumber} refunded.`);
                                await load();
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Refund failed.');
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-800"
                          >
                            <RotateCcw size={13} />
                            <span>Refund</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            let inv = order.invoice;
                            if (!inv) {
                              try {
                                inv = await apiRequest<InvoiceRecord>(`/staff/orders/${order.id}/invoice`, { method: 'POST' });
                                await load();
                              } catch {}
                            }
                            printRestaurantBill(
                              {
                                invoiceNumber: inv?.invoiceNumber,
                                orderNumber: order.orderNumber,
                                tableCode: order.table?.code,
                                customerName: order.customerName,
                                customerPhone: order.customerPhone,
                                restaurantName: inv?.restaurantName || settingsForm.legalName,
                                restaurantAddress: inv?.restaurantAddress || settingsForm.address,
                                gstin: inv?.gstin || settingsForm.gstin,
                                issuedAt: inv?.issuedAt || order.createdAt,
                                subtotalPaise: order.subtotalPaise ?? order.totalPaise,
                                discountPaise: order.discountPaise,
                                serviceChargePaise: order.serviceChargePaise,
                                gstRateBps: order.gstRateBps,
                                cgstPaise: order.cgstPaise,
                                sgstPaise: order.sgstPaise,
                                taxPaise: order.taxPaise,
                                totalPaise: order.totalPaise,
                                paymentMethod: inv?.paymentMethod || order.paymentMethod,
                                paymentStatus: order.paymentStatus,
                                items: order.items,
                              },
                              'thermal'
                            );
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#d9cba9] bg-white px-2.5 py-2 text-xs font-semibold"
                          title="Print 80mm Thermal Receipt"
                        >
                          <Printer size={13} />
                          <span>Thermal</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            printRestaurantBill(
                              {
                                invoiceNumber: order.invoice?.invoiceNumber,
                                orderNumber: order.orderNumber,
                                tableCode: order.table?.code,
                                customerName: order.customerName,
                                customerPhone: order.customerPhone,
                                restaurantName: order.invoice?.restaurantName || settingsForm.legalName,
                                restaurantAddress: order.invoice?.restaurantAddress || settingsForm.address,
                                gstin: order.invoice?.gstin || settingsForm.gstin,
                                issuedAt: order.invoice?.issuedAt || order.createdAt,
                                subtotalPaise: order.subtotalPaise ?? order.totalPaise,
                                discountPaise: order.discountPaise,
                                serviceChargePaise: order.serviceChargePaise,
                                gstRateBps: order.gstRateBps,
                                cgstPaise: order.cgstPaise,
                                sgstPaise: order.sgstPaise,
                                taxPaise: order.taxPaise,
                                totalPaise: order.totalPaise,
                                paymentMethod: order.invoice?.paymentMethod || order.paymentMethod,
                                paymentStatus: order.paymentStatus,
                                items: order.items,
                              },
                              'pdf'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#d9cba9] bg-white px-2.5 py-2 text-xs font-semibold"
                          title="Download / Print PDF Invoice"
                        >
                          <FileDown size={13} />
                          <span>PDF</span>
                        </button>
                        <span className="text-xs font-bold tracking-wide">
                          {formatOrderStatusLabel(order.status, order.channel)}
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
                        {(order.channel === 'ONLINE_DELIVERY'
                          ? deliveryOrderStatusOptions
                          : dineInOrderStatusOptions
                        ).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      {order.channel === 'ONLINE_DELIVERY' && ridersList.some((r) => r.isActive) && (
                        <select
                          aria-label={'Assign rider for ' + order.orderNumber}
                          value=""
                          onChange={async (event) => {
                            const partnerId = event.target.value;
                            if (!partnerId) return;
                            await apiRequest(`/staff/orders/${order.id}/assign-rider`, {
                              method: 'POST',
                              body: JSON.stringify({ partnerId }),
                            });
                            setNotice(`Rider assigned to ${order.orderNumber}`);
                            await load();
                          }}
                          className="rounded-lg border border-[#174f31]/40 bg-[#e7f2e8] px-3 py-2 text-sm font-medium text-[#174f31]"
                        >
                          <option value="" disabled>
                            Assign Rider
                          </option>
                          {ridersList
                            .filter((r) => r.isActive)
                            .map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} ({r.phone})
                              </option>
                            ))}
                        </select>
                      )}
                    </article>
                  ))}
                  {!filteredOrders.length && (
                    <p className="py-6 text-center text-sm text-[#596052]">No orders found.</p>
                  )}
                </div>
              </section>
            )}

            {/* TAB 2: MENU, PRICES, IMAGES & PUSH UP/DOWN */}
            {tab === 'menu' && (
              <section className="space-y-6">
                <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-2xl">Categories (Push Up / Push Down)</h2>
                      <p className="text-xs text-[#596052]">
                        Reorder menu sections or create/remove categories.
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

                <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-2xl">Dishes, Images &amp; Prices</h2>
                      <p className="text-xs text-[#596052]">
                        Add, edit, upload/change/delete dish images, update prices, push up/down, or delete.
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
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          {dish.imageUrl && (
                            <img
                              src={dish.imageUrl}
                              alt={dish.name}
                              className="h-12 w-12 shrink-0 rounded-lg border border-[#d9cba9] object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold">{dish.name}</p>
                            <p className="text-xs text-[#596052]">
                              {dish.category.name} ·{' '}
                              <strong className="text-[#174f31]">{formatRupees(dish.currentPricePaise)}</strong>
                              {dish.description ? ` · ${dish.description}` : ''}
                            </p>
                          </div>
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

            {/* TAB 3: CAROUSELS & IMAGES (HERO + 03 / VISUAL CHRONICLES) */}
            {tab === 'carousels' && (
              <section className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl">Homepage Carousels &amp; Images</h2>
                    <p className="text-xs text-[#596052]">
                      Add cards, delete cards, edit images, prices, titles, and descriptions for the Hero Showcase and 03 / Visual Chronicles.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateCard}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#174f31] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
                  >
                    <Plus size={15} />
                    <span>Add Card</span>
                  </button>
                </div>

                {/* Placement Switcher */}
                <div className="mt-4 flex gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCarouselPlacement('HERO')}
                    className={`rounded-full px-4 py-2 ${
                      carouselPlacement === 'HERO'
                        ? 'bg-[#174f31] text-white'
                        : 'border border-[#d9cba9] bg-white text-[#596052]'
                    }`}
                  >
                    Hero Carousel ({showcaseCards.filter((c) => c.placement === 'HERO').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCarouselPlacement('GALLERY')}
                    className={`rounded-full px-4 py-2 ${
                      carouselPlacement === 'GALLERY'
                        ? 'bg-[#174f31] text-white'
                        : 'border border-[#d9cba9] bg-white text-[#596052]'
                    }`}
                  >
                    03 / Visual Chronicles Carousel ({showcaseCards.filter((c) => c.placement === 'GALLERY').length})
                  </button>
                </div>

                {/* Cards List */}
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {activeCarouselCards.map((card, idx) => (
                    <article
                      key={card.id}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#d9cba9] bg-white shadow-sm"
                    >
                      <div>
                        <div className="relative h-44 bg-[#26352b]">
                          <img
                            src={card.imageUrl}
                            alt={card.title}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E2CCA6]">
                            {card.category}
                          </span>
                          {card.priceRupees && (
                            <span className="absolute right-3 top-3 rounded-full bg-[#174f31] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                              ₹{card.priceRupees}
                            </span>
                          )}
                        </div>
                        <div className="p-4">
                          <h3 className="font-serif text-lg font-semibold">{card.title}</h3>
                          <p className="mt-1 line-clamp-2 text-xs text-[#596052]">{card.subtitle}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#e2d8c2] px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              void patchAndReload(
                                `/staff/showcase/${card.id}/move`,
                                { direction: 'UP' },
                                `Moved "${card.title}" up.`
                              )
                            }
                            title="Push Left / Up"
                            className="rounded border border-[#d9cba9] p-1.5 hover:border-[#174f31] disabled:opacity-30"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeCarouselCards.length - 1}
                            onClick={() =>
                              void patchAndReload(
                                `/staff/showcase/${card.id}/move`,
                                { direction: 'DOWN' },
                                `Moved "${card.title}" down.`
                              )
                            }
                            title="Push Right / Down"
                            className="rounded border border-[#d9cba9] p-1.5 hover:border-[#174f31] disabled:opacity-30"
                          >
                            <ArrowDown size={13} />
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCard(card)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#d9cba9] bg-white px-2.5 py-1.5 text-xs font-semibold hover:border-[#174f31]"
                          >
                            <Pencil size={12} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteCard(card)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            <Trash2 size={12} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* TAB 4: TABLE QR CODE GENERATOR */}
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

            {/* TAB 5: RESERVATIONS / BOOKINGS */}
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
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-[#f8f4e9] p-6 shadow-2xl"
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

              {/* Dish Image Upload or URL */}
              <div className="space-y-2 rounded-xl border border-[#d9cba9] bg-white/70 p-3">
                <p className="text-xs font-semibold">Dish Image (Upload or URL)</p>
                {dishForm.imageUrl && (
                  <div className="relative h-28 overflow-hidden rounded-lg border border-[#d9cba9] bg-[#26352b]">
                    <img src={dishForm.imageUrl} alt="Preview" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setDishForm({ ...dishForm, imageUrl: '' })}
                      className="absolute right-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white"
                    >
                      Remove
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#174f31] bg-[#e7f2e8] px-3 py-1.5 text-xs font-bold text-[#174f31]">
                    <Upload size={13} />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const dataUrl = await readImageAsDataUrl(file);
                        setDishForm((prev) => ({ ...prev, imageUrl: dataUrl }));
                      }}
                    />
                  </label>
                  <input
                    value={dishForm.imageUrl}
                    onChange={(e) => setDishForm({ ...dishForm, imageUrl: e.target.value })}
                    placeholder="Or paste image URL…"
                    className="min-w-0 flex-1 rounded-lg border border-[#d9cba9] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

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

      {/* Add / Edit Carousel Card Modal */}
      {showCardForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowCardForm(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-[#f8f4e9] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl">
                {editingCard ? 'Edit Carousel Card' : 'Add Carousel Card'}
              </h2>
              <button type="button" onClick={() => setShowCardForm(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={saveCard} className="mt-4 space-y-3">
              <label className="block text-xs font-semibold">
                Card Title
                <input
                  required
                  value={cardForm.title}
                  onChange={(e) => setCardForm({ ...cardForm, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold">
                  Category / Discipline
                  <input
                    required
                    value={cardForm.category}
                    onChange={(e) => setCardForm({ ...cardForm, category: e.target.value })}
                    placeholder="e.g. TANDOORI STARTER"
                    className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Price (₹)
                  <input
                    type="number"
                    min={1}
                    value={cardForm.priceRupees}
                    onChange={(e) => setCardForm({ ...cardForm, priceRupees: e.target.value })}
                    placeholder="399"
                    className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                  />
                </label>
              </div>
              {cardForm.placement === 'HERO' && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-semibold">
                    Short Pill Name
                    <input
                      value={cardForm.shortName}
                      onChange={(e) => setCardForm({ ...cardForm, shortName: e.target.value })}
                      placeholder="e.g. Malai"
                      className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold">
                    Top Badge
                    <input
                      value={cardForm.badge}
                      onChange={(e) => setCardForm({ ...cardForm, badge: e.target.value })}
                      placeholder="IMPERIAL SIGNATURE"
                      className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                    />
                  </label>
                </div>
              )}
              <label className="block text-xs font-semibold">
                Description / Subtitle
                <textarea
                  required
                  rows={2}
                  value={cardForm.subtitle}
                  onChange={(e) => setCardForm({ ...cardForm, subtitle: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2.5 text-sm"
                />
              </label>

              {/* Card Image Upload or URL */}
              <div className="space-y-2 rounded-xl border border-[#d9cba9] bg-white/70 p-3">
                <p className="text-xs font-semibold">Card Image (Upload or URL)</p>
                {cardForm.imageUrl && (
                  <div className="relative h-32 overflow-hidden rounded-lg border border-[#d9cba9] bg-[#26352b]">
                    <img src={cardForm.imageUrl} alt="Preview" className="h-full w-full object-cover" />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#174f31] bg-[#e7f2e8] px-3 py-1.5 text-xs font-bold text-[#174f31]">
                    <Upload size={13} />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const dataUrl = await readImageAsDataUrl(file);
                        setCardForm((prev) => ({ ...prev, imageUrl: dataUrl }));
                      }}
                    />
                  </label>
                  <input
                    required
                    value={cardForm.imageUrl}
                    onChange={(e) => setCardForm({ ...cardForm, imageUrl: e.target.value })}
                    placeholder="/dish-tandoor.jpg or https://..."
                    className="min-w-0 flex-1 rounded-lg border border-[#d9cba9] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="flex gap-4 text-xs font-semibold">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cardForm.isJain}
                    onChange={(e) => setCardForm({ ...cardForm, isJain: e.target.checked })}
                  />
                  Jain Available
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cardForm.isSignature}
                    onChange={(e) => setCardForm({ ...cardForm, isSignature: e.target.checked })}
                  />
                  Signature Badge
                </label>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#174f31] py-3 text-sm font-bold text-white"
              >
                {editingCard ? 'Save Card Changes' : 'Add Card to Carousel'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB: DELIVERY & RIDERS */}
      {tab === 'delivery' && (
        <section className="mx-auto mt-6 max-w-6xl">
          <AdminDeliveryPanel onNotice={setNotice} />
        </section>
      )}

      {/* TAB 6: GST SETTINGS & PERMANENT INVOICES */}
      {tab === 'billing' && (
        <section className="mx-auto mt-6 max-w-6xl space-y-6">
          <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <Settings size={18} className="text-[#174f31]" />
              <h2 className="font-serif text-2xl">Configurable GST &amp; Restaurant Billing Rules</h2>
            </div>
            <p className="mt-1 text-xs text-[#596052]">
              Tax rates are dynamically applied to new orders and displayed in customer carts and tax invoices (split evenly into CGST + SGST).
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const gstBps = Math.round(Number(settingsForm.gstPercent || '0') * 100);
                const svcBps = Math.round(Number(settingsForm.serviceChargePercent || '0') * 100);
                await patchAndReload(
                  '/staff/settings',
                  {
                    restaurantName: settingsForm.restaurantName,
                    legalName: settingsForm.legalName,
                    address: settingsForm.address,
                    phone: settingsForm.phone,
                    gstin: settingsForm.gstin,
                    gstRateBps: gstBps,
                    serviceChargeBps: svcBps,
                    invoicePrefix: settingsForm.invoicePrefix,
                  },
                  'GST & billing settings updated.'
                );
              }}
              className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              <label className="text-xs font-semibold">
                Legal / Invoice Name
                <input
                  required
                  value={settingsForm.legalName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, legalName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold">
                GSTIN (optional)
                <input
                  value={settingsForm.gstin}
                  onChange={(e) => setSettingsForm({ ...settingsForm, gstin: e.target.value })}
                  placeholder="34AABCR1234F1Z5"
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm uppercase"
                />
              </label>
              <label className="text-xs font-semibold">
                Total GST Rate (%) — CGST + SGST
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="28"
                  value={settingsForm.gstPercent}
                  onChange={(e) => setSettingsForm({ ...settingsForm, gstPercent: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold">
                Service Charge (%)
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="20"
                  value={settingsForm.serviceChargePercent}
                  onChange={(e) => setSettingsForm({ ...settingsForm, serviceChargePercent: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold">
                Invoice Prefix
                <input
                  required
                  value={settingsForm.invoicePrefix}
                  onChange={(e) => setSettingsForm({ ...settingsForm, invoicePrefix: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm uppercase"
                />
              </label>
              <label className="text-xs font-semibold sm:col-span-2 lg:col-span-1">
                Restaurant Address
                <input
                  required
                  value={settingsForm.address}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
                />
              </label>
              <div className="sm:col-span-2 lg:col-span-3">
                <button
                  type="submit"
                  className="rounded-xl bg-[#174f31] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
                >
                  Save GST &amp; Billing Settings
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 sm:p-7">
            <h2 className="font-serif text-2xl">Permanent Tax Invoices ({invoices.length})</h2>
            <div className="mt-4 divide-y divide-[#e2d8c2]">
              {invoices.map((inv) => {
                const matchingOrder = orders.find((o) => o.id === inv.orderId);
                return (
                  <article key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div>
                      <p className="font-semibold">
                        {inv.invoiceNumber} · {inv.orderNumber}{' '}
                        <span className="text-xs text-[#687060]">
                          {inv.tableCode ? `(Table ${inv.tableCode})` : ''}
                        </span>
                      </p>
                      <p className="text-xs text-[#596052]">
                        {inv.customerName} ({inv.customerPhone}) · Subtotal {formatRupees(inv.subtotalPaise)} + GST{' '}
                        {formatRupees(inv.taxPaise)} = <strong>{formatRupees(inv.totalPaise)}</strong> ·{' '}
                        <span className="font-bold text-[#174f31]">{inv.paymentStatus}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          printRestaurantBill(
                            {
                              ...inv,
                              items: matchingOrder?.items || [],
                            },
                            'thermal'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#d9cba9] bg-white px-3 py-1.5 text-xs font-semibold"
                      >
                        <Printer size={13} /> Thermal
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          printRestaurantBill(
                            {
                              ...inv,
                              items: matchingOrder?.items || [],
                            },
                            'pdf'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#d9cba9] bg-white px-3 py-1.5 text-xs font-semibold"
                      >
                        <FileDown size={13} /> PDF
                      </button>
                    </div>
                  </article>
                );
              })}
              {!invoices.length && (
                <p className="py-6 text-center text-sm text-[#596052]">
                  No permanent invoices generated yet. Invoices are issued automatically upon payment or bill print.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
};
