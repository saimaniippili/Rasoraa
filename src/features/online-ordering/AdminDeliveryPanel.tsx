import React, { useEffect, useState } from 'react';
import { Bike, Plus, Save, TrendingUp } from 'lucide-react';
import { apiRequest, formatRupees } from '../../lib/api';

type Rider = {
  id: string;
  name: string;
  phone: string;
  vehicleType: string;
  vehicleNumber?: string | null;
  isActive: boolean;
  isAvailable: boolean;
  assignments?: { id: string; orderId: string; status: string }[];
};

type DeliverySettings = {
  restaurantLat: number;
  restaurantLng: number;
  maxRadiusKm: number;
  minOrderPaise: number;
  packagingChargePaise: number;
  deliveryFeePaise: number;
  freeDeliveryThresholdPaise: number;
  maxActiveOrders: number;
  defaultPrepMinutes: number;
  onlineOrderingEnabled: boolean;
  busyMode: boolean;
  codEnabled: boolean;
  codMaxPaise: number;
};

type DeliveryAnalytics = {
  totalOrders: number;
  activeOrdersCount: number;
  completedCount: number;
  cancelledOrFailedCount: number;
  cancellationRatePercent: number;
  totalRevenuePaise: number;
  avgOrderValuePaise: number;
  codCollectedPaise: number;
  phonePePaidPaise: number;
};

