import React, { useState } from 'react';
import { Crosshair, Loader2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { AddressLabel, SavedAddress } from './types';

interface AddressFormModalProps {
  open: boolean;
  initial?: SavedAddress | null;
  defaultRecipient?: string;
  defaultPhone?: string;
  onClose: () => void;
  onSaved: (address: SavedAddress) => void;
}

export const AddressFormModal: React.FC<AddressFormModalProps> = ({
  open,
  initial,
  defaultRecipient = '',
  defaultPhone = '',
  onClose,
  onSaved,
}) => {
  const [label, setLabel] = useState<AddressLabel>((initial?.label as AddressLabel) || 'HOME');
  const [recipient, setRecipient] = useState(initial?.recipient || defaultRecipient);
  const [phone, setPhone] = useState(initial?.phone || defaultPhone);
  const [line1, setLine1] = useState(initial?.line1 || '');
  const [line2, setLine2] = useState(initial?.line2 || '');
  const [landmark, setLandmark] = useState(initial?.landmark || '');
  const [city, setCity] = useState(initial?.city || 'Puducherry');
  const [stateName, setStateName] = useState(initial?.state || 'Puducherry');
  const [postalCode, setPostalCode] = useState(initial?.postalCode || '605001');
  const [latitude, setLatitude] = useState<number | undefined>(initial?.latitude ?? undefined);
  const [longitude, setLongitude] = useState<number | undefined>(initial?.longitude ?? undefined);
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? true);
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location services are not supported in this browser. Enter your address manually below.');
      return;
    }
    setError('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError('Could not read GPS location. You can still enter your address and pincode manually.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = {
        label,
        recipient: recipient.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        ...(line2.trim() ? { line2: line2.trim() } : {}),
        ...(landmark.trim() ? { landmark: landmark.trim() } : {}),
        city: city.trim(),
        state: stateName.trim(),
        postalCode: postalCode.trim(),
        ...(latitude !== undefined && longitude !== undefined ? { latitude, longitude } : {}),
        isDefault,
      };
      const saved = initial
        ? await apiRequest<SavedAddress>(`/v1/customers/addresses/${initial.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await apiRequest<SavedAddress>('/v1/customers/addresses', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save address.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="address-modal-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#d5c7a6] bg-[#f8f4e9] p-5 text-[#26352b] shadow-2xl sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#174f31]">
              DELIVERY ADDRESS
            </p>
            <h2 id="address-modal-title" className="mt-1 font-serif text-2xl font-medium">
              {initial ? 'Edit Saved Address' : 'Add Delivery Address'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-[#596258] hover:bg-black/5">
            <X size={20} />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#d5c7a6] bg-[#efe5cc] p-3">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className="inline-flex items-center gap-2 rounded-full bg-[#174f31] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#123d26] disabled:opacity-60"
          >
            {locating ? <Loader2 size={13} className="animate-spin" /> : <Crosshair size={13} />}
            <span>{locating ? 'Detecting GPS…' : 'Use Current Location'}</span>
          </button>
          <span className="text-[11px] text-[#596258]">
            {latitude !== undefined && longitude !== undefined
              ? `Pinned: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
              : 'Optional — or enter manually below'}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(['HOME', 'WORK', 'OTHER'] as AddressLabel[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setLabel(opt)}
                className={`rounded-xl border py-2 text-xs font-bold transition-colors ${
                  label === opt
                    ? 'border-[#174f31] bg-[#174f31] text-white'
                    : 'border-[#d5c7a6] bg-white text-[#26352b]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold">
              Recipient Name *
              <input
                required
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2.5 text-sm"
                placeholder="Full name"
              />
            </label>
            <label className="block text-xs font-semibold">
              Delivery Phone *
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2.5 text-sm"
                placeholder="+91 98765 43210"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold">
            House / Flat / Building / Street *
            <input
              required
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2.5 text-sm"
              placeholder="No. 14, Mission Street"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold">
              Locality / Area
              <input
                value={line2}
                onChange={(e) => setLine2(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2.5 text-sm"
                placeholder="White Town"
              />
            </label>
            <label className="block text-xs font-semibold">
              Landmark
              <input
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2.5 text-sm"
                placeholder="Near Bharathi Park"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block text-xs font-semibold">
              City *
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2.5 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              State *
              <input
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2.5 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              Pincode *
              <input
                required
                inputMode="numeric"
                maxLength={6}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-2.5 text-sm"
                placeholder="605001"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 pt-1 text-xs font-medium text-[#26352b]">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-[#174f31]"
            />
            <span>Save as default delivery address</span>
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#174f31] py-3 text-sm font-bold text-white hover:bg-[#123d26] disabled:opacity-50"
          >
            {busy ? 'Validating & Saving…' : initial ? 'Save Address Changes' : 'Save & Use This Address'}
          </button>
        </form>
      </section>
    </div>
  );
};
