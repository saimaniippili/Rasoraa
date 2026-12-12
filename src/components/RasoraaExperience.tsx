import React, { useState, useEffect, useRef } from 'react';
import { Navbar } from './common/Navbar';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Facebook,
  Instagram,
  MapPin,
  MessageCircle,
  Navigation,
  Minus,
  Phone,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { RasoraaBook } from './menu/RasoraaBook';
import { GlassCoverFlow, CoverFlowItem } from './gallery/GlassCoverFlow';
import { FloatingHeroShowcase } from './home/FloatingHeroShowcase';
import { CulinaryTimeCapsule } from './philosophy/CulinaryTimeCapsule';
import { MenuItem, OFFICIAL_DISHES } from '../data/menuData';
import { apiRequest } from '../lib/api';
import { OtpAuthModal, type AuthUser } from './auth/OtpAuthModal';

/* â”€â”€â”€ Visual Chronicles (Gallery) â”€â”€â”€ */
const GALLERY_ITEMS: CoverFlowItem[] = [
  {
    id: 'g1',
    title: 'The Sealed Awadhi Dum Handi',
    category: 'Awadhi Metallurgy',
    subtitle: '16-hour wood charcoal simmer in earthenware handi sealed with whole-wheat dough.',
    image: '/dish-awadhi.jpg',
    palette: ['#1c3826', '#06130b'],
    isJain: true,
    isSignature: true,
  },
  {
    id: 'g2',
    title: 'Angari Malai Paneer over Embers',
    category: 'Live Fire Hearth',
    subtitle: '400°C clay pit metallurgy with Kashmiri deggi mirch & Vedic A2 cow ghee.',
    image: '/dish-tandoor.jpg',
    palette: ['#3b220d', '#0c0703'],
    isJain: true,
    isSignature: true,
  },
  {
    id: 'g3',
    title: 'Pan-Asian Wok Hei & Black Truffle',
    category: 'High-Flame Wok',
    subtitle: 'Botanical high-heat searing with crystal wild mushroom & truffle oil drizzle.',
    image: '/dish-oriental.jpg',
    palette: ['#162a33', '#050c10'],
    isJain: false,
    isSignature: true,
  },
  {
    id: 'g4',
    title: 'Stone Hearth Sourdough & Morel',
    category: 'Artisanal Hearth',
    subtitle: 'Double zero flour hand-stretched crust with wild foraged Himalayan morels.',
    image: '/dish-continental.jpg',
    palette: ['#36281a', '#0d0905'],
    isJain: true,
    isSignature: false,
  },
  {
    id: 'g5',
    title: 'Royal Bilona Ghee Crisp Dosa',
    category: 'Vedic Heritage',
    subtitle: 'Golden roasted on heavy cast-iron hearths with Vedic churned butter & coconut chutney.',
    image: '/haven-clean-bg-2x.jpg',
    palette: ['#2e2a14', '#0a0904'],
    isJain: true,
    isSignature: true,
  },
  {
    id: 'g6',
    title: 'Kashmiri Deggi Mirch Dal Makhani',
    category: 'Charcoal Simmer',
    subtitle: 'Black urad lentils slow-simmered overnight over smoldering sal embers with white butter.',
    image: '/dish-awadhi.jpg',
    palette: ['#281814', '#0a0504'],
    isJain: true,
    isSignature: false,
  },
  {
    id: 'g7',
    title: 'Smoked Peshawari Mushroom Tikka',
    category: 'Tandoor Char',
    subtitle: 'Plump button mushrooms marinated in stone-ground ajwain & mustard oil smoke.',
    image: '/dish-tandoor.jpg',
    palette: ['#332415', '#0c0804'],
    isJain: false,
    isSignature: false,
  },
  {
    id: 'g8',
    title: 'Imperial Sizzling Rice Platter',
    category: 'Botanical Searing',
    subtitle: 'Smoked jasmine rice with baby corn, water chestnuts, and imperial five-spice gravy.',
    image: '/dish-oriental.jpg',
    palette: ['#142a20', '#040b08'],
    isJain: true,
    isSignature: true,
  },
];

/* Active restaurant location shown beside the reservation form */
const SANCTUARIES = [
  {
    id: 'heritage',
    name: 'The Heritage Town Flagship',
    location: '39, Ambalathadayar Madam St, opposite YES BANK, Heritage Town, Puducherry, 605001',
    mapEmbedUrl: 'https://www.google.com/maps?q=39%2C%20Ambalathadayar%20Madam%20St%2C%20opposite%20YES%20BANK%2C%20Heritage%20Town%2C%20Puducherry%2C%20605001&output=embed',
    phone: '+91 94845 94845',
  },
] as const;

