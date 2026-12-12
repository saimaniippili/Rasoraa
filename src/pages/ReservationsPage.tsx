import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  Plus,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { OtpAuthModal, type AuthUser } from '../components/auth/OtpAuthModal';

type TableSlotStatus = {
  id: string;
  code: string;
  displayName: string;
  capacity: number;
  isBooked: boolean;
};

const times = ['12:30 PM', '1:30 PM', '4:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '10:00 PM'];
const BOOKING_FEE_PER_GUEST = 100;

const formatDateISO = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatSelectedDateHuman = (iso: string): string => {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const ReservationsPage: React.FC = () => {
  const todayObj = new Date();
  const todayISO = formatDateISO(todayObj);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState(todayISO);
  const [calendarViewDate, setCalendarViewDate] = useState<Date>(
    () => new Date(todayObj.getFullYear(), todayObj.getMonth(), 1),
  );
  const [time, setTime] = useState('8:00 PM');
  const [guests, setGuests] = useState(2);
  const [guestsInput, setGuestsInput] = useState('2');
  const [jain, setJain] = useState(false);
  const [satvik, setSatvik] = useState(false);
  const [selectedTableCode, setSelectedTableCode] = useState('');
  const [tables, setTables] = useState<TableSlotStatus[]>([]);
  const [availability, setAvailability] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [bookedConfirmation, setBookedConfirmation] = useState<{ tableCode?: string; status: string } | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const syncUser = () => {
      apiRequest<AuthUser>('/auth/me')
        .then((user) => {
          setAuthUser(user);
          if (user.name) setName((prev) => prev || user.name || '');
          if (user.phone) setPhone((prev) => prev || user.phone || '');
        })
        .catch(() => setAuthUser(null));
    };
    syncUser();
    window.addEventListener('rasoraa-auth-changed', syncUser);
    return () => window.removeEventListener('rasoraa-auth-changed', syncUser);
  }, []);

  const updateGuests = (next: number) => {
    const clamped = Math.min(10, Math.max(1, next));
    setGuests(clamped);
    setGuestsInput(String(clamped));
  };

  async function refreshAvailability() {
    setAvailability(null);
    const query = new URLSearchParams({ date, timeSlot: time, guests: String(guests) });
    try {
      const result = await apiRequest<{ available: boolean; tables?: TableSlotStatus[] }>(
        `/reservations/availability?${query}`,
      );
      setAvailability(result.available);
      setTables(result.tables ?? []);
      if (selectedTableCode) {
        const current = result.tables?.find((t) => t.code === selectedTableCode);
        if (!current || current.isBooked) setSelectedTableCode('');
      }
    } catch {
      setAvailability(null);
    }
  }

  useEffect(() => {
    void refreshAvailability();
  }, [date, time, guests]);

  async function performReservationSubmit() {
    setBusy(true);
    setErrorMessage('');
    setBookedConfirmation(null);
    try {
      const result = await apiRequest<{ status: string; table?: { code: string } }>('/reservations', {
        method: 'POST',
        body: JSON.stringify({
          customerName: name,
          customerPhone: phone,
          date,
          timeSlot: time,
          guests,
          ...(selectedTableCode ? { tableCode: selectedTableCode } : {}),
          specialRequests:
            [jain ? 'Jain preparation without root vegetables' : '', satvik ? 'Satvik preparation' : '']
              .filter(Boolean)
              .join('; ') || undefined,
        }),
      });
      setBookedConfirmation({ tableCode: result.table?.code, status: result.status });
      setSelectedTableCode('');
      await refreshAvailability();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not send reservation request.');
      await refreshAvailability();
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (authUser) {
      await performReservationSubmit();
      return;
    }
    try {
      const user = await apiRequest<AuthUser>('/auth/me');
      setAuthUser(user);
      await performReservationSubmit();
    } catch {
      setAuthModalOpen(true);
    }
  }

  const calendarYear = calendarViewDate.getFullYear();
  const calendarMonthIndex = calendarViewDate.getMonth();
  const monthName = calendarViewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDayOfWeek = new Date(calendarYear, calendarMonthIndex, 1).getDay();
  const totalDaysInMonth = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
  const isCurrentMonth =
    calendarYear === todayObj.getFullYear() && calendarMonthIndex === todayObj.getMonth();

  const handlePrevMonth = () => {
    if (!isCurrentMonth) {
      setCalendarViewDate(new Date(calendarYear, calendarMonthIndex - 1, 1));
    }
  };
  const handleNextMonth = () => {
    setCalendarViewDate(new Date(calendarYear, calendarMonthIndex + 1, 1));
  };
  const isDayDisabled = (day: number) =>
    formatDateISO(new Date(calendarYear, calendarMonthIndex, day)) < todayISO;
  const isDaySelected = (day: number) =>
    formatDateISO(new Date(calendarYear, calendarMonthIndex, day)) === date;
  const handleSelectDay = (day: number) => {
    if (!isDayDisabled(day)) {
      setDate(formatDateISO(new Date(calendarYear, calendarMonthIndex, day)));
    }
  };

  return (
    <main className="min-h-screen bg-[#e4d9bc] px-4 pb-16 pt-28 text-[#26352b] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16836b]">
            04 / SANCTUARIES &amp; CONCIERGE
          </p>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl">Reserve Your Table</h1>
          <p className="mt-3 text-[#596052]">
            Choose your date, twilight session, and party size. Live table availability updates automatically.
          </p>
        </header>

        <div className="mx-auto mt-10 max-w-4xl space-y-8">
          {/* Card 1: Location & Map Card */}
          <div className="space-y-4 text-left">
            <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 shadow-card sm:p-6">
              <div className="flex items-start justify-between gap-3 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#087c5b]">
                    ACTIVE LOCATION
                  </span>
                  <h2 className="mt-1 font-serif text-2xl font-light text-[#26352b]">
                    The Heritage Town Flagship
                  </h2>
                </div>
                <a
                  href="https://maps.google.com/?q=39,+Ambalathadayar+Madam+Street,+Heritage+Town,+Pondicherry+605001"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#087c5b] hover:underline"
                >
                  Google Maps <Navigation size={12} />
                </a>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#d5c7a6]">
                <iframe
                  title="RASORAA Puducherry location"
                  className="h-56 w-full"
                  loading="lazy"
                  src="https://www.google.com/maps?q=39%2C%20Ambalathadayar%20Madam%20St%2C%20Heritage%20Town%2C%20Puducherry%20605001&output=embed"
                />
              </div>

              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-[#465347]">
                <MapPin size={14} className="mt-0.5 shrink-0 text-[#087c5b]" />
                <span>39, Ambalathadayar Madam St, opposite YES BANK, Heritage Town, Puducherry, 605001</span>
              </p>
              <a
                href="tel:+919484594845"
                className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-[#087c5b] hover:underline"
              >
                <Phone size={14} /> +91 94845 94845
              </a>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#e0d4b8] pt-4 text-[11px]">
                <div className="rounded-xl border border-[#d5c7a6] bg-[#e9dfc7] p-3">
                  <span className="block text-[#596258]">Lunch Hours</span>
                  <strong className="mt-1 block text-[#26352b]">To be confirmed</strong>
                </div>
                <div className="rounded-xl border border-[#d5c7a6] bg-[#e9dfc7] p-3">
                  <span className="block text-[#596258]">Dinner Hours</span>
                  <strong className="mt-1 block text-[#26352b]">To be confirmed</strong>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#25D366]/40 bg-[#f3ecd9] p-4">
              <div>
                <span className="block text-xs font-medium uppercase tracking-wider text-[#087c5b]">
                  Reservations &amp; Enquiries
                </span>
                <span className="text-[11px] text-[#465347]">Table reservations and menu enquiries</span>
              </div>
              <a
                href="https://wa.me/919484594845"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#25D366] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-black transition-colors hover:bg-[#1EBE5D]"
              >
                <MessageCircle size={13} /> Chat
              </a>
            </div>
          </div>

          {/* Card 2: Luxury Dark Olive Sanctuary Table Suite */}
          <div>
            <form
              onSubmit={submit}
              className="sanctuary-suite-card space-y-5 rounded-2xl border border-[#EDE8D4]/30 bg-gradient-to-b from-[#4B4E3E] to-[#3E4133] p-5 text-left text-[#FAF8F5] shadow-2xl sm:p-7"
            >
              <h2 className="border-b border-[#EDE8D4]/25 pb-2 font-serif text-xl font-light text-[#FAF8F5] sm:text-2xl">
                Sanctuary Table Suite
              </h2>

              {/* Party Size & Booking Fee */}
              <div>
                <label className="mb-1.5 block text-[10.5px] font-sans uppercase tracking-widest text-[#E3DECA]">
                  Party Size
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => updateGuests(guests - 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EDE8D4]/40 text-[#FAF8F5] transition-colors hover:border-[#EDE8D4] hover:bg-white/10"
                    aria-label="Decrease guests"
                  >
                    <Minus size={13} />
                  </button>
                  <div className="w-16 text-center font-serif text-xl font-light text-[#FAF8F5]">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={2}
                      value={guestsInput}
                      aria-label="Number of guests"
                      onChange={(e) => {
                        const value = e.currentTarget.value;
                        if (/^\d{0,2}$/.test(value)) {
                          const count = Number(value);
                          if (count > 10) {
                            updateGuests(10);
                            return;
                          }
                          setGuestsInput(value);
                          if (count >= 1) setGuests(count);
                        }
                      }}
                      onBlur={() => setGuestsInput(String(guests))}
                      className="w-full appearance-none border-0 bg-transparent p-0 text-center text-[#FAF8F5] outline-none ring-0"
                    />
                    <span className="suite-muted-text block text-sm text-[#E3DECA]">
                      {guests === 1 ? 'Guest' : 'Guests'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateGuests(guests + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EDE8D4]/40 text-[#FAF8F5] transition-colors hover:border-[#EDE8D4] hover:bg-white/10"
                    aria-label="Increase guests"
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#EDE8D4]/20 pt-3">
                  <span className="suite-muted-text text-xs text-[#E3DECA]">
                    Booking Amount ({guests} × ₹{BOOKING_FEE_PER_GUEST})
                  </span>
                  <span className="suite-light-text font-mono text-sm font-semibold text-[#EDE8D4]" aria-live="polite">
                    ₹{guests * BOOKING_FEE_PER_GUEST}
                  </span>
                </div>
              </div>

              {/* Dining Calendar Date */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-[10.5px] font-sans uppercase tracking-widest text-[#E3DECA]">
                    Dining Calendar Date
                  </label>
                  <span className="suite-light-text font-serif text-xs italic text-[#EDE8D4]">
                    {formatSelectedDateHuman(date)}
                  </span>
                </div>

                <div className="space-y-2 rounded-xl border border-[#d5c7a6] bg-[#f3ecd9] p-3 sm:p-3.5">
                  <div className="flex items-center justify-between border-b border-[#d5c7a6] pb-1.5">
                    <span className="font-serif text-base font-light tracking-wide text-[#26352B]">
                      {monthName}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handlePrevMonth}
                        disabled={isCurrentMonth}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[#d5c7a6] text-[#465347] transition-colors hover:border-[#C5A880] hover:text-[#26352B] disabled:cursor-not-allowed disabled:opacity-20"
                        aria-label="Previous Month"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={handleNextMonth}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[#d5c7a6] text-[#465347] transition-colors hover:border-[#C5A880] hover:text-[#26352B]"
                        aria-label="Next Month"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1 py-0.5 text-center text-[10px] font-sans uppercase tracking-wider text-[#6b7064]">
                    <span>Su</span>
                    <span>Mo</span>
                    <span>Tu</span>
                    <span>We</span>
                    <span>Th</span>
                    <span>Fr</span>
                    <span>Sa</span>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center">
                    {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                      <div key={`offset-${i}`} className="h-7 sm:h-7.5" />
                    ))}
                    {Array.from({ length: totalDaysInMonth }).map((_, i) => {
                      const day = i + 1;
                      const disabled = isDayDisabled(day);
                      const selected = isDaySelected(day);
                      const isToday =
                        todayObj.getDate() === day &&
                        todayObj.getMonth() === calendarMonthIndex &&
                        todayObj.getFullYear() === calendarYear;

                      return (
                        <button
                          key={`day-${day}`}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleSelectDay(day)}
                          className={`flex h-7 items-center justify-center rounded-lg font-mono text-xs transition-all duration-200 sm:h-7.5 ${
                            selected
                              ? 'scale-[1.05] border border-[#EDE8D4] bg-[#36392C] font-bold text-white shadow-[0_0_12px_rgba(40,43,32,0.5)]'
                              : disabled
                              ? 'cursor-not-allowed text-neutral-600 opacity-25'
                              : isToday
                              ? 'border border-[#C5A880]/40 text-[#9b7a4f] hover:bg-white/20'
                              : 'text-[#465347] hover:bg-white/30 hover:text-[#26352B]'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#d5c7a6] pt-1.5 text-[10.5px] text-[#465347]">
                    <span className="flex items-center gap-1.5 text-[#465347]">
                      <Calendar size={11} className="text-[#C5A880]" />
                      <span>
                        Reserved For: <strong className="text-[#26352B]">{formatSelectedDateHuman(date)}</strong>
                      </span>
                    </span>
                    <label className="flex cursor-pointer items-center gap-1 text-[#8f6f44] hover:underline">
                      <span>Pick from OS Datepicker</span>
                      <input
                        type="date"
                        min={todayISO}
                        value={date}
                        onChange={(e) => {
                          if (e.target.value) {
                            setDate(e.target.value);
                            const [y, m] = e.target.value.split('-').map(Number);
                            setCalendarViewDate(new Date(y, m - 1, 1));
                          }
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Twilight Session */}
              <div>
                <label className="mb-1.5 block text-[10.5px] font-sans uppercase tracking-widest text-[#E3DECA]">
                  Twilight Session
                </label>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {times.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTime(t)}
                      className={`rounded-lg border px-2 py-1.5 font-mono text-xs transition-colors ${
                        time === t
                          ? 'border-[#C5A880] bg-[#1B512D] text-[#E2CCA6]'
                          : 'border-[#d5c7a6] bg-[#f3ecd9] text-[#465347] hover:border-[#cabb98]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Table Availability Grid */}
              {tables.length > 0 && (
                <div>
                  <p className="mb-1.5 block text-[10.5px] font-sans uppercase tracking-widest text-[#E3DECA]">
                    Select Table · Live Status ({date} · {time})
                  </p>
                  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                    {tables.map((t) => {
                      const isSelected = selectedTableCode === t.code;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={t.isBooked}
                          onClick={() => setSelectedTableCode(isSelected ? '' : t.code)}
                          className={`rounded-lg border px-2 py-1.5 text-center text-xs font-semibold transition-colors ${
                            t.isBooked
                              ? 'cursor-not-allowed border-red-300/40 bg-red-950/60 text-red-200'
                              : isSelected
                              ? 'border-[#C5A880] bg-[#1B512D] text-[#FAF8F5]'
                              : 'border-[#d5c7a6] bg-[#f3ecd9] text-[#26352B] hover:border-[#C5A880]'
                          }`}
                        >
                          <span className="block font-mono">{t.code}</span>
                          <span className="block text-[10px] font-normal opacity-80">
                            {t.isBooked ? 'Booked' : 'Available'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Dietary Preferences */}
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setJain(!jain)}
                  className="flex items-center gap-2.5 rounded-xl border border-[#d5c7a6] bg-[#f3ecd9] p-2.5 text-left transition-colors hover:border-[#C5A880]/50"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      jain ? 'border-[#2E8B4E] bg-[#1B512D] text-[#E2CCA6]' : 'border-[#cabb98]'
                    }`}
                  >
                    {jain && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#26352B]">
                    Strict Jain Preparation
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSatvik(!satvik)}
                  className="flex items-center gap-2.5 rounded-xl border border-[#d5c7a6] bg-[#f3ecd9] p-2.5 text-left transition-colors hover:border-[#C5A880]/50"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      satvik ? 'border-[#2E8B4E] bg-[#1B512D] text-[#E2CCA6]' : 'border-[#cabb98]'
                    }`}
                  >
                    {satvik && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#26352B]">
                    Satvik Preparation
                  </span>
                </button>
              </div>

              {/* Patron Name & Mobile */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10.5px] font-sans uppercase tracking-widest text-[#E3DECA]">
                    Patron Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-lg border border-[#d5c7a6] bg-[#fffaf0] px-3.5 py-2.5 text-xs text-[#26352B] placeholder-[#858779] focus:border-[#C5A880] focus:outline-none sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-sans uppercase tracking-widest text-[#E3DECA]">
                    Mobile Telephone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-lg border border-[#d5c7a6] bg-[#fffaf0] px-3.5 py-2.5 text-xs text-[#26352B] placeholder-[#858779] focus:border-[#C5A880] focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              {/* Live Availability Note */}
              <p className="rounded-xl border border-[#EDE8D4]/20 bg-[#36392C]/80 px-3.5 py-2.5 text-xs text-[#E3DECA]">
                {availability === true
                  ? selectedTableCode
                    ? `Table ${selectedTableCode} is available and selected.`
                    : 'Tables are available. Pick a specific table above or we will assign the best one.'
                  : availability === false
                  ? 'All tables are booked for that time and party size. Please choose another option.'
                  : 'Checking live availability…'}
              </p>

              {bookedConfirmation && (
                <div
                  role="status"
                  className="flex items-center gap-3 rounded-xl border border-[#C5A880]/40 bg-[#1B512D]/90 p-4 text-sm text-[#FAF8F5]"
                >
                  <CheckCircle2 size={20} className="shrink-0 text-[#E2CCA6]" />
                  <div>
                    <p className="font-bold">
                      {bookedConfirmation.tableCode
                        ? `Table ${bookedConfirmation.tableCode} is Booked!`
                        : 'Table Booked!'}
                    </p>
                    <p className="text-xs text-[#E3DECA]">
                      Your booking for {date} at {time} ({guests} guests) is registered. Status: {bookedConfirmation.status}.
                    </p>
                  </div>
                </div>
              )}

              {errorMessage && (
                <p role="alert" className="rounded-xl border border-red-400/40 bg-red-950/70 px-3.5 py-2.5 text-xs text-red-200">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={busy || availability === false}
                className="w-full rounded-full border border-[#EDE8D4] bg-gradient-to-r from-[#3E4132] via-[#313428] to-[#3E4132] py-3 text-xs font-medium uppercase tracking-[0.2em] text-[#FAF8F5] shadow-2xl transition-all duration-500 hover:from-[#4A4D3D] hover:to-[#3E4132] hover:shadow-[0_0_30px_rgba(237,232,212,0.25)] disabled:cursor-not-allowed disabled:opacity-50 sm:py-3.5"
              >
                {busy ? 'Booking table…' : 'Send Reservation Enquiry'}
              </button>

              <p className="text-center text-xs text-[#E3DECA]/80">
                A reservation request is confirmed by restaurant staff.{' '}
                <Link to="/" className="underline hover:text-white">
                  Return home
                </Link>
              </p>
            </form>
          </div>
        </div>
      </div>

      <OtpAuthModal
        open={authModalOpen}
        title="Sign In to Confirm Reservation"
        subtitle="Verify your email or mobile number once to complete your table booking."
        initialName={name}
        initialPhone={phone}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setAuthUser(user);
          setAuthModalOpen(false);
          void performReservationSubmit();
        }}
      />
    </main>
  );
};
