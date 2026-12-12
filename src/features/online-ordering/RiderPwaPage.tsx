import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bike, CheckCircle2, MapPin, PackageCheck, Phone, RefreshCw, XCircle } from 'lucide-react';
import { apiRequest, formatRupees } from '../../lib/api';
import { OtpAuthModal } from '../../components/auth/OtpAuthModal';

type RiderAssignment = {
  id: string;
  status: string;
  codCollectedPaise: number;
  order: {
    id: string;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    paymentMethod: string;
    paymentStatus: string;
    totalPaise: number;
    deliveryAddress?: {
      recipient?: string;
      phone?: string;
      line1?: string;
      line2?: string;
      landmark?: string;
      city?: string;
      postalCode?: string;
    } | null;
    items: { id: string; itemName: string; quantity: number }[];
  };
};

type RiderProfile = {
  id: string;
  name: string;
  phone: string;
  vehicleType: string;
  vehicleNumber?: string | null;
  isAvailable: boolean;
  assignments: RiderAssignment[];
};

export const RiderPwaPage: React.FC = () => {
  const [profile, setProfile] = useState<RiderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const loadRider = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<RiderProfile>('/v1/rider/me');
      setProfile(data);
    } catch (err) {
      setProfile(null);
      setError(err instanceof Error ? err.message : 'Sign in with your registered rider email.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRider();
  }, []);

  const handleToggleAvailable = async () => {
    if (!profile) return;
    await apiRequest('/v1/rider/availability', {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable: !profile.isAvailable }),
    });
    await loadRider();
  };

  return (
    <main className="min-h-screen bg-[#f5f0e2] px-4 pb-16 pt-6 text-[#26352b]">
      <div className="mx-auto max-w-xl space-y-5">
        <header className="flex items-center justify-between rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#174f31] text-white">
              <Bike size={18} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#174f31]">
                RASORAA RIDER APP
              </p>
              <h1 className="font-serif text-xl font-semibold">
                {profile ? profile.name : 'Delivery Partner Portal'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {profile && (
              <button
                type="button"
                onClick={() => void handleToggleAvailable()}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                  profile.isAvailable
                    ? 'bg-[#174f31] text-white'
                    : 'border border-[#d5c7a6] bg-white text-[#596258]'
                }`}
              >
                {profile.isAvailable ? 'Online' : 'Offline'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadRider()}
              className="rounded-full border border-[#d5c7a6] bg-white p-2"
              aria-label="Refresh deliveries"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </header>

        {loading ? (
          <p className="py-10 text-center text-sm text-[#596258]">Loading assigned deliveries…</p>
        ) : !profile ? (
          <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 text-center space-y-3">
            <p className="text-sm text-[#596258]">{error}</p>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="rounded-full bg-[#174f31] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
            >
              Rider Email Sign In
            </button>
            <div>
              <Link to="/" className="text-xs text-[#174f31] underline">
                Back to RASORAA Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {profile.assignments.length === 0 ? (
              <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-8 text-center text-sm text-[#596258]">
                No deliveries assigned right now. Stay Online to receive orders.
              </div>
            ) : (
              profile.assignments.map((a) => {
                const isCod = a.order.paymentMethod === 'ON_DELIVERY';
                const addr = a.order.deliveryAddress;
                const mapQuery = encodeURIComponent(
                  [addr?.line1, addr?.line2, addr?.city || 'Puducherry', addr?.postalCode]
                    .filter(Boolean)
                    .join(', '),
                );
                return (
                  <div
                    key={a.id}
                    className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#174f31]">
                        {a.order.orderNumber} · {a.status}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isCod ? 'bg-amber-100 text-amber-800' : 'bg-[#e7f2e8] text-[#174f31]'
                        }`}
                      >
                        {isCod ? `Collect COD ${formatRupees(a.order.totalPaise)}` : 'PREPAID (PhonePe)'}
                      </span>
                    </div>

                    <div className="text-xs space-y-1">
                      <p className="font-bold text-sm">{addr?.recipient || a.order.customerName}</p>
                      <p className="text-[#465347]">
                        {addr?.line1}
                        {addr?.line2 ? `, ${addr.line2}` : ''}
                        {addr?.landmark ? ` (${addr.landmark})` : ''} · {addr?.postalCode}
                      </p>
                      <p className="text-[#596258]">
                        {a.order.items.map((i) => `${i.quantity}× ${i.itemName}`).join(', ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={`tel:${addr?.phone || a.order.customerPhone}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#174f31]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#174f31]"
                      >
                        <Phone size={12} /> Call Customer
                      </a>
                      <a
                        href={`https://maps.google.com/?q=${mapQuery}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#174f31]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#174f31]"
                      >
                        <MapPin size={12} /> Open Maps
                      </a>
                    </div>

                    {a.status !== 'DELIVERED' && a.status !== 'FAILED' && (
                      <div className="grid grid-cols-3 gap-2 border-t border-[#e0d4b8] pt-3">
                        {a.status === 'ASSIGNED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/v1/rider/assignments/${a.id}/pickup`, { method: 'PATCH' });
                              await loadRider();
                            }}
                            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 py-2.5 text-xs font-bold text-white"
                          >
                            <PackageCheck size={14} /> Confirm Pickup
                          </button>
                        )}
                        {a.status === 'PICKED_UP' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/v1/rider/assignments/${a.id}/deliver`, {
                                method: 'PATCH',
                                body: JSON.stringify(
                                  isCod ? { codCollectedPaise: a.order.totalPaise } : {},
                                ),
                              });
                              await loadRider();
                            }}
                            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#174f31] py-2.5 text-xs font-bold text-white"
                          >
                            <CheckCircle2 size={14} />{' '}
                            {isCod ? 'Delivered & COD Collected' : 'Mark Delivered'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const reason = window.prompt('Reason for failed delivery:')?.trim();
                            if (!reason) return;
                            await apiRequest(`/v1/rider/assignments/${a.id}/fail`, {
                              method: 'PATCH',
                              body: JSON.stringify({ reason }),
                            });
                            await loadRider();
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-red-300 bg-red-50 py-2.5 text-xs font-bold text-red-700"
                        >
                          <XCircle size={14} /> Failed
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      <OtpAuthModal
        open={authModalOpen}
        title="Rider Portal Sign In"
        subtitle="Verify your registered delivery partner email."
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={() => {
          setAuthModalOpen(false);
          void loadRider();
        }}
      />
    </main>
  );
};