const BOOKING_FEES_PER_GUEST = { heritage: 100 };
/* â”€â”€â”€ Subtle Floating Embers Canvas â”€â”€â”€ */
const EmberCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let width = (canvas.width = canvas.offsetWidth);
    let height = (canvas.height = canvas.offsetHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth;
      height = canvas.height = canvas.offsetHeight;
    };
    window.addEventListener('resize', handleResize);

    const particles = Array.from({ length: 28 }, () => ({
      x: Math.random() * width,
      y: height + Math.random() * 50,
      size: Math.random() * 1.8 + 0.6,
      speedY: Math.random() * 0.5 + 0.2,
      speedX: (Math.random() - 0.5) * 0.3,
      opacity: Math.random() * 0.4 + 0.15,
      fadeSpeed: Math.random() * 0.003 + 0.001,
      isGold: Math.random() > 0.35,
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        p.y -= p.speedY;
        p.x += p.speedX;
        p.opacity -= p.fadeSpeed;

        if (p.y < -10 || p.opacity <= 0) {
          p.y = height + 10;
          p.x = Math.random() * width;
          p.opacity = Math.random() * 0.5 + 0.2;
          p.speedY = Math.random() * 0.5 + 0.2;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.isGold
          ? `rgba(200, 169, 98, ${p.opacity})`
          : `rgba(27, 81, 45, ${p.opacity * 0.85})`;
        ctx.fill();
      });

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-0 opacity-40"
    />
  );
};

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   RASORAA — 5-STAR HAUTE GASTRONOMY EDITORIAL EXPERIENCE
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
export const RasoraaExperience: React.FC = () => {

  // Reservation Form State
  const today = new Date();
  const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const activeSanctuary = SANCTUARIES[0];
  const [guestCount, setGuestCount] = useState(2);
  const [guestCountInput, setGuestCountInput] = useState('2');
  const bookingFeePerGuest = BOOKING_FEES_PER_GUEST.heritage;
  const totalBookingFee = bookingFeePerGuest * guestCount;
  const updateGuestCount = (count: number) => {
    setGuestCount(count);
    setGuestCountInput(String(count));
  };
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const [calendarViewDate, setCalendarViewDate] = useState<Date>(() => new Date());
  const [selectedTime, setSelectedTime] = useState('8:00 PM');
  const [isJainDiet, setIsJainDiet] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [isBookingSuccess, setIsBookingSuccess] = useState(false);

  // Calendar Calculation Helpers
  const calendarYear = calendarViewDate.getFullYear();
  const calendarMonthIndex = calendarViewDate.getMonth();
  const monthName = calendarViewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDayOfWeek = new Date(calendarYear, calendarMonthIndex, 1).getDay();
  const totalDaysInMonth = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
  const isCurrentMonth = calendarYear === today.getFullYear() && calendarMonthIndex === today.getMonth();

  const handlePrevMonth = () => {
    setCalendarViewDate(new Date(calendarYear, calendarMonthIndex - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarViewDate(new Date(calendarYear, calendarMonthIndex + 1, 1));
  };

  const isDayDisabled = (day: number) => {
    const candidate = new Date(calendarYear, calendarMonthIndex, day, 23, 59, 59);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return candidate < now;
  };

  const isDaySelected = (day: number) => {
    const formattedCandidate = `${calendarYear}-${String(calendarMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return selectedDate === formattedCandidate;
  };

  const handleSelectDay = (day: number) => {
    if (isDayDisabled(day)) return;
    const formatted = `${calendarYear}-${String(calendarMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setSelectedDate(formatted);
  };

  const formatSelectedDateHuman = (isoStr: string) => {
    if (!isoStr) return '';
    try {
      const [y, m, d] = isoStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoStr;
    }
  };

  // Dish Detail Lightbox Preview
  const [previewDish, setPreviewDish] = useState<MenuItem | null>(null);
  const [galleryItems, setGalleryItems] = useState<CoverFlowItem[]>(GALLERY_ITEMS);

  useEffect(() => {
    apiRequest<
      {
        id: string;
        title: string;
        category: string;
        subtitle: string;
        priceRupees?: number | null;
        imageUrl: string;
        isJain: boolean;
        isSignature: boolean;
      }[]
    >('/showcase?placement=GALLERY')
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setGalleryItems(
            rows.map((r) => ({
              id: r.id,
              title: r.title,
              category: r.category,
              subtitle: r.subtitle,
              image: r.imageUrl,
              priceRupees: r.priceRupees ?? undefined,
              isJain: r.isJain,
              isSignature: r.isSignature,
            }))
          );
        }
      })
      .catch(() => undefined);
  }, []);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    const syncUser = () => {
      apiRequest<AuthUser>('/auth/me')
        .then((user) => {
          setAuthUser(user);
          if (user.name) setGuestName((prev) => prev || user.name || '');
          if (user.phone) setGuestPhone((prev) => prev || user.phone || '');
        })
        .catch(() => setAuthUser(null));
    };
    syncUser();
    window.addEventListener('rasoraa-auth-changed', syncUser);
    return () => window.removeEventListener('rasoraa-auth-changed', syncUser);
  }, []);

  const submitReservation = async () => {
    setBookingBusy(true);
    setBookingError('');
    try {
      await apiRequest<{ status: string; table?: { code: string } }>('/reservations', {
        method: 'POST',
        body: JSON.stringify({
          customerName: guestName.trim(),
          customerPhone: guestPhone.trim(),
          date: selectedDate,
          timeSlot: selectedTime,
          guests: guestCount,
          specialRequests: isJainDiet ? 'Strict Jain preparation (root-free)' : undefined,
        }),
      });
      setIsBookingSuccess(true);
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : 'Could not complete table booking.');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guestCount > 10) { updateGuestCount(10); return; }
    if (!guestName.trim() || !guestPhone.trim() || bookingBusy) return;
    if (authUser) {
      await submitReservation();
      return;
    }
    try {
      const user = await apiRequest<AuthUser>('/auth/me');
      setAuthUser(user);
      await submitReservation();
    } catch {
      setAuthModalOpen(true);
    }
  };

  return (
    <div className="rasoraa-experience min-h-screen bg-[#e4d9bc] text-[#26352B] font-sans selection:bg-[#1B512D] selection:text-white overflow-x-hidden relative">
      {/* â”€â”€â”€ Ambient Heritage Crest Watermark (Whole-Page Fixed Background Layer) â”€â”€â”€ */}
      <div
        className="fixed inset-0 pointer-events-none z-[1] flex items-center justify-center overflow-hidden"
        aria-hidden="true"
      >
        <div className="w-[500px] sm:w-[700px] lg:w-[920px] max-w-[85vw] aspect-[4/3] opacity-[0.035] filter blur-[0.2px] select-none mix-blend-multiply transform-gpu">
          <picture>
            <source srcSet="/rr-watermark-2x.webp" type="image/webp" />
            <img
              src="/rr-watermark-2x.png"
              alt=""
              className="w-full h-full object-contain pointer-events-none"
            />
          </picture>
        </div>
      </div>
      <Navbar />



      {/* â”€â”€â”€ 2. ACT I: CINEMATIC EDITORIAL HERO â”€â”€â”€ */}
      <section
        id="hero"
        className="relative isolate z-0 min-h-[92vh] flex items-center justify-center pt-24 pb-20 overflow-hidden"
      >
        <EmberCanvas />

        {/* Soft Warm Candlelight & Forest Vignette */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[600px] rounded-full blur-[200px] bg-gradient-to-tr from-[#1B3B24]/20 via-[#C5A880]/10 to-transparent pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full relative z-10">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Column: Breathtaking Editorial Typography */}
            <div className="lg:col-span-6 space-y-8 text-center lg:text-left">
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-[#C5A880]/30 bg-[#C5A880]/5 text-[#C5A880] text-[11px] font-sans tracking-[0.26em] uppercase">
                <Sparkles size={11} className="text-[#C5A880]" />
                <span>The Imperial Court · Est. 2012</span>
              </div>

              <div className="space-y-4">
                <p className="font-serif italic text-2xl sm:text-3xl text-[#4B5145] font-light tracking-wide">
                  RASORAA — A World of Taste
                </p>
                <h1 className="font-serif text-3.5xl sm:text-6xl xl:text-7xl font-light tracking-tight text-[#26352B] leading-[1.08] break-words">
                  Every Bite.{' '}
                  <br className="hidden sm:block" />
                  <span className="italic font-serif font-light text-transparent bg-clip-text bg-gradient-to-r from-[#26352B] via-[#425245] to-[#8E6C3C]">
                    A Beautiful Experience.
                  </span>
                </h1>
              </div>

              <p className="text-[#50554A] text-sm sm:text-base lg:text-lg max-w-xl font-light leading-relaxed mx-auto lg:mx-0">
                Welcome to Rasoraa, your destination for delicious vegetarian dining in the heart of White Town, Puducherry. Discover Indian favourites and multi-cuisine choices, served with care and warm hospitality.
              </p>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-3 sm:gap-4">
                <a
                  href="#reserve"
                  className="px-6 sm:px-8 py-3.5 sm:py-4 rounded-full border border-[#EDE8D4]/80 bg-gradient-to-r from-[#444738] via-[#36392C] to-[#444738] hover:border-white text-[#FAF8F5] font-medium text-xs tracking-[0.16em] uppercase transition-all duration-500 shadow-[0_8px_30px_rgba(0,0,0,0.35)] hover:shadow-[0_0_30px_rgba(237,232,212,0.28)] hover:-translate-y-0.5 inline-flex items-center gap-2"
                >
                  <Calendar size={14} className="text-[#EDE8D4]" />
                  <span>Reserve Table</span>
                </a>

                <a
                  href="#menu"
                  className="px-6 sm:px-8 py-3.5 sm:py-4 rounded-full border border-black/20 hover:border-[#8E6C3C] text-[#41483D] hover:text-[#26352B] font-light text-xs tracking-[0.16em] uppercase transition-all duration-300 hover:bg-black/[0.04] inline-flex items-center gap-2"
                >
                  <span>Explore the Menu</span>
                  <ArrowUpRight size={14} className="text-[#41483D]" />
                </a>
              </div>

              {/* Quiet Architectural Trust Metrics */}
              <div className="pt-6 sm:pt-8 border-t border-black/[0.12] grid grid-cols-3 gap-2 sm:gap-6 text-center sm:text-left">
                <div>
                  <span className="block font-serif text-xl sm:text-2xl text-[#26352B] font-light">Veg</span>
                  <span className="text-[9.5px] sm:text-[11px] font-sans uppercase tracking-[0.12em] sm:tracking-[0.2em] text-[#2E8B4E] block font-medium">
                    Vegetarian Dining
                  </span>
                </div>
                <div>
                  <span className="block font-serif text-xl sm:text-2xl text-[#26352B] font-light">Ask</span>
                  <span className="text-[9.5px] sm:text-[11px] font-sans uppercase tracking-[0.12em] sm:tracking-[0.2em] text-[#72592F] block">
                    Jain Options
                  </span>
                </div>
                <div>
                  <span className="block font-serif text-xl sm:text-2xl text-[#26352B] font-light truncate">White Town</span>
                  <span className="text-[9.5px] sm:text-[11px] font-sans uppercase tracking-[0.12em] sm:tracking-[0.2em] text-[#596052] block truncate">
                    Puducherry
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Floating Culinary Showcase with Pure Transparent Imagery */}
            <div className="lg:col-span-6 flex flex-col items-center justify-center relative">
              <FloatingHeroShowcase />
            </div>
          </div>
        </div>
      </section>

      {/* â”€â”€â”€ 3. CONTINUOUS WHISPERING GOLD MARQUEE â”€â”€â”€ */}
      <div className="border-y border-[#C5A880]/20 bg-[#050906] py-3.5 overflow-hidden text-[#E8E4DA] select-none relative">
        <div className="animate-marquee-infinite">
          <div className="flex items-center space-x-12 shrink-0 pr-12 text-xs sm:text-[13px] tracking-[0.28em] uppercase font-sans">
            <span className="text-white font-light">AWADHI DUM HANDIS</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-[#EDE8D4] font-medium">100% SHUDDH SHAKAHARI</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-white font-light">400°C CLAY TANDOORS</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-[#E3D2AC] font-light">STRICT JAIN HEARTH</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-white font-light">PAN-ASIAN WOK HEI</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-[#EDE8D4] font-light">HERITAGE TOWN PONDICHERRY</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-white font-light">CHEF RAJAN R SIGNATURES</span>
            <span className="text-[#E3D2AC]">✦</span>
          </div>

          <div className="flex items-center space-x-12 shrink-0 pr-12 text-xs sm:text-[13px] tracking-[0.28em] uppercase font-sans" aria-hidden="true">
            <span className="text-white font-light">AWADHI DUM HANDIS</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-[#EDE8D4] font-medium">100% SHUDDH SHAKAHARI</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-white font-light">400°C CLAY TANDOORS</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-[#E3D2AC] font-light">STRICT JAIN HEARTH</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-white font-light">PAN-ASIAN WOK HEI</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-[#EDE8D4] font-light">HERITAGE TOWN PONDICHERRY</span>
            <span className="text-[#E3D2AC]">✦</span>
            <span className="text-white font-light">CHEF RAJAN R SIGNATURES</span>
            <span className="text-[#E3D2AC]">✦</span>
          </div>
        </div>
      </div>

      {/* â”€â”€â”€ 4. ACT II: THE PHILOSOPHY & HERITAGE (#about) â”€â”€â”€ */}
      <section id="about" className="scroll-mt-20 py-28 relative bg-[#070C09] border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-16 items-center">
            {/* Story & Manifesto */}
            <div className="lg:col-span-6 space-y-6 sm:space-y-7">
              <span className="text-[#75572B] text-[10.5px] sm:text-[11px] font-mono tracking-[0.28em] uppercase">
                01 / Our Philosophy
              </span>

              <h2 className="font-serif text-2xl sm:text-3.5xl lg:text-[38px] font-light text-[#26352B] leading-[1.18] tracking-tight">
                More Than Food.{' '}
                <br />
                <span className="italic text-[#1B512D]">It’s an Experience.</span>
              </h2>

              <p className="font-serif italic text-[14.5px] sm:text-base text-[#C5A880] font-light border-l border-[#C5A880]/40 pl-4 sm:pl-5 leading-relaxed">
                “Good food brings people together.”
              </p>

              <div className="space-y-3 text-[#FAF8F5] font-light leading-relaxed text-[13px] sm:text-sm">
                <p>
                  At Rasoraa, we believe good food brings people together. Our idea is simple: create a welcoming place where guests can enjoy a wide choice of vegetarian food, discover different flavours and make everyday dining feel special.
                </p>
                <p className="text-[#E3DECA]">
                  Our menu brings together the comfort of Indian cuisine and the excitement of multi-cuisine dining. We aim to serve every guest with care, whether they visit for a meal, a casual catch-up or a celebration with loved ones.
                </p>
              </div>

              {/* 4 Quiet Pillars */}
              <div className="grid grid-cols-2 gap-4 sm:gap-5 pt-3 border-t border-[#26352B]/15">
                <div>
                  <span className="text-[#26352B] block font-serif text-[15px] sm:text-base font-medium">100% Shuddh</span>
                  <span className="text-[11px] sm:text-xs text-[#465347] font-light leading-snug block mt-0.5">A varied vegetarian dining experience</span>
                </div>
                <div>
                  <span className="text-[#26352B] block font-serif text-[15px] sm:text-base font-medium">Jain Selections</span>
                  <span className="text-[11px] sm:text-xs text-[#465347] font-light leading-snug block mt-0.5">Ask about Jain options; confirm ingredients and preparation with our team</span>
                </div>
                <div>
                  <span className="text-[#26352B] block font-serif text-[15px] sm:text-base font-medium">Careful Preparation</span>
                  <span className="text-[11px] sm:text-xs text-[#465347] font-light leading-snug block mt-0.5">Prepared with attention to taste, freshness and presentation</span>
                </div>
                <div>
                  <span className="text-[#26352B] block font-serif text-[15px] sm:text-base font-medium">Friendly Hospitality</span>
                  <span className="text-[11px] sm:text-xs text-[#465347] font-light leading-snug block mt-0.5">A comfortable place for family and friends</span>
                </div>
              </div>
            </div>

            {/* Right Column: Culinary Time Capsule Four-Layer Glass Panel Installation */}
            <div className="lg:col-span-6 flex items-center justify-center relative">
              <CulinaryTimeCapsule />
            </div>
          </div>
        </div>
      </section>

      {/* â”€â”€â”€ 5. ACT III: THE IMPERIAL CARTE & INTERACTIVE MENU BOOK (#menu) â”€â”€â”€ */}
      <section id="menu" className="scroll-mt-20 py-24 sm:py-32 relative bg-[#070B08] overflow-hidden">
        {/* Subtle Ambient Glow */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-[#444738]/40 blur-[150px] pointer-events-none rounded-full" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
            <span className="text-[#75572B] text-xs font-sans tracking-[0.28em] uppercase inline-flex items-center gap-2 font-medium">
              <BookOpen size={14} className="text-[#75572B]" />
              <span>02 / Explore the Menu</span>
            </span>
            <h2 className="font-serif text-4xl sm:text-6xl font-light text-white tracking-tight">
              Interactive Restaurant Book
            </h2>
            <p className="text-[#E3DECA] text-sm sm:text-base font-light leading-relaxed">
              Browse Rasoraa’s multi-cuisine vegetarian menu. Confirm current item details, prices, Jain suitability and availability with the restaurant.
            </p>

            {/* Chef's Fresh Preparation Pledge from Official Menu */}
            <div className="pledge-card max-w-2xl mx-auto p-4 sm:p-5 rounded-2xl bg-[#4A4D3D] border border-[#EDE8D4]/30 text-xs text-[#FAF8F5] font-light leading-relaxed text-center shadow-xl">
              <span className="font-serif italic text-base text-[#EDE8D4] block pb-1">
                “Authentic flavours. Freshly prepared. Made for sharing.”
              </span>
              <p className="text-[#E3DECA]">
                Final dish names, descriptions, prices, Jain suitability and availability are subject to confirmation by Rasoraa.
              </p>
            </div>
          </div>

          {/* 3D Physical Realistic Restaurant Book Folio */}
          <RasoraaBook onSelectDish={(dish) => setPreviewDish(dish)} />

          {/* Reserve CTA Footer */}
          <div className="mt-16 text-center">
            <a
              href="#reserve"
              className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full border border-[#EDE8D4]/55 hover:border-[#EDE8D4] bg-[#444738] hover:bg-[#3A3D30] text-[#FAF8F5] text-xs font-sans tracking-[0.2em] uppercase transition-all shadow-xl"
            >
              <Calendar size={13} className="text-[#EDE8D4]" />
              <span>Reserve Table For Degustation</span>
            </a>
          </div>
        </div>
      </section>

      {/* â”€â”€â”€ 6. ACT IV: VISUAL CHRONICLES (#gallery) â”€â”€â”€ */}
      <section id="gallery" className="scroll-mt-20 py-24 sm:py-28 relative bg-[#070B08] overflow-hidden">
        {/* Soft atmospheric radial vignette matching the page */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] h-[550px] bg-[#444738]/40 blur-[160px] pointer-events-none rounded-full" />

        <div className="relative z-10">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center mb-10 sm:mb-14 space-y-4">
            <span className="text-[#75572B] text-xs font-sans tracking-[0.28em] uppercase font-medium">
              03 / Visual Chronicles
            </span>
            <h2 className="font-serif text-4xl sm:text-6xl font-light text-[#26352B]">
              The Alchemy of Living Fire
            </h2>
            <p className="text-[#465347] text-sm sm:text-base font-light leading-relaxed">
              Take a closer look at Rasoraa’s dishes and welcoming atmosphere. Real restaurant photographs are being gathered.
            </p>
          </div>

          {/* Liquid Glass 3D Cover Flow Showcase - Naturally floating directly on the page */}
          <div className="w-full">
            <GlassCoverFlow
              items={galleryItems}
              initialIndex={1}
              onSelect={(item) => {
                const found = OFFICIAL_DISHES.find(
                  (d) =>
                    d.name.toLowerCase().includes(item.title.toLowerCase()) ||
                    item.title.toLowerCase().includes(d.name.toLowerCase())
                );
                if (found && !item.priceRupees) {
                  setPreviewDish(found);
                } else {
                  setPreviewDish({
                    id: item.id,
                    name: item.title,
                    category: item.category as any,
                    price: item.priceRupees ?? found?.price ?? 495,
                    description: item.subtitle,
                    origin: 'Heritage Town, Puducherry',
                    isJain: Boolean(item.isJain),
                    isSignature: Boolean(item.isSignature),
                    image: item.image,
                  });
                }
              }}
            />
          </div>
        </div>
      </section>
      {/* ─── 8. ACT VI: SANCTUARIES & RESERVATION SUITE (#reserve) ─── */}
      <section id="reserve" className="scroll-mt-24 py-20 sm:py-24 relative bg-[#070B08] border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-3">
            <span className="text-[#C5A880] text-xs font-sans tracking-[0.28em] uppercase">
              04 / Sanctuaries &amp; Concierge
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl font-light text-white">
              Reserve Your Table
            </h2>
            <p className="text-[#E3DECA] text-xs sm:text-sm font-light leading-relaxed">
              Planning a visit? We’d love to welcome you. Share your preferred date, time and number of guests so our team can assist.
            </p>
          </div>

          <div className="mx-auto max-w-4xl space-y-8">
            {/* Card 1: Active Location */}
            <div className="space-y-4">
              <div className="rounded-3xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 shadow-lg sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#087c5b]">Active Location</span>
                    <h3 className="mt-1 font-serif text-2xl font-medium leading-tight text-[#26352b]">{activeSanctuary.name}</h3>
                  </div>
                  <a
                    href={activeSanctuary.mapEmbedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-[#087c5b] hover:text-[#1B512D]"
                  >
                    Google Maps <Navigation size={14} />
                  </a>
                </div>

                <div className="h-64 overflow-hidden rounded-2xl border border-[#d5c7a6] bg-[#e9dfc7] sm:h-72">
                  <iframe
                    src={activeSanctuary.mapEmbedUrl}
                    title={`${activeSanctuary.name} map`}
                    className="h-full w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>

                <div className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-[#465347]">
                  <MapPin size={15} className="mt-0.5 shrink-0 text-[#087c5b]" />
                  <span>{activeSanctuary.location}</span>
                </div>
                <a href={`tel:${activeSanctuary.phone.replace(/\s/g, '')}`} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-[#087c5b] hover:underline">
                  <Phone size={14} /> {activeSanctuary.phone}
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
                  <span className="block text-xs font-medium uppercase tracking-wider text-[#087c5b]">Reservations & Enquiries</span>
                  <span className="text-[11px] text-[#465347]">Table reservations and menu enquiries</span>
                </div>
                <a href="https://wa.me/919484594845" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#25D366] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-black transition-colors hover:bg-[#1EBE5D]">
                  <MessageCircle size={13} /> Chat
                </a>
              </div>
            </div>
            {/* Card 2: Bespoke Reservation Form */}
            <div>
              <div className="sanctuary-suite-card p-5 sm:p-7 rounded-2xl bg-gradient-to-b from-[#4B4E3E] to-[#3E4133] border border-[#EDE8D4]/30 shadow-2xl text-left">
                {isBookingSuccess ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="py-10 text-center space-y-4"
                  >
                    <div className="w-14 h-14 rounded-full bg-[#36392C] border border-[#EDE8D4] mx-auto flex items-center justify-center text-[#EDE8D4]">
                      <Sparkles size={24} />
                    </div>
                    <h3 className="font-serif text-2xl text-white font-light">
                      Reservation Enquiry Received
                    </h3>
                    <p className="text-[#E3DECA] text-xs sm:text-sm max-w-md mx-auto font-light leading-relaxed">
                      Thank you, <strong className="text-white">{guestName}</strong>. We received your reservation enquiry for <strong className="text-white">{guestCount} guests</strong> on <strong className="text-white">{formatSelectedDateHuman(selectedDate)} ({selectedTime})</strong>. The Rasoraa team will confirm your reservation.
                    </p>
                    <div className="text-xs font-mono text-[#C5A880]">
                      Enquiry contact: {guestPhone}. Your reservation is confirmed only after the Rasoraa team confirms availability.
                    </div>
                    <button
                      onClick={() => {
                        setIsBookingSuccess(false);
                        setGuestName('');
                        setGuestPhone('');
                      }}
                      className="px-5 py-2 rounded-full border border-[#EDE8D4]/30 text-xs font-sans tracking-widest uppercase hover:bg-white/10"
                    >
                      Book Another Table
                    </button>
                  </motion.div>
                ) : (
                  <form onSubmit={handleBookingSubmit} className="space-y-4 sm:space-y-4.5">
                    {bookingError && (
                      <p role="alert" className="rounded-xl bg-red-950/70 border border-red-400/40 px-3.5 py-2.5 text-xs text-red-200">
                        {bookingError}
                      </p>
                    )}
                    <h3 className="font-serif text-xl sm:text-2xl text-[#FAF8F5] font-light pb-2 border-b border-[#EDE8D4]/25">
                      Sanctuary Table Suite
                    </h3>

                    {/* Guest Count Selector */}
                    <div>
                      <label className="block text-[10.5px] font-sans text-[#E3DECA] uppercase tracking-widest mb-1.5">
                        Party Size
                      </label>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => updateGuestCount(Math.max(1, guestCount - 1))}
                          className="w-8 h-8 rounded-full border border-[#EDE8D4]/40 flex items-center justify-center text-[#FAF8F5] hover:border-[#EDE8D4] hover:bg-white/10 transition-colors"
                        >
                          <Minus size={13} />
                        </button>
                        <div className="font-serif text-xl text-[#FAF8F5] font-light w-16 text-center">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={2}
                            value={guestCountInput}
                            aria-label="Number of guests"
                            onChange={(e) => {
                              const value = e.currentTarget.value;
                              if (/^\d{0,2}$/.test(value)) {
                                const count = Number(value);
                                if (count > 10) {
                                  updateGuestCount(10);
                                  return;
                                }
                                setGuestCountInput(value);
                                if (count >= 1) {
                                  setGuestCount(count);
                                }
                              }
                            }}
                            onBlur={() => setGuestCountInput(String(guestCount))}
                            className="w-full appearance-none border-0 bg-transparent p-0 text-center text-[#FAF8F5] outline-none ring-0"
                          />
                          <span className="suite-muted-text block text-sm text-[#E3DECA]">{guestCount === 1 ? 'Guest' : 'Guests'}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateGuestCount(Math.min(10, guestCount + 1))}
                          className="w-8 h-8 rounded-full border border-[#EDE8D4]/40 flex items-center justify-center text-[#FAF8F5] hover:border-[#EDE8D4] hover:bg-white/10 transition-colors"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-[#EDE8D4]/20 pt-3">
                        <span className="suite-muted-text text-xs text-[#E3DECA]">
                          Booking Amount ({guestCount} × ₹{bookingFeePerGuest})
                        </span>
                        <span className="suite-light-text font-mono text-sm font-semibold text-[#EDE8D4]" aria-live="polite">
                          ₹{totalBookingFee}
                        </span>
                      </div>
                    </div>

                    {/* Interactive Bespoke Luxury Calendar Picker */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-[10.5px] font-sans text-[#E3DECA] uppercase tracking-widest">
                          Dining Calendar Date
                        </label>
                        <span className="suite-light-text text-xs font-serif text-[#EDE8D4] italic">
                          {formatSelectedDateHuman(selectedDate)}
                        </span>
                      </div>

                      <div className="p-3 sm:p-3.5 rounded-xl bg-[#f3ecd9] border border-[#d5c7a6] space-y-2">
                        {/* Month & Year Navigator */}
                        <div className="flex items-center justify-between pb-1.5 border-b border-[#d5c7a6]">
                          <span className="font-serif text-base text-[#26352B] font-light tracking-wide">
                            {monthName}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={handlePrevMonth}
                              disabled={isCurrentMonth}
                              className="w-7 h-7 rounded-full border border-[#d5c7a6] flex items-center justify-center text-[#465347] hover:text-[#26352B] hover:border-[#C5A880] disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                              aria-label="Previous Month"
                            >
                              <ChevronLeft size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={handleNextMonth}
                              className="w-7 h-7 rounded-full border border-[#d5c7a6] flex items-center justify-center text-[#465347] hover:text-[#26352B] hover:border-[#C5A880] transition-colors"
                              aria-label="Next Month"
                            >
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Weekday Labels */}
                        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-sans text-[#6b7064] uppercase tracking-wider py-0.5">
                          <span>Su</span>
                          <span>Mo</span>
                          <span>Tu</span>
                          <span>We</span>
                          <span>Th</span>
                          <span>Fr</span>
                          <span>Sa</span>
                        </div>

                        {/* Calendar Day Grid */}
                        <div className="grid grid-cols-7 gap-1 text-center">
                          {/* Empty offset days before 1st of month */}
                          {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                            <div key={`offset-${i}`} className="h-7 sm:h-7.5" />
                          ))}

                          {/* Days of current month */}
                          {Array.from({ length: totalDaysInMonth }).map((_, i) => {
                            const day = i + 1;
                            const disabled = isDayDisabled(day);
                            const selected = isDaySelected(day);
                            const isToday =
                              today.getDate() === day &&
                              today.getMonth() === calendarMonthIndex &&
                              today.getFullYear() === calendarYear;

                            return (
                              <button
                                key={`day-${day}`}
                                type="button"
                                disabled={disabled}
                                onClick={() => handleSelectDay(day)}
                                className={`h-7 sm:h-7.5 rounded-lg text-xs font-mono transition-all duration-200 flex items-center justify-center ${
                                  selected
                                    ? 'bg-[#36392C] text-white font-bold border border-[#EDE8D4] shadow-[0_0_12px_rgba(40,43,32,0.5)] scale-[1.05]'
                                    : disabled
                                    ? 'text-neutral-600 opacity-25 cursor-not-allowed'
                                    : isToday
                                    ? 'text-[#C5A880] border border-[#C5A880]/40 hover:bg-white/10'
                                    : 'text-[#465347] hover:text-[#26352B] hover:bg-white/[0.08]'
                                }`}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>

                        {/* Quick Selection Footer */}
                        <div className="pt-1.5 border-t border-[#d5c7a6] flex items-center justify-between text-[10.5px] text-[#465347]">
                          <span className="flex items-center gap-1.5 text-[#465347]">
                            <Calendar size={11} className="text-[#C5A880]" />
                            <span>Reserved For: <strong className="text-[#26352B]">{formatSelectedDateHuman(selectedDate)}</strong></span>
                          </span>
                          <label className="cursor-pointer text-[#C5A880] hover:underline flex items-center gap-1">
                            <span>Pick from OS Datepicker</span>
                            <input
                              type="date"
                              min={todayISO}
                              value={selectedDate}
                              onChange={(e) => {
                                if (e.target.value) {
                                  setSelectedDate(e.target.value);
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
                      <label className="block text-[10.5px] font-sans text-[#E3DECA] uppercase tracking-widest mb-1.5">
                        Twilight Session
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {['12:30 PM', '4:00 PM', '8:00 PM', '10:00 PM'].map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setSelectedTime(t)}
                            className={`py-1.5 px-2 rounded-lg text-xs font-mono border transition-colors ${
                              selectedTime === t
                                ? 'bg-[#1B512D] text-[#E2CCA6] border-[#C5A880]'
                                : 'bg-[#f3ecd9] text-[#465347] border-[#d5c7a6] hover:border-[#cabb98]'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Strict Jain Dietary Toggle */}
                    <div className="pt-0.5">
                      <label
                        onClick={() => setIsJainDiet(!isJainDiet)}
                        className="flex items-center gap-2.5 p-2.5 sm:p-3 rounded-xl bg-[#f3ecd9] border border-[#d5c7a6] cursor-pointer hover:border-[#C5A880]/50 transition-colors"
                      >
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                            isJainDiet
                              ? 'bg-[#1B512D] border-[#2E8B4E] text-[#E2CCA6]'
                              : 'border-[#cabb98]'
                          }`}
                        >
                          {isJainDiet && <Check size={11} strokeWidth={3} />}
                        </div>
                        <div className="text-left">
                          <span className="block text-[11px] font-sans font-medium text-[#26352B] tracking-wider uppercase">
                            Ask About Jain Options
                          </span>
                          <span className="text-[10px] text-[#465347] font-light">
                            Please confirm ingredients and preparation requirements with our team.
                          </span>
                        </div>
                      </label>
                    </div>

                    {/* Name & Phone Inputs */}
                    <div className="grid sm:grid-cols-2 gap-3 pt-0.5">
                      <div>
                        <label className="block text-[10.5px] font-sans text-[#E3DECA] uppercase tracking-widest mb-1">
                          Patron Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          placeholder="Lord / Lady Sharma"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-[#fffaf0] border border-[#d5c7a6] text-[#26352B] placeholder-[#858779] text-xs sm:text-sm focus:outline-none focus:border-[#C5A880]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10.5px] font-sans text-[#E3DECA] uppercase tracking-widest mb-1">
                          Mobile Telephone *
                        </label>
                        <input
                          type="tel"
                          required
                          value={guestPhone}
                          onChange={(e) => setGuestPhone(e.target.value)}
                          placeholder="+91 98100 XXXXX"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-[#fffaf0] border border-[#d5c7a6] text-[#26352B] placeholder-[#858779] text-xs sm:text-sm focus:outline-none focus:border-[#C5A880]"
                        />
                      </div>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      className="w-full py-3 sm:py-3.5 rounded-full border border-[#EDE8D4] bg-gradient-to-r from-[#3E4132] via-[#313428] to-[#3E4132] hover:from-[#4A4D3D] hover:to-[#3E4132] text-[#FAF8F5] font-medium text-xs tracking-[0.2em] uppercase transition-all duration-500 shadow-2xl hover:shadow-[0_0_30px_rgba(237,232,212,0.25)]"
                    >
                      Send Reservation Enquiry
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 8B. CONTACT US (#contact) ─── */}
      <section id="contact" className="scroll-mt-24 py-16 sm:py-20 bg-[#f3ecd9] text-[#26352b] border-b border-[#d5c7a6]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-2.5">
            <span className="text-[#087c5b] text-xs font-sans font-bold tracking-[0.24em] uppercase">
              05 / Get In Touch
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#26352b]">
              Contact RASORAA
            </h2>
            <p className="text-[#596258] text-xs sm:text-sm leading-relaxed">
              Questions about private dining, Jain/Satvik catering, or your table reservation? Reach our Heritage Town team directly.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 shadow-sm space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#087c5b]">Visit &amp; Call</p>
              <p className="flex items-start gap-2.5 text-sm text-[#26352b]">
                <MapPin size={16} className="mt-0.5 shrink-0 text-[#087c5b]" />
                <span>39, Ambalathadayar Madam St, opposite YES BANK, Heritage Town, Puducherry, 605001</span>
              </p>
              <a
                href="tel:+919484594845"
                className="flex items-center gap-2.5 text-sm font-semibold text-[#174f31] hover:underline"
              >
                <Phone size={16} className="shrink-0 text-[#087c5b]" />
                <span>+91 94845 94845</span>
              </a>
            </div>

            <div className="rounded-2xl border border-[#d5c7a6] bg-[#f8f3e5] p-5 shadow-sm space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#087c5b]">Email &amp; Concierge</p>
              <div className="space-y-2 text-sm">
                <a href="mailto:rajan@rasoraa.com" className="block font-semibold text-[#174f31] hover:underline">
                  rajan@rasoraa.com <span className="font-normal text-xs text-[#596258]">· General &amp; Guest Queries</span>
                </a>
                <a href="mailto:reservations@rasoraa.com" className="block font-semibold text-[#174f31] hover:underline">
                  reservations@rasoraa.com <span className="font-normal text-xs text-[#596258]">· Table &amp; Group Bookings</span>
                </a>
              </div>
              <a
                href="https://wa.me/919484594845"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-black transition-colors hover:bg-[#1EBE5D]"
              >
                <MessageCircle size={14} /> Message on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 9. LUXURY EDITORIAL FOOTER ─── */}
      <footer className="border-t border-white/[0.08] bg-[#040705] pt-20 pb-14 text-neutral-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 pb-14 border-b border-[#EDE8D4]/15">
            {/* Brand Manifesto */}
            <div className="lg:col-span-5 space-y-5 text-left">
              <div className="flex items-center gap-3.5">
                <img
                  src="/logo.png"
                  alt="RASORAA"
                  className="h-10 w-auto object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.4)]"
                />
                <span className="font-serif text-2xl font-light tracking-[0.26em] text-white">
                  RASORAA
                </span>
              </div>
              <p className="font-serif italic text-base text-[#C5A880] font-light">
                “Good food brings people together.”
              </p>
              <p className="text-xs font-light leading-relaxed max-w-sm text-[#E3DECA]">
                A welcoming destination for vegetarian dining in White Town, Puducherry. A varied menu, freshly prepared food and warm hospitality.
              </p>
              <div className="flex items-center gap-2 text-xs font-sans text-[#EDE8D4]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EDE8D4]" />
                <span>Authentic Multi Cuisine Veg Restaurant</span>
              </div>

              {/* Verified Social Channels */}
              <div className="pt-2 flex items-center gap-3">
                <a
                  href="https://facebook.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-full border border-white/10 bg-white/[0.03] flex items-center justify-center text-neutral-300 hover:text-white hover:bg-[#1877F2] hover:border-[#1877F2] transition-all"
                  aria-label="Facebook"
                >
                  <Facebook size={15} />
                </a>
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-full border border-white/10 bg-white/[0.03] flex items-center justify-center text-neutral-300 hover:text-white hover:bg-gradient-to-tr hover:from-[#F58529] hover:via-[#DD2A7B] hover:to-[#8134AF] hover:border-transparent transition-all"
                  aria-label="Instagram"
                >
                  <Instagram size={15} />
                </a>
                <a
                  href="https://wa.me/919484594845"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-full border border-white/10 bg-white/[0.03] flex items-center justify-center text-neutral-300 hover:text-white hover:bg-[#25D366] hover:border-[#25D366] transition-all"
                  aria-label="WhatsApp Concierge"
                >
                  <MessageCircle size={15} />
                </a>
              </div>
            </div>

            {/* Sanctuaries & Address */}
            <div className="lg:col-span-4 space-y-3 text-left">
              <h4 className="font-sans text-xs text-white uppercase tracking-[0.22em]">
                Visit Rasoraa
              </h4>
              <p className="text-xs font-light text-neutral-300 leading-relaxed">
                No. 39, Rue Ambalathadayar Madam Street,<br />
                White Town, Puducherry — 605001, India
              </p>
              <div className="pt-2 text-xs font-light text-neutral-400">
                <span className="text-[#C5A880] block font-serif text-sm">Rajan R</span>
                <span>Founder &amp; Managing Partner</span>
              </div>
              <div className="pt-1 text-xs font-mono text-neutral-400">
                <a href="mailto:rajan@rasoraa.com" className="hover:text-[#C5A880] transition-colors">
                  rajan@rasoraa.com
                </a>
              </div>
            </div>

            {/* Concierge & Hours */}
            <div className="lg:col-span-3 space-y-3 text-left">
              <h4 className="font-sans text-xs text-white uppercase tracking-[0.22em]">
                Concierge &amp; Reservations
              </h4>
              <ul className="space-y-2 text-xs font-light text-neutral-400">
                <li>Business hours: To be confirmed</li>
                <li>
                  <a href="tel:+919484594845" className="text-[#C5A880] hover:underline font-mono">
                    +91 94845 94845
                  </a>
                  <span className="text-neutral-500 mx-1.5">/</span>
                  <a href="tel:+919942023456" className="text-[#C5A880] hover:underline font-mono">
                    99420 23456
                  </a>
                </li>
                <li>
                  <a
                    href="https://wa.me/919484594845"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#25D366] hover:underline flex items-center gap-1.5 pt-1"
                  >
                    <MessageCircle size={13} />
                    <span>WhatsApp Concierge</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-wrap items-center justify-between gap-4 text-[11px] font-sans text-neutral-500">
            <span>© {new Date().getFullYear()} RASORAA — A World of Taste. All rights reserved.</span>
            <div className="flex items-center space-x-6">
              <a href="#about" className="hover:text-neutral-400 transition-colors">
                Privacy Policy
              </a>
              <a href="#about" className="hover:text-neutral-400 transition-colors">
                Terms of Decree
              </a>
              <a href="#contact" className="hover:text-neutral-400 transition-colors">
                Sanctuary Press
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* â”€â”€â”€ 10. DISH PREVIEW LIGHTBOX MODAL â”€â”€â”€ */}
      <AnimatePresence>
        {previewDish && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewDish(null)}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-xl rounded-3xl overflow-hidden bg-[#444738] border border-[#EDE8D4]/40 shadow-2xl text-left"
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                <img
                  src={previewDish.image}
                  alt={previewDish.name}
                  className="w-full h-full object-cover filter contrast-[1.08]"
                />
                <button
                  onClick={() => setPreviewDish(null)}
                  className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-white hover:bg-black/90"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 sm:p-8 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <span className="text-xs font-sans text-[#C5A880] tracking-widest uppercase">
                    {previewDish.category} · {previewDish.origin}
                  </span>
                  <span className="font-mono text-base font-semibold text-[#2E8B4E]">
                    ₹{previewDish.price}
                  </span>
                </div>

                <h3 className="font-serif text-3xl text-white font-light">
                  {previewDish.name}
                </h3>

                <p className="text-neutral-300 text-sm font-light leading-relaxed">
                  {previewDish.description}
                </p>

                <div className="pt-4 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-sans text-[#2E8B4E]">
                    <span className="w-2 h-2 rounded-full bg-[#2E8B4E]" />
                    <span>{previewDish.isJain ? 'Vegetarian; ask us to confirm Jain options' : 'Vegetarian menu item'}</span>
                  </div>
                  <a
                    href="#reserve"
                    onClick={() => setPreviewDish(null)}
                    className="px-5 py-2 rounded-full bg-[#36392C] border border-[#EDE8D4] text-xs font-sans tracking-wider uppercase text-white hover:bg-[#4E5140] transition-colors"
                  >
                    Reserve Table
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <OtpAuthModal
        open={authModalOpen}
        title="Sign In to Confirm Reservation"
        subtitle="Verify your email or mobile number once to complete your table booking."
        initialName={guestName}
        initialPhone={guestPhone}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setAuthUser(user);
          setAuthModalOpen(false);
          void submitReservation();
        }}
      />
    </div>
  );
};












