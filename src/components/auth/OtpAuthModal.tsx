import React, { useState } from 'react';
import { Mail, Phone, User, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export interface AuthUser {
  id: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  role: string;
}

interface OtpAuthModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  initialName?: string;
  initialPhone?: string;
  initialEmail?: string;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export const OtpAuthModal: React.FC<OtpAuthModalProps> = ({
  open,
  title = 'Sign In or Sign Up to Continue',
  subtitle = 'Verify your email or mobile number with a quick one-time code.',
  initialName = '',
  initialPhone = '',
  initialEmail = '',
  onClose,
  onAuthenticated,
}) => {
  const [method, setMethod] = useState<'email' | 'phone'>(initialPhone && !initialEmail ? 'phone' : 'email');
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState(initialPhone);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSendOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (method === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError('Enter a valid email address.');
        return;
      }
    } else {
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        setError('Enter a valid 10 to 15 digit mobile number.');
        return;
      }
    }

    setBusy(true);
    try {
      const payload = method === 'email' ? { email: email.trim() } : { phone: phone.trim() };
      const res = await apiRequest<{ message: string; devOtp?: string }>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setOtpSent(true);
      setOtp('');
      setDevOtpHint(res.devOtp || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!otpSent || otp.length < 6) return;
    setError('');
    setBusy(true);
    try {
      const payload = {
        ...(method === 'email' ? { email: email.trim() } : { phone: phone.trim() }),
        code: otp,
        ...(name.trim() ? { name: name.trim() } : {}),
      };
      const res = await apiRequest<{ user: AuthUser }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      window.dispatchEvent(new Event('rasoraa-auth-changed'));
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="otp-modal-title"
        className="w-full max-w-md rounded-t-3xl border border-[#d5c7a6] bg-[#f8f4e9] p-6 text-[#26352b] shadow-2xl sm:rounded-3xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#174f31]">
              RASORAA · GUEST VERIFICATION
            </p>
            <h2 id="otp-modal-title" className="mt-1 font-serif text-2xl font-medium text-[#26352b]">
              {title}
            </h2>
            <p className="mt-1 text-xs text-[#596258]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-[#596258] hover:bg-black/5"
            aria-label="Close sign in popup"
          >
            <X size={20} />
          </button>
        </div>

        {!otpSent && (
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-[#d5c7a6] bg-[#efe5cc] p-1">
            <button
              type="button"
              onClick={() => {
                setMethod('email');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                method === 'email' ? 'bg-[#174f31] text-white' : 'text-[#26352b]'
              }`}
            >
              <Mail size={14} />
              <span>Email OTP</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMethod('phone');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                method === 'phone' ? 'bg-[#174f31] text-white' : 'text-[#26352b]'
              }`}
            >
              <Phone size={14} />
              <span>Mobile SMS</span>
            </button>
          </div>
        )}

        <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="mt-4 space-y-3.5">
          {!otpSent && (
            <label className="block text-xs font-semibold text-[#26352b]">
              Your Name (optional)
              <div className="relative mt-1">
                <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8e6c3c]" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Guest name"
                  className="w-full rounded-xl border border-[#d5c7a6] bg-white py-2.5 pl-10 pr-3 text-sm text-[#26352b]"
                />
              </div>
            </label>
          )}

          {method === 'email' ? (
            <label className="block text-xs font-semibold text-[#26352b]">
              Email Address
              <div className="relative mt-1">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8e6c3c]" />
                <input
                  required
                  type="email"
                  readOnly={otpSent}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#d5c7a6] bg-white py-2.5 pl-10 pr-3 text-sm text-[#26352b]"
                />
              </div>
            </label>
          ) : (
            <label className="block text-xs font-semibold text-[#26352b]">
              Mobile Number
              <div className="relative mt-1">
                <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8e6c3c]" />
                <input
                  required
                  type="tel"
                  readOnly={otpSent}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-[#d5c7a6] bg-white py-2.5 pl-10 pr-3 text-sm text-[#26352b]"
                />
              </div>
            </label>
          )}

          {otpSent && (
            <label className="block text-xs font-semibold text-[#26352b]">
              6-Digit Verification Code
              <input
                required
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="mt-1 w-full rounded-xl border border-[#d5c7a6] bg-white px-4 py-3 text-center font-mono text-base tracking-[0.3em] text-[#26352b]"
              />
            </label>
          )}

          {devOtpHint && (
            <p className="rounded-xl bg-[#e7f2e8] px-3 py-2 text-center font-mono text-xs text-[#174f31]">
              Dev OTP: <strong>{devOtpHint}</strong>
            </p>
          )}

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || (otpSent && otp.length < 6)}
            className="w-full rounded-xl bg-[#174f31] py-3 text-sm font-bold text-white transition-colors hover:bg-[#143d22] disabled:opacity-50"
          >
            {busy ? 'Please wait…' : otpSent ? 'Verify & Continue' : 'Send OTP'}
          </button>

          {otpSent && (
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setOtp('');
                setError('');
              }}
              className="w-full text-center text-xs font-semibold text-[#174f31] hover:underline"
            >
              Change {method === 'email' ? 'email address' : 'mobile number'}
            </button>
          )}
        </form>
      </section>
    </div>
  );
};
