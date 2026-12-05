import React, { useState } from 'react';
import { CheckCircle2, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RESTAURANT_CONFIG } from '../config/restaurant.config';
import { Button } from '../components/common/Button';

export const LoginPage: React.FC = () => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [authSuccess, setAuthSuccess] = useState(false);
  const [otpError, setOtpError] = useState('');

  const handleSendOtp = (event: React.FormEvent) => {
    event.preventDefault();
    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      window.alert('Enter a valid phone number with 10 to 15 digits.');
      return;
    }
    setOtpError('');
    setOtpSent(true);
    setOtp('');
  };

  const handleSignIn = (event: React.FormEvent) => {
    event.preventDefault();
    if (otpSent && otp === '5829') {
      setAuthSuccess(true);
      return;
    }
    setOtpError('That code is not correct. Try again.');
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
            Sign in with your phone
          </p>
        </div>

        <section className="rounded-3xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 shadow-card sm:p-8">
          {authSuccess ? (
            <div className="space-y-4 py-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#b9c9b7] bg-[#e7eee3] text-[#1b512d]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h1 className="font-serif text-2xl font-semibold text-[#26352b]">You’re signed in</h1>
              <p className="text-sm text-[#596258]">Your phone number has been verified for this preview.</p>
              <Link to="/reservations" className="block pt-2">
                <Button variant="primary" size="md" className="w-full bg-[#1b512d] font-semibold text-[#f8f3e5] hover:bg-[#143d22]">
                  Proceed to Table Booking
                </Button>
              </Link>
              <button type="button" onClick={() => setAuthSuccess(false)} className="text-sm font-medium text-[#1b512d] hover:underline">
                Sign out
              </button>
            </div>
          ) : (
            <>
              <div className="mb-7 text-center">
                <h1 className="font-serif text-2xl font-semibold text-[#26352b]">Phone Sign In</h1>
                <p className="mt-1 text-sm text-[#596258]">We’ll verify your number with a one-time code.</p>
              </div>

              <form onSubmit={otpSent ? handleSignIn : handleSendOtp} className="space-y-5">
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
                    <p className="mt-2 text-xs leading-relaxed text-[#596258]">
                      SMS delivery is not connected in this preview. Use demo code <strong className="text-[#26352b]">5829</strong>.
                    </p>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={otpSent && otp.length < 4}
                  className="w-full rounded-xl bg-[#1b512d] py-3 font-semibold text-[#f8f3e5] shadow-md hover:bg-[#143d22] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {otpSent ? 'Sign In' : 'Send OTP'}
                </Button>
              </form>

              {otpSent && (
                <button type="button" onClick={() => { setOtpSent(false); setOtp(''); }} className="mt-5 w-full text-center text-sm font-medium text-[#1b512d] hover:underline">
                  Change phone number
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
};








