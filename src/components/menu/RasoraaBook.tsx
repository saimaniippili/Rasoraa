import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { MenuItem, OFFICIAL_DISHES } from '../../data/menuData';
import './rasoraa-book.css';

const ThreeBookViewer = lazy(() =>
  import('./ThreeBookViewer').then((m) => ({ default: m.ThreeBookViewer }))
);

interface RasoraaBookProps {
  onSelectDish: (dish: MenuItem) => void;
}

const BookPlaceholder: React.FC = () => (
  <div className="mx-auto flex min-h-[420px] w-full max-w-4xl flex-col items-center justify-center rounded-3xl border border-[#C5A880]/30 bg-[#142219]/60 p-8 text-center">
    <p className="font-serif text-xl text-[#FAF8F5]">Preparing Royal Menu Folio…</p>
    <p className="mt-2 text-xs text-[#E3DECA]/80">Interactive 3D culinary book loads as you scroll here.</p>
  </div>
);

export const RasoraaBook: React.FC<RasoraaBookProps> = ({ onSelectDish }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || shouldLoad) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '450px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoad]);

  return (
    <div ref={containerRef} className="w-full">
      {shouldLoad ? (
        <Suspense fallback={<BookPlaceholder />}>
          <ThreeBookViewer
            onSelectDish={(dishName) => {
              const found = OFFICIAL_DISHES.find(
                (d) => d.name.toLowerCase() === dishName.toLowerCase()
              );
              if (found) onSelectDish(found);
            }}
          />
        </Suspense>
      ) : (
        <BookPlaceholder />
      )}
    </div>
  );
};
