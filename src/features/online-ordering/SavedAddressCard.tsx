import React from 'react';
import { CheckCircle2, Home, Briefcase, MapPin, Pencil, Star, Trash2, AlertTriangle } from 'lucide-react';
import type { SavedAddress } from './types';

interface SavedAddressCardProps {
  address: SavedAddress;
  selected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault: () => void;
}

export const SavedAddressCard: React.FC<SavedAddressCardProps> = ({
  address,
  selected,
  onSelect,
  onEdit,
  onDelete,
  onSetDefault,
}) => {
  const label = (address.label || 'HOME').toUpperCase();
  const unavailable = address.isServiceable === false;

  const LabelIcon = label === 'WORK' ? Briefcase : label === 'HOME' ? Home : MapPin;

  return (
    <div
      onClick={() => {
        if (!unavailable) onSelect();
      }}
      className={`rounded-2xl border p-4 transition-all ${
        unavailable
          ? 'cursor-not-allowed border-red-200 bg-red-50/50 opacity-75'
          : selected
          ? 'cursor-pointer border-[#174f31] bg-[#e7f2e8] ring-2 ring-[#174f31]/20'
          : 'cursor-pointer border-[#d5c7a6] bg-[#fffaf0] hover:border-[#174f31]/60'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#174f31] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            <LabelIcon size={11} />
            {label}
          </span>
          {address.isDefault && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#c5a880] bg-[#f3ecd9] px-2 py-0.5 text-[10px] font-semibold text-[#6c5229]">
              <Star size={10} className="fill-current" />
              Default
            </span>
          )}
          {typeof address.distanceKm === 'number' && (
            <span className="text-[11px] font-medium text-[#596258]">
              {address.distanceKm.toFixed(1)} km
            </span>
          )}
        </div>

        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {!address.isDefault && !unavailable && (
            <button
              type="button"
              onClick={onSetDefault}
              className="rounded-lg px-2 py-1 text-[11px] font-medium text-[#174f31] hover:bg-[#174f31]/10"
              title="Set as default"
            >
              Set Default
            </button>
          )}
          <button
            type="button"
            onClick={onEdit}
            className="rounded-lg p-1.5 text-[#596258] hover:bg-black/5 hover:text-[#26352b]"
            aria-label="Edit address"
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
            aria-label="Delete address"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-start justify-between gap-2">
        <div className="text-xs leading-relaxed text-[#26352b]">
          <p className="font-semibold">
            {address.recipient} · <span className="font-normal text-[#596258]">{address.phone}</span>
          </p>
          <p className="mt-0.5 text-[#465347]">
            {address.line1}
            {address.line2 ? `, ${address.line2}` : ''}
            {address.landmark ? ` (Near ${address.landmark})` : ''}
          </p>
          <p className="text-[#596258]">
            {address.city}, {address.state} – <strong>{address.postalCode}</strong>
          </p>
        </div>

        {selected && !unavailable && (
          <CheckCircle2 size={18} className="mt-1 shrink-0 text-[#174f31]" />
        )}
      </div>

      {unavailable && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-red-700">
          <AlertTriangle size={12} />
          <span>{address.unserviceableReason || 'Currently outside our 7 km delivery zone'}</span>
        </p>
      )}
    </div>
  );
};
