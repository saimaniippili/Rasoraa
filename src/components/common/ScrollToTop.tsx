import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { trackPageView } from '../../lib/analytics';

export const ScrollToTop: React.FC = () => {
  const { pathname, hash, search } = useLocation();

  useEffect(() => {
    trackPageView(`${pathname}${search}${hash}`);
    if (hash) {
      requestAnimationFrame(() => {
        document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: 'smooth' });
      });
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash, search]);

  return null;
};
