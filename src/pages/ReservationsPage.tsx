import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { OtpAuthModal, type AuthUser } from '../components/auth/OtpAuthModal';

type TableSlotStatus = {
  id: string;
  code: string;
  displayName: string;
  capacity: number;
  isBooked: boolean;
};

const times = ['12:00 PM', '12:30 PM', '1:00 PM', '1:30 PM', '2:00 PM', '6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM'];
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export const ReservationsPage: React.FC = () => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('7:30 PM');
  const [guests, setGuests] = useState(2);
  const [jain, setJain] = useState(false);
  const [satvik, setSatvik] = useState(false);
  const [selectedTableCode, setSelectedTableCode] = useState('');
  const [tables, setTables] = useState<TableSlotStatus[]>([]);
  const [availability, setAvailability] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [bookedConfirmation, setBookedConfirmation] = useState<{ tableCode?: string; status: string } | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    apiRequest<AuthUser>('/auth/me')
      .then((user) => setAuthUser(user))
      .catch(() => undefined);
  }, []);
  const [errorMessage, setErrorMessage] = useState('');

  async function refreshAvailability() {
    setAvailability(null);
    const query = new URLSearchParams({ date, timeSlot: time, guests: String(guests) });
    try {
      const result = await apiRequest<{ available: boolean; tables?: TableSlotStatus[] }>(
        `/reservations/availability?${query}`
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

  return (
    <main className="min-h-screen bg-[#e4d9bc] px-4 pb-16 pt-28 text-[#26352b] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16836b]">
            04 / SANCTUARIES &amp; CONCIERGE
          </p>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl">Reserve Your Table</h1>
          <p className="mt-3 text-[#596052]">
            Choose your date, time, and party size. Live table availability updates automatically.
          </p>
        </header>

        <div className="mx-auto mt-10 grid max-w-5xl gap-7 lg:grid-cols-[0.8fr_1.2fr]">
          <section className="rounded-3xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 shadow-card sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#16836b]">ACTIVE LOCATION</p>
            <h2 className="mt-2 font-serif text-2xl">The Heritage Town Flagship</h2>
            <p className="mt-4 text-sm leading-relaxed">
              39, Ambalathadayar Madam St, opposite YES BANK, Heritage Town, Puducherry, 605001
            </p>
            <a className="mt-3 inline-block font-semibold text-[#16836b]" href="tel:+919484594845">
              +91 94845 94845
            </a>
            <div className="mt-6 overflow-hidden rounded-xl border border-[#d5c7a6]">
              <iframe
                title="RASORAA Puducherry location"
                className="h-64 w-full"
                loading="lazy"
                src="https://www.google.com/maps?q=39%2C%20Ambalathadayar%20Madam%20St%2C%20Heritage%20Town%2C%20Puducherry%20605001&output=embed"
              />
            </div>
          </section>

          <form onSubmit={submit} className="rounded-3xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 shadow-card sm:p-8">
            <h2 className="font-serif text-2xl">Sanctuary Table Suite</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold uppercase tracking-wider">
                Patron name
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-3 text-sm normal-case tracking-normal"
                  placeholder="Your name"
                />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider">
                Mobile telephone
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-3 text-sm normal-case tracking-normal"
                  placeholder="+91 98765 43210"
                />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider">
                Date
                <input
                  required
                  type="date"
                  min={today}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-3 text-sm"
                />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider">
                Arrival time
                <select
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#d5c7a6] bg-white px-3 py-3 text-sm"
                >
                  {times.map((slot) => (
                    <option key={slot}>{slot}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold uppercase tracking-wider sm:col-span-2">
                Party size · maximum 10 guests
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setGuests(Math.max(1, guests - 1))}
                    className="h-10 w-10 rounded-full border border-[#d5c7a6]"
                  >
                    −
                  </button>
                  <span className="min-w-20 text-center text-base font-semibold">
                    {guests} {guests === 1 ? 'guest' : 'guests'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuests(Math.min(10, guests + 1))}
                    className="h-10 w-10 rounded-full border border-[#d5c7a6]"
                  >
                    +
                  </button>
                </div>
              </label>
            </div>

            {/* Live Table Availability Grid (Available vs Booked) */}
            {tables.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#354339]">
                  Select Table (Live Status for {date} · {time})
                </p>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {tables.map((t) => {
                    const isSelected = selectedTableCode === t.code;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={t.isBooked}
                        onClick={() => setSelectedTableCode(isSelected ? '' : t.code)}
                        className={`rounded-xl border px-2 py-2 text-center text-xs font-semibold transition-colors ${
                          t.isBooked
                            ? 'cursor-not-allowed border-red-200 bg-red-50 text-red-700'
                            : isSelected
                            ? 'border-[#174f31] bg-[#174f31] text-white'
                            : 'border-[#d5c7a6] bg-white text-[#26352b] hover:border-[#174f31]'
                        }`}
                      >
                        <span className="block">{t.code}</span>
                        <span className="block text-[10px] font-normal">
                          {t.isBooked ? 'Booked' : 'Available'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={jain} onChange={(e) => setJain(e.target.checked)} />
                Strict Jain preparation
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={satvik} onChange={(e) => setSatvik(e.target.checked)} />
                Satvik preparation
              </label>
            </div>

            <p className="mt-5 rounded-xl bg-[#efe5cc] p-3 text-sm">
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
                className="mt-4 flex items-center gap-3 rounded-xl border border-[#174f31]/30 bg-[#e7eee3] p-4 text-sm text-[#174f31]"
              >
                <CheckCircle2 size={20} className="shrink-0" />
                <div>
                  <p className="font-bold">
                    {bookedConfirmation.tableCode
                      ? `Table ${bookedConfirmation.tableCode} is Booked!`
                      : 'Table Booked!'}
                  </p>
                  <p className="text-xs">
                    Your booking for {date} at {time} ({guests} guests) is registered. Status: {bookedConfirmation.status}.
                  </p>
                </div>
              </div>
            )}

            {errorMessage && (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || availability === false}
              className="mt-5 w-full rounded-full bg-[#174f31] px-5 py-4 text-xs font-bold uppercase tracking-[0.15em] text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? 'Booking table…' : 'Book Table'}
            </button>
            <p className="mt-4 text-center text-xs text-[#596052]">
              A reservation request is confirmed by restaurant staff.{' '}
              <Link to="/" className="underline">
                Return home
              </Link>
            </p>
          </form>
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
