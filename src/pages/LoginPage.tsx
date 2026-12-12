import React, { useState } from 'react';
import { CheckCircle2, Facebook, Mail, Phone, User } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { RESTAURANT_CONFIG } from '../config/restaurant.config';
import { Button } from '../components/common/Button';
import { apiRequest, formatRupees } from '../lib/api';

type Customer = { id: string; name?: string | null; phone?: string | null; email?: string | null; role: string };
type OrderSummary = { id: string; orderNumber: string; status: string; totalPaise: number; createdAt: string; items: { itemName: string; quantity: number }[]; delivery?: { status: string; trackingCode?: string | null; estimatedAt?: string | null } | null };

export const LoginPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const tableParam = searchParams.get('table')?.trim() ?? '';
  const registeredTable = /^[A-Za-z0-9-]{1,16}$/.test(tableParam)
    ? tableParam.toUpperCase()
    : sessionStorage.getItem('rasoraa_table_code') || '';
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [authSuccess, setAuthSuccess] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [otpError, setOtpError] = useState('');
  const [busy, setBusy] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [history, setHistory] = useState<OrderSummary[]>([]);

  React.useEffect(() => {
    apiRequest<Customer>('/auth/me').then(async (current) => {
      setCustomer(current);
      const orders = await apiRequest<OrderSummary[]>('/me/orders');
      setHistory(orders);
    }).catch(() => undefined);
  }, []);

  const handleSendOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setOtpError('');
    if (authMethod === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setOtpError('Enter a valid email address.');
        return;
      }
    } else {
      const digits = phoneNumber.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        setOtpError('Enter a valid phone number with 10 to 15 digits.');
        return;
      }
    }
    setBusy(true);
    try {
      const payload = authMethod === 'email' ? { email: email.trim() } : { phone: phoneNumber.trim() };
      const res = await apiRequest<{ message: string; devOtp?: string }>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setOtpSent(true);
      setOtp('');
      setDevOtpHint(res.devOtp || '');
    } catch (error) {
      setOtpError(error instanceof Error ? error.message : 'Could not send code.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!otpSent) return;
    setOtpError('');
    setBusy(true);
    try {
      const payload = {
        ...(authMethod === 'email' ? { email: email.trim() } : { phone: phoneNumber.trim() }),
        code: otp,
        ...(fullName.trim() ? { name: fullName.trim() } : {}),
      };
      const result = await apiRequest<{ user: Customer }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setCustomer(result.user);
      setAuthSuccess(true);
      setHistory(await apiRequest<OrderSummary[]>('/me/orders'));
    } catch (error) {
      setOtpError(error instanceof Error ? error.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setCustomer(null); setAuthSuccess(false); setHistory([]); setOtpSent(false); setOtp('');
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#e4d9bc] px-4 pb-20 pt-28 font-sans text-[#26352b]">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 text-center">
          <Link to="/" className="group mb-3 inline-block rounded-2xl border border-[#d5c7a6] bg-[#f3ecd9] p-2 shadow-sm">
            <img
              src={RESTAURANT_CONFIG.brand.logoUrl}
              alt={RESTAURANT_CONFIG.brand.name}
              className="mx-auto h-16 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
            />
          </Link>
          <p className="text-xs font-bold uppercase tracking-widest text-[#1b512d]">
            Sign in or Sign up with OTP
          </p>
        </div>

        <section className="rounded-3xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 shadow-card sm:p-8">
          {customer || authSuccess ? (
            <div className="space-y-4 py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#b9c9b7] bg-[#e7eee3] text-[#1b512d]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h1 className="font-serif text-2xl font-semibold text-[#26352b]">
                {customer?.name ? `Welcome, ${customer.name}` : 'You’re signed in'}
              </h1>
              <p className="text-sm text-[#596258]">
                Signed in with {customer?.email || customer?.phone}. Your order history is private to this account.
              </p>
              {registeredTable && (
                <Link to={`/order?table=${encodeURIComponent(registeredTable)}`} className="block pt-2">
                  <Button variant="primary" size="md" className="w-full bg-[#1b512d] font-semibold text-[#f8f3e5] hover:bg-[#143d22]">
                    Order for Table {registeredTable}
                  </Button>
                </Link>
              )}
              <Link to="/reservations" className="block pt-2">
                <Button variant="primary" size="md" className="w-full bg-[#1b512d] font-semibold text-[#f8f3e5] hover:bg-[#143d22]">
                  Proceed to Table Booking
                </Button>
              </Link>
              <div className="mt-6 border-t border-[#d5c7a6] pt-4 text-left"><h2 className="font-serif text-xl">Order history &amp; delivery tracking</h2>{history.length ? <ul className="mt-3 divide-y divide-[#e2d8c2]">{history.map((order) => <li key={order.id} className="py-3 text-sm"><div className="flex justify-between gap-3"><strong>{order.orderNumber}</strong><span>{formatRupees(order.totalPaise)}</span></div><p className="mt-1 text-xs text-[#596258]">{order.status} · {order.items.map((item) => `${item.quantity}× ${item.itemName}`).join(', ')}</p>{order.delivery && <p className="mt-1 text-xs font-semibold text-[#167451]">Delivery: {order.delivery.status.replace(/_/g, ' ')}{order.delivery.trackingCode ? ` · Tracking ${order.delivery.trackingCode}` : ''}{order.delivery.estimatedAt ? ` · ETA ${new Date(order.delivery.estimatedAt).toLocaleString('en-IN')}` : ''}</p>}</li>)}</ul> : <p className="mt-2 text-sm text-[#596258]">No orders yet.</p>}</div>
              <button type="button" onClick={handleSignOut} className="mt-4 text-sm font-medium text-[#1b512d] hover:underline">
                Sign out
              </button>
            </div>
          ) : (
            <>
              <div className="mb-6 text-center">
                <h1 className="font-serif text-2xl font-semibold text-[#26352b]">Guest Sign In / Sign Up</h1>
                <p className="mt-1 text-sm text-[#596258]">
                  Verify your email or mobile number with a one-time code.
                </p>
              </div>

              {!otpSent && (
                <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-[#d5c7a6] bg-[#efe5cc] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('email');
                      setOtpError('');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                      authMethod === 'email' ? 'bg-[#1b512d] text-[#f8f3e5]' : 'text-[#26352b]'
                    }`}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Email OTP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('phone');
                      setOtpError('');
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                      authMethod === 'phone' ? 'bg-[#1b512d] text-[#f8f3e5]' : 'text-[#26352b]'
                    }`}
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Mobile SMS</span>
                  </button>
                </div>
              )}

              <form onSubmit={otpSent ? handleSignIn : handleSendOtp} className="space-y-4">
                {!otpSent && (
                  <div>
                    <label htmlFor="guest-name" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#354339]">
                      Your Name (optional)
                    </label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8e6c3c]" />
                      <input
                        id="guest-name"
                        type="text"
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        placeholder="Your name"
                        className="w-full rounded-xl border border-[#d5c7a6] bg-[#efe5cc] py-3 pl-11 pr-4 text-sm text-[#26352b] placeholder:text-[#77796f] focus:border-[#1b512d] focus:bg-[#fdfaf1] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {authMethod === 'email' ? (
                  <div>
                    <label htmlFor="guest-email" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#354339]">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8e6c3c]" />
                      <input
                        id="guest-email"
                        type="email"
                        autoComplete="email"
                        readOnly={otpSent}
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-[#d5c7a6] bg-[#efe5cc] py-3 pl-11 pr-4 text-sm text-[#26352b] placeholder:text-[#77796f] focus:border-[#1b512d] focus:bg-[#fdfaf1] focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="phone-number" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#354339]">
                      Phone number
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8e6c3c]" />
                      <input
                        id="phone-number"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        readOnly={otpSent}
                        required
                        value={phoneNumber}
                        onChange={(event) => setPhoneNumber(event.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full rounded-xl border border-[#d5c7a6] bg-[#efe5cc] py-3 pl-11 pr-4 text-sm text-[#26352b] placeholder:text-[#77796f] focus:border-[#1b512d] focus:bg-[#fdfaf1] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {!otpSent && otpError && <p className="text-xs font-medium text-[#9b3d32]">{otpError}</p>}

                {otpSent && (
                  <div>
                    <label htmlFor="phone-otp" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#354339]">
                      One-time code
                    </label>
                    <input
                      id="phone-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      value={otp}
                      onChange={(event) => { setOtp(event.target.value.replace(/\D/g, '')); setOtpError(''); }}
                      placeholder="Enter your code"
                      className="w-full rounded-xl border border-[#d5c7a6] bg-[#efe5cc] px-4 py-3 text-center font-mono tracking-[0.3em] text-[#26352b] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#77796f] focus:border-[#1b512d] focus:bg-[#fdfaf1] focus:outline-none"
                    />
                    {otpError && <p className="mt-2 text-xs font-medium text-[#9b3d32]">{otpError}</p>}
                    {devOtpHint && (
                      <p className="mt-2 rounded-lg bg-[#e7f2e8] px-3 py-1.5 text-center font-mono text-xs text-[#174f31]">
                        Dev OTP: <strong>{devOtpHint}</strong>
                      </p>
                    )}
                    <p className="mt-2 text-xs leading-relaxed text-[#596258]">
                      {authMethod === 'email'
                        ? 'Enter the 6-digit code sent to your email.'
                        : 'Enter the 6-digit code sent to your mobile number.'}
                    </p>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={busy || (otpSent && otp.length < 6)}
                  className="w-full rounded-xl bg-[#1b512d] py-3 font-semibold text-[#f8f3e5] shadow-md hover:bg-[#143d22] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? 'Please wait…' : otpSent ? 'Verify & Sign In' : 'Send OTP'}
                </Button>
              </form>

              {otpSent && (
                <button type="button" onClick={() => { setOtpSent(false); setOtp(''); setOtpError(''); }} className="mt-5 w-full text-center text-sm font-medium text-[#1b512d] hover:underline">
                  Change {authMethod === 'email' ? 'email address' : 'phone number'}
                </button>
              )}
              <a
                href={RESTAURANT_CONFIG.social.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 border-t border-[#d5c7a6] pt-5 text-sm font-medium text-[#1b512d] hover:underline"
              >
                <Facebook className="h-4 w-4" aria-hidden="true" />
                Visit us on Facebook
              </a>
            </>
          )}
        </section>
      </div>
    </main>
  );
};








