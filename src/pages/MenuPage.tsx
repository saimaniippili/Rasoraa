import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Sparkles } from 'lucide-react';
import { RasoraaBook } from '../components/menu/RasoraaBook';

export const MenuPage: React.FC = () => (
  <main className="min-h-screen bg-[#e4d9bc] px-4 pb-20 pt-28 text-[#26352b] sm:px-6">
    <section className="mx-auto max-w-6xl text-center">
      <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#c5a880]/50 bg-[#f3ecd9] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#26352b]">
        <Sparkles className="h-4 w-4 text-[#1b512d]" />
        100% Pure Indian Vegetarian Gastronomy
      </div>
      <h1 className="font-serif text-4xl font-medium text-[#26352b] sm:text-5xl md:text-6xl">The Rasoraa Menu</h1>
      <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#4d5148] sm:text-lg">
        Turn through our official dining folio to explore the menu.
      </p>
    </section>
    <section className="mx-auto mt-10 max-w-6xl" aria-label="Interactive restaurant menu book">
      <RasoraaBook onSelectDish={() => undefined} />
    </section>
    <div className="mt-10 flex justify-center">
      <Link to="/reservations" className="inline-flex items-center gap-2 rounded-full bg-[#1b512d] px-6 py-3 text-sm font-semibold uppercase tracking-wider text-[#f8f3e5] shadow-lg transition hover:bg-[#143d22]">
        <Calendar className="h-4 w-4" /> Reserve a Table
      </Link>
    </div>
  </main>
);