export const AdminDeliveryPanel: React.FC<{ onNotice: (msg: string) => void }> = ({ onNotice }) => {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [settings, setSettings] = useState<DeliverySettings | null>(null);
  const [analytics, setAnalytics] = useState<DeliveryAnalytics | null>(null);
  const [riderForm, setRiderForm] = useState({
    name: '',
    phone: '',
    email: '',
    vehicleType: 'Bike',
    vehicleNumber: '',
  });
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    const [r, s, a] = await Promise.all([
      apiRequest<Rider[]>('/staff/riders'),
      apiRequest<DeliverySettings>('/staff/delivery-settings'),
      apiRequest<DeliveryAnalytics>('/staff/delivery-analytics'),
    ]);
    setRiders(r);
    setSettings(s);
    setAnalytics(a);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    try {
      await apiRequest('/staff/delivery-settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      onNotice('Delivery settings & 7 km zone config saved.');
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!riderForm.name.trim() || !riderForm.phone.trim()) return;
    setBusy(true);
    try {
      await apiRequest('/staff/riders', {
        method: 'POST',
        body: JSON.stringify(riderForm),
      });
      setRiderForm({ name: '', phone: '', email: '', vehicleType: 'Bike', vehicleNumber: '' });
      onNotice('In-house delivery partner added.');
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Analytics */}
      {analytics && (
        <section className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#d9cba9] bg-[#f8f3e5] p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#174f31]">
              <TrendingUp size={13} /> Online Orders
            </p>
            <p className="mt-1 font-serif text-2xl font-bold">{analytics.totalOrders}</p>
            <p className="text-[11px] text-[#596258]">
              {analytics.activeOrdersCount} active · {analytics.completedCount} delivered
            </p>
          </div>
          <div className="rounded-2xl border border-[#d9cba9] bg-[#f8f3e5] p-4">
            <p className="text-xs font-bold uppercase text-[#174f31]">Online Revenue</p>
            <p className="mt-1 font-serif text-2xl font-bold">
              {formatRupees(analytics.totalRevenuePaise)}
            </p>
            <p className="text-[11px] text-[#596258]">
              Avg order: {formatRupees(analytics.avgOrderValuePaise)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#d9cba9] bg-[#f8f3e5] p-4">
            <p className="text-xs font-bold uppercase text-[#174f31]">PhonePe vs COD</p>
            <p className="mt-1 text-sm font-bold">
              PhonePe: {formatRupees(analytics.phonePePaidPaise)}
            </p>
            <p className="text-xs text-[#596258]">
              COD Collected: {formatRupees(analytics.codCollectedPaise)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#d9cba9] bg-[#f8f3e5] p-4">
            <p className="text-xs font-bold uppercase text-[#174f31]">Cancellation / Failed</p>
            <p className="mt-1 font-serif text-2xl font-bold">{analytics.cancellationRatePercent}%</p>
            <p className="text-[11px] text-[#596258]">
              {analytics.cancelledOrFailedCount} orders
            </p>
          </div>
        </section>
      )}

      {/* Delivery Settings */}
      {settings && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-[#d9cba9] bg-[#f8f3e5] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl">Delivery Zone &amp; Charges</h2>
              <p className="text-xs text-[#596258]">
                Heritage Town coordinates ({settings.restaurantLat}, {settings.restaurantLng}) · Haversine{' '}
                {settings.maxRadiusKm} km radius
              </p>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#174f31] px-4 py-2 text-xs font-bold text-white"
            >
              <Save size={14} /> Save Settings
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex items-center gap-2 rounded-xl border border-[#d9cba9] bg-white p-3 text-xs font-semibold">
              <input
                type="checkbox"
                checked={settings.onlineOrderingEnabled}
                onChange={(e) =>
                  setSettings({ ...settings, onlineOrderingEnabled: e.target.checked })
                }
              />
              Online Delivery Enabled
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-[#d9cba9] bg-white p-3 text-xs font-semibold">
              <input
                type="checkbox"
                checked={settings.busyMode}
                onChange={(e) => setSettings({ ...settings, busyMode: e.target.checked })}
              />
              Kitchen Busy Mode
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-[#d9cba9] bg-white p-3 text-xs font-semibold">
              <input
                type="checkbox"
                checked={settings.codEnabled}
                onChange={(e) => setSettings({ ...settings, codEnabled: e.target.checked })}
              />
              Cash on Delivery (COD) Enabled
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block text-xs font-semibold">
              Max Radius (km)
              <input
                type="number"
                step="0.5"
                value={settings.maxRadiusKm}
                onChange={(e) => setSettings({ ...settings, maxRadiusKm: Number(e.target.value) })}
                className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              Min Order (₹)
              <input
                type="number"
                value={Math.round(settings.minOrderPaise / 100)}
                onChange={(e) =>
                  setSettings({ ...settings, minOrderPaise: Number(e.target.value) * 100 })
                }
                className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              Delivery Fee (₹)
              <input
                type="number"
                value={Math.round(settings.deliveryFeePaise / 100)}
                onChange={(e) =>
                  setSettings({ ...settings, deliveryFeePaise: Number(e.target.value) * 100 })
                }
                className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              Free Delivery Above (₹)
              <input
                type="number"
                value={Math.round(settings.freeDeliveryThresholdPaise / 100)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    freeDeliveryThresholdPaise: Number(e.target.value) * 100,
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              Packaging Charge (₹)
              <input
                type="number"
                value={Math.round(settings.packagingChargePaise / 100)}
                onChange={(e) =>
                  setSettings({ ...settings, packagingChargePaise: Number(e.target.value) * 100 })
                }
                className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              COD Max Limit (₹)
              <input
                type="number"
                value={Math.round(settings.codMaxPaise / 100)}
                onChange={(e) =>
                  setSettings({ ...settings, codMaxPaise: Number(e.target.value) * 100 })
                }
                className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              Prep Time (mins)
              <input
                type="number"
                value={settings.defaultPrepMinutes}
                onChange={(e) =>
                  setSettings({ ...settings, defaultPrepMinutes: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
        </form>
      )}

      {/* In-House Riders */}
      <section className="rounded-2xl border border-[#d9cba9] bg-[#f8f3e5] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-serif text-2xl">
            <Bike size={20} className="text-[#174f31]" />
            In-House Delivery Partners ({riders.length})
          </h2>
          <a
            href="/rider"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#174f31] underline"
          >
            Open Rider PWA (/rider)
          </a>
        </div>

        <form onSubmit={handleCreateRider} className="grid gap-2.5 sm:grid-cols-5">
          <input
            required
            placeholder="Rider name"
            value={riderForm.name}
            onChange={(e) => setRiderForm({ ...riderForm, name: e.target.value })}
            className="rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="Phone (+91…)"
            value={riderForm.phone}
            onChange={(e) => setRiderForm({ ...riderForm, phone: e.target.value })}
            className="rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-xs"
          />
          <input
            placeholder="Email (for Rider PWA login)"
            value={riderForm.email}
            onChange={(e) => setRiderForm({ ...riderForm, email: e.target.value })}
            className="rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-xs"
          />
          <input
            placeholder="Vehicle (e.g. PY-01-AB-1234)"
            value={riderForm.vehicleNumber}
            onChange={(e) => setRiderForm({ ...riderForm, vehicleNumber: e.target.value })}
            className="rounded-xl border border-[#d9cba9] bg-white px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#174f31] px-3 py-2 text-xs font-bold text-white"
          >
            <Plus size={14} /> Add Rider
          </button>
        </form>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {riders.map((rider) => (
            <div
              key={rider.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#d9cba9] bg-white p-3 text-xs"
            >
              <div>
                <p className="font-bold text-sm">{rider.name}</p>
                <p className="text-[#596258]">
                  {rider.phone} · {rider.vehicleType}
                  {rider.vehicleNumber ? ` (${rider.vehicleNumber})` : ''}
                </p>
                <p className="text-[11px] text-[#174f31]">
                  Active deliveries: {rider.assignments?.length ?? 0}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiRequest(`/staff/riders/${rider.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ isActive: !rider.isActive }),
                  });
                  await loadAll();
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                  rider.isActive
                    ? 'bg-[#e7f2e8] text-[#174f31]'
                    : 'bg-neutral-200 text-neutral-600'
                }`}
              >
                {rider.isActive ? 'Active' : 'Inactive'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
