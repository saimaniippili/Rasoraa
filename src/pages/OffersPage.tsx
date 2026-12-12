import React from 'react';
import { CalendarDays, Clock3, MapPin, PartyPopper, Phone, Pizza, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RESTAURANT_CONFIG } from '../config/restaurant.config';

const offers = [
  {
    title: 'South Indian Meals',
    price: '₹139',
    description: 'A special price for a South Indian meal during our grand-opening offer.',
    icon: UtensilsCrossed,
  },
  {
    title: 'North Indian Meals',
    price: '₹189',
    description: 'Enjoy a North Indian meal as part of the grand-opening celebration.',
    icon: UtensilsCrossed,
  },
  {
    title: 'Pizza',
    price: 'Buy 1, Get 1 Free',
    description: 'Order one pizza and get another free during the offer period.',
    icon: Pizza,
  },
];

export const OffersPage: React.FC = () => (
  <main className="min-h-screen bg-[#e4d9bc] pb-20 pt-28 text-[#26352b]">
    <section className="relative overflow-hidden border-y border-[#c5a880]/50 bg-[#143d22] px-4 py-16 text-center text-[#f8f3e5] sm:py-24">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(197,168,128,0.2),transparent_60%)]" />
      <div className="relative mx-auto max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#c5a880]/50 bg-black/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#e2cca6]">
          <PartyPopper className="h-4 w-4" />
          Grand Opening · 13 December 2026
        </span>
        <h1 className="mt-5 font-serif text-4xl font-semibold sm:text-6xl">Offers &amp; Group Dining</h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#f8f3e5]/80 sm:text-base">
          Celebrate Rasoraa’s opening with special meal and pizza offers, or bring your family and friends together over vegetarian dining in White Town.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm text-[#e2cca6]">
          <span className="inline-flex items-center gap-2"><Clock3 className="h-4 w-4" /> Daily, {RESTAURANT_CONFIG.branches[0].hours.daily}</span>
          <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4" /> White Town, Puducherry</span>
        </div>
      </div>
    </section>

    <div className="mx-auto mt-12 max-w-6xl space-y-14 px-4 sm:px-6 lg:px-8">
      <section aria-labelledby="opening-offers-heading">
        <div className="mb-7 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#1b512d]">A little something to celebrate</p>
          <h2 id="opening-offers-heading" className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">Grand Opening Offers</h2>
          <p className="mt-2 text-sm text-[#596258]">Available from 12:30 PM to 2:30 PM · Valid through 31 December 2026</p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {offers.map(({ title, price, description, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#c5a880]/60 bg-[#e7eee3] text-[#1b512d]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 font-serif text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#596258]">{description}</p>
              <p className="mt-5 border-t border-[#d5c7a6] pt-4 text-2xl font-bold text-[#1b512d]">{price}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="grid items-center gap-8 rounded-3xl border border-[#c5a880]/60 bg-[#f8f3e5] p-6 shadow-sm sm:p-9 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#1b512d]">Bring everyone together</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold">Group Dining at Rasoraa</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#596258]">
            Planning a family get-together, a celebration or a meal with friends? We welcome group and party booking enquiries. Contact our team to discuss your date and arrangements.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a
              href="https://wa.me/919484594845?text=Hello%20Rasoraa%2C%20I%27d%20like%20to%20enquire%20about%20group%20dining."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1b512d] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#143d22]"
            >
              <PartyPopper className="h-4 w-4" /> Enquire about group dining
            </a>
            <Link
              to="/reservations"
              className="inline-flex items-center justify-center rounded-full border border-[#1b512d]/40 px-5 py-3 text-sm font-semibold text-[#1b512d] transition-colors hover:bg-[#e7eee3]"
            >
              Reserve a table
            </Link>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#d5c7a6] bg-[#efe5cc] p-5 text-sm">
          <p className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#1b512d]" />
            <span>{RESTAURANT_CONFIG.branches[0].address}, {RESTAURANT_CONFIG.branches[0].neighborhood}, {RESTAURANT_CONFIG.branches[0].city}</span>
          </p>
          <a href={`tel:${RESTAURANT_CONFIG.branches[0].phone.replace(/\s/g, '')}`} className="flex items-center gap-3 font-semibold text-[#1b512d] hover:underline">
            <Phone className="h-5 w-5" /> {RESTAURANT_CONFIG.branches[0].phone}
          </a>
          <a href="tel:+919498832060" className="flex items-center gap-3 font-semibold text-[#1b512d] hover:underline">
            <Phone className="h-5 w-5" /> +91 94988 32060
          </a>
          <p className="flex items-center gap-3 text-[#596258]">
            <CalendarDays className="h-5 w-5 text-[#8e6c3c]" /> Daily, {RESTAURANT_CONFIG.branches[0].hours.daily}
          </p>
        </div>
      </section>
    </div>
  </main>
);
