import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Sparkles, Utensils } from 'lucide-react';
import { RasoraaBook } from '../components/menu/RasoraaBook';
import { apiRequest, formatRupees } from '../lib/api';

type LiveMenuItem = {
  id: string;
  name: string;
  description?: string | null;
  currentPricePaise: number;
  imageUrl?: string | null;
};

type LiveMenuCategory = {
  id: string;
  name: string;
  items: LiveMenuItem[];
};

export const MenuPage: React.FC = () => {
  const [categories, setCategories] = useState<LiveMenuCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<LiveMenuCategory[]>('/menu')
      .then((data) => setCategories(data.filter((c) => c.items.length > 0)))
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-[#e4d9bc] px-4 pb-20 pt-28 text-[#26352b] sm:px-6">
      <section className="mx-auto max-w-6xl text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#c5a880]/50 bg-[#f3ecd9] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#26352b]">
          <Sparkles className="h-4 w-4 text-[#1b512d]" />
          100% Pure Indian Vegetarian Gastronomy
        </div>
        <h1 className="font-serif text-4xl font-medium text-[#26352b] sm:text-5xl md:text-6xl">
          The Rasoraa Menu
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#4d5148] sm:text-lg">
          Turn through our official dining folio or browse our live kitchen menu below.
        </p>
      </section>

      <section className="mx-auto mt-10 max-w-6xl" aria-label="Interactive restaurant menu book">
        <RasoraaBook onSelectDish={() => undefined} />
      </section>

      {/* Live Database-Synced Menu (Updates immediately when saved in Admin Panel) */}
      <section className="mx-auto mt-16 max-w-5xl" aria-label="Live menu and prices">
        <div className="mb-8 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#16836b]">
            LIVE KITCHEN CARTE
          </p>
          <h2 className="mt-2 font-serif text-3xl text-[#26352b] sm:text-4xl">
            Today&apos;s Menu &amp; Prices
          </h2>
        </div>

        {loading ? (
          <p className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-6 text-center text-sm text-[#596052]">
            Loading live menu…
          </p>
        ) : categories.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 shadow-sm sm:p-6"
              >
                <div className="mb-3 flex items-center gap-2 border-b border-[#d5c7a6] pb-2">
                  <Utensils className="h-4 w-4 text-[#1b512d]" />
                  <h3 className="font-serif text-xl font-semibold text-[#26352b]">{cat.name}</h3>
                </div>
                <ul className="divide-y divide-[#e2d8c2]">
                  {cat.items.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                      <div className="flex items-start gap-3">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-12 w-12 shrink-0 rounded-lg border border-[#d5c7a6] object-cover"
                          />
                        )}
                        <div>
                          <p className="font-medium text-[#26352b]">{item.name}</p>
                          {item.description && (
                            <p className="mt-0.5 text-xs text-[#596052]">{item.description}</p>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono font-semibold text-[#1b512d]">
                        {formatRupees(item.currentPricePaise)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <div className="mt-12 flex flex-wrap justify-center gap-3">
        <Link
          to="/reservations"
          className="inline-flex items-center gap-2 rounded-full bg-[#1b512d] px-6 py-3 text-sm font-semibold uppercase tracking-wider text-[#f8f3e5] shadow-lg transition hover:bg-[#143d22]"
        >
          <Calendar className="h-4 w-4" /> Reserve a Table
        </Link>
        <Link
          to="/online-order"
          className="inline-flex items-center gap-2 rounded-full border border-[#1b512d] px-6 py-3 text-sm font-semibold uppercase tracking-wider text-[#1b512d] transition hover:bg-[#1b512d] hover:text-white"
        >
          Order Online
        </Link>
      </div>
    </main>
  );
};
