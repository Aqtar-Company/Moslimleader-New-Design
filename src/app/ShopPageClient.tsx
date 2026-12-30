'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { products as staticProducts, categories } from '@/lib/products';
import { Product } from '@/types';
import ProductCard from '@/components/product/ProductCard';
import HomeMediaStrip from '@/components/media/HomeMediaStrip';
import Icon from '@/components/media/Icon';
import type { PublicMediaItem } from '@/lib/free-media-query';
import { useLang } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';

type Slide = { src: string; alt: string; ms: number; tall?: string; frame?: string; game?: 'homat' | 'rahima' };
/** How long each hero slide stays. A game's slide first plays its clip to the end, then stays on its picture. */
const heroSlides: Slide[] = [
  { game: 'homat', src: '/games/homat-hero.webp', tall: '/games/homat-hero-tall.webp', alt: 'حُماة المآذن، لعبة عن بطولات السويس في أكتوبر 1973', ms: 6000, frame: 'bg-[#141618] object-[60%_0%]' },
  { game: 'rahima', src: '/games/rahima-hero.webp', tall: '/games/rahima-hero-tall.webp', alt: 'رحيمة، لعبة قيم تربوية للبنات', ms: 6000, frame: 'bg-[#001d62] landscape:bg-[#2c98ee] object-top' },
  { src: '/family-hero.webp', alt: 'Moslim Leader Family', ms: 4000 },
  { src: '/reading-boy-hero.webp', alt: 'Reading Boy', ms: 4000 },
  { src: '/reading-girl-heero.webp', alt: 'Reading Girl', ms: 4000 },
];

function HeroSlideshow({ current, onPick }: { current: number; onPick: (i: number) => void }) {
  return (
    <>
      {heroSlides.map((s, i) => {
        const style = { opacity: i === current ? 1 : 0, zIndex: 1 };
        return s.tall ? (
          // The drawing has faces or the game's name near its top, so it starts below the header.
          <picture key={s.src} aria-hidden={i !== current} className={`absolute inset-0 transition-opacity duration-1000 ${s.frame}`} style={style}>
            <source media="(orientation: portrait)" srcSet={s.tall} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.src} alt={s.alt} fetchPriority={i === 0 ? 'high' : 'low'} loading={i === 0 ? 'eager' : 'lazy'} style={{ objectPosition: 'inherit' }} className="absolute inset-0 w-full h-full object-cover landscape:top-12 landscape:h-[calc(100%-3rem)]" />
          </picture>
        ) : (
          <Image key={s.src} src={s.src} alt={s.alt} fill sizes="100vw" quality={85}
            className="object-cover object-center transition-opacity duration-1000" style={style} />
        );
      })}
      <div className="absolute bottom-[5.75rem] left-1/2 -translate-x-1/2 flex" style={{ zIndex: 5 }}>
        {heroSlides.map((s, i) => (
          <button key={s.src} type="button" onClick={() => onPick(i)} aria-label={s.alt} aria-current={i === current} className="p-1.5">
            <span className={`block rounded-full transition-all duration-500 ${i === current ? 'w-6 h-2 bg-white' : 'w-2 h-2 bg-white/50'}`} />
          </button>
        ))}
      </div>
    </>
  );
}

/**
 * Fourteen silent seconds of real play over the game's picture, once each time its slide comes up.
 * Phones get a cut that follows the hero. Without video (data saver, reduced motion, or a phone in
 * low-power mode that refuses to play) the picture stays, and the slide runs on its timer.
 */
function GameClip({ game, active, paused, onState }: { game: 'homat' | 'rahima'; active: boolean; paused: boolean; onState: (playing: boolean) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState('');
  const [shown, setShown] = useState(false);
  // A clip is fetched when its slide first comes up, not before.
  const [wanted, setWanted] = useState(active);
  if (active && !wanted) setWanted(true);

  useEffect(() => {
    if (!wanted) return;
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tall = matchMedia('(orientation: portrait)');
    const pick = () => setSrc(tall.matches ? `/games/${game}-hero-tall.mp4` : `/games/${game}-hero.mp4`);
    // The picture first: the clip must not compete with it for the first paint.
    const timer = setTimeout(pick, 1200);
    tall.addEventListener('change', pick);
    return () => { clearTimeout(timer); tall.removeEventListener('change', pick); };
  }, [game, wanted]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !src) return;
    if (!active) { v.pause(); setShown(false); return; }
    v.muted = true;
    v.currentTime = 0;
    v.play().catch(() => { setShown(false); onState(false); });
  }, [active, src, onState]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !shown) return;
    if (paused) v.pause(); else v.play().catch(() => {});
  }, [paused, shown]);

  const stop = () => { setShown(false); onState(false); };
  return (
    <div className={`absolute inset-0 transition-opacity duration-700 ${game === 'homat' ? 'bg-[#141618]' : 'bg-[#3a0b2a]'}`} style={{ opacity: shown ? 1 : 0, zIndex: 1 }} aria-hidden="true">
      {src && (
        <video ref={ref} src={src} muted playsInline preload="auto"
          onPlaying={() => { setShown(true); onState(true); }} onEnded={stop} onError={stop}
          className={`${game}-clip absolute inset-0 w-full h-full object-cover ${game === 'homat' ? 'portrait:top-12 portrait:h-[58%] landscape:top-12 landscape:h-[calc(100%-3rem)] landscape:w-[72%] landscape:right-auto' : 'portrait:h-[76%]'}`} />
      )}
    </div>
  );
}

/** «ابدئي اللعب» in the game's own dress: glossy pink, gold rim, its play medallion and flowers. */
function RahimaButton({ isRtl }: { isRtl: boolean }) {
  return (
    <Link href="/tareeq/games/rahima"
      className="rahima-cta relative inline-flex items-center rounded-full ps-[5.25rem] pe-9 py-3.5 portrait:ps-[6.5rem] portrait:pe-10 portrait:py-5 portrait:text-[1.75rem] md:portrait:ps-36 md:portrait:pe-16 md:portrait:py-7 md:portrait:text-[2.6rem] portrait:leading-tight lg:ps-36 lg:pe-16 lg:py-7 text-white text-xl sm:text-2xl lg:text-[2.6rem] lg:leading-tight whitespace-nowrap font-black transition-transform hover:scale-105 active:scale-95">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/games/rahima-play.webp" alt="" width={156} height={160} className="absolute -start-2 top-1/2 -translate-y-1/2 h-[128%] w-auto max-w-none" />
      {isRtl ? 'ابدئي اللعب' : 'Start playing'}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/games/rahima-flower.webp" alt="" width={96} height={96} className="absolute -end-2 -top-3 w-[38px] h-[38px] portrait:w-12 portrait:h-12 lg:-end-3 lg:-top-4 lg:w-16 lg:h-16 max-w-none" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/games/rahima-flower.webp" alt="" width={96} height={96} className="absolute end-7 -bottom-2.5 w-6 h-6 lg:end-9 lg:-bottom-3.5 lg:w-10 lg:h-10 max-w-none" />
    </Link>
  );
}

/** The Suez game's name and button: over the dark side of its picture, or below it on phones. */
function HomatPanel({ isRtl }: { isRtl: boolean }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/games/homat-logo.webp" alt={isRtl ? 'حُماة المآذن' : 'Protectors of the Minarets'} width={900} height={476} className="w-full max-w-[min(78vw,26rem)] landscape:max-w-[min(32vw,62vh)] h-auto drop-shadow-2xl" />
      <p className="mt-3 lg:mt-5 text-[#ffe9c4] text-lg lg:text-2xl font-bold leading-snug text-balance drop-shadow-lg [@media(max-height:430px)]:hidden">
        {isRtl ? 'لعبة مجانية عن بطولات السويس، أكتوبر 1973' : 'A free game about the heroes of Suez, October 1973'}
      </p>
      <Link href="/tareeq/games/homat"
        className="homat-cta mt-4 lg:mt-7 inline-flex items-center gap-3 rounded-2xl px-10 py-3.5 lg:px-14 lg:py-5 text-[#fff3d6] text-2xl lg:text-4xl font-black whitespace-nowrap transition-transform hover:scale-105 active:scale-95">
        <svg className="w-[1em] h-[1em] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 001.5.87l11-6.5a1 1 0 000-1.74l-11-6.5A1 1 0 008 5.5z" /></svg>
        {isRtl ? 'العب الآن' : 'Play now'}
      </Link>
      <p className="mt-2 lg:mt-3 text-sm lg:text-base font-semibold text-[#d9c7a4] [@media(max-height:430px)]:hidden">{isRtl ? 'من 12 سنة، ومن غير تحميل' : 'Ages 12+, no download'}</p>
    </>
  );
}

function FadeInSection({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { el.classList.add('is-visible'); observer.disconnect(); }
    }, { threshold: 0.08 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className="fade-section">{children}</div>;
}

const CACHE_KEY = 'ml-products-v4';

function getCached(): Product[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { data, time } = JSON.parse(raw);
    if (!Array.isArray(data) || data.length === 0) return null;
    if (Date.now() - time > 30 * 60 * 1000) return null;
    return data;
  } catch { return null; }
}

function setCache(data: Product[]) {
  try {
    const json = JSON.stringify({ data, time: Date.now() });
    if (json.length < 2_000_000) localStorage.setItem(CACHE_KEY, json);
  } catch {}
}

function buildCategories(fetched: Product[]) {
  return categories.map(cat =>
    cat.id === 'all'
      ? { ...cat, count: fetched.length }
      : { ...cat, count: fetched.filter(p => p.category === cat.id).length }
  );
}

function expandProducts(products: Product[]) {
  const items: { product: Product; modelIndex?: number; key: string }[] = [];
  for (const p of products) {
    if (p.variants && p.variants.length > 0 && p.images && p.images.length > 1) {
      for (const v of p.variants) {
        if (v.imageIndex < p.images.length) {
          items.push({ product: p, modelIndex: v.imageIndex, key: `${p.id}-v${v.id}` });
        }
      }
    } else {
      items.push({ product: p, key: p.id });
    }
  }
  return items;
}

function ShopContent({ ssrProducts }: { ssrProducts?: Product[] }) {
  const searchParams = useSearchParams();
  const { t, isRtl } = useLang();
  const { user, isLoading: authLoading } = useAuth();
  const initialCategory = searchParams.get('category') || 'all';

  // There is deliberately NO redirect to /tareeq here. A signed-in visitor on a phone used
  // to be sent from the shop's home page straight into طريق the moment their session
  // resolved — so on mobile "moslimleader.com" simply could not be opened; it always became
  // /tareeq. The shop is the site; طريق is one section of it, reached by its own link or
  // its own installed app (whose manifest start_url is /tareeq). A side effect of the old
  // redirect was that the browser recorded طريق's favicon against the shop's root URL.
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [ageFilter, setAgeFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState<'male' | 'female' | ''>('');
  const [search, setSearch] = useState('');
  const [showChildBanner, setShowChildBanner] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetch('/api/user/children', { credentials: 'include' })
      .then(r => r.json())
      .then(d => { if ((d.children ?? []).length === 0) setShowChildBanner(true); })
      .catch(() => {});
  }, [user]);

  // Use SSR products if provided, otherwise fall back to localStorage cache then statics
  const cached = !ssrProducts ? getCached() : null;
  const [allProducts, setAllProducts] = useState<Product[]>(
    ssrProducts ?? cached ?? staticProducts,
  );
  const [priceLoading, setPriceLoading] = useState(false);

  useEffect(() => {
    // If page was SSR'd with fresh products, persist them to cache and skip fetch
    if (ssrProducts && ssrProducts.length > 0) {
      setCache(ssrProducts);
      return;
    }
    // Fallback: client-side fetch (only when SSR products unavailable)
    let cancelled = false;
    setPriceLoading(true);
    fetch(`/api/products?_t=${Date.now()}`, { cache: 'no-store' })
      .then(r => r.json())
      .then(data => {
        if (cancelled) return;
        const fetched: Product[] = (data.products ?? []).filter(
          (p: Product) => p.images && p.images.length > 0
        );
        if (fetched.length > 0) {
          setAllProducts(fetched);
          setCache(fetched);
        }
        setPriceLoading(false);
      })
      .catch(() => { if (!cancelled) setPriceLoading(false); });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const AGE_GROUPS = [
    { id: '', label: isRtl ? 'كل الأعمار' : 'All Ages', desc: '' },
    { id: '4-7',     label: isRtl ? '٤–٧' : '4–7',       name: isRtl ? 'سن التمييز'    : 'Discernment',   desc: isRtl ? 'غرس الحب والعادات الأولى باللعب والقصة المصوّرة' : 'Planting love and first habits through play and picture stories' },
    { id: '8-13',    label: isRtl ? '٨–١٣' : '8–13',     name: isRtl ? 'سن اليافعين'   : 'Pre-teen',      desc: isRtl ? 'بناء المعرفة والمهارات وروح المسؤولية' : 'Building knowledge, skills and responsibility' },
    { id: '14-16',   label: isRtl ? '١٤–١٦' : '14–16',   name: isRtl ? 'سن التكليف'    : 'Accountability', desc: isRtl ? 'ترسيخ الهوية والثبات وفهم العبادات والواجبات' : 'Grounding identity, steadfastness and understanding of duties' },
    { id: '17-22',   label: isRtl ? '١٧–٢٢' : '17–22',   name: isRtl ? 'الشباب'        : 'Youth',         desc: isRtl ? 'الإمامة في الدين والدنيا، والقدوة، ونفع المجتمع' : 'Leadership in faith and life, being a role model' },
    { id: 'parents', label: isRtl ? 'الوالدين' : 'Parents', name: isRtl ? 'للآباء والأمهات' : 'For Parents', desc: isRtl ? 'محتوى يدعم الوالدين في التربية والتوجيه' : 'Content supporting parents in raising and guiding children' },
  ];

  const displayCategories = buildCategories(allProducts);
  const filtered = allProducts.filter(p => {
    const matchCat = activeCategory === 'all' || p.category === activeCategory;
    const matchSearch = isRtl
      ? p.name.includes(search) || p.shortDescription.includes(search)
      : (p.nameEn || p.name).toLowerCase().includes(search.toLowerCase()) ||
        (p.shortDescriptionEn || p.shortDescription).toLowerCase().includes(search.toLowerCase());
    let matchAge = true;
    if (ageFilter === 'parents') {
      matchAge = !!p.isParentBook || !!(p.ageGroups && p.ageGroups.includes('parents'));
    } else if (ageFilter) {
      if (p.ageGroups && p.ageGroups.length > 0) {
        matchAge = p.ageGroups.includes(ageFilter);
      } else if (p.minAge != null || p.maxAge != null) {
        const [lo, hi] = ageFilter.split('-').map(Number);
        const min = p.minAge ?? 0;
        const max = p.maxAge ?? 99;
        matchAge = min <= hi && max >= lo;
      } else {
        matchAge = false; // no age data — hide from specific age filters
      }
    }
    const matchGender = !genderFilter || (() => {
      const g = p.gender || 'both';
      return g === genderFilter || g === 'both';
    })();
    return matchCat && matchSearch && matchAge && matchGender;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="mb-8 max-w-md mx-auto">
        <div className="relative">
          <input type="text" placeholder={t('shop.search.ph')} value={search}
            onChange={e => setSearch(e.target.value)}
            className={`w-full border-2 border-gray-200 focus:border-[#F5C518] rounded-xl px-4 py-3 pr-10 outline-none ${isRtl ? 'text-right' : 'text-left'}`} />
          <svg className="absolute right-3 top-3.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
          </svg>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 justify-center mb-4">
        {displayCategories.map(cat => (
          <button key={cat.id} onClick={() => { setActiveCategory(cat.id); if (cat.id === 'all') { setAgeFilter(''); setGenderFilter(''); } }}
            className={`flex items-center gap-2 px-5 py-2 rounded-full border-2 font-semibold text-sm transition ${
              activeCategory === cat.id ? 'bg-gray-900 border-gray-900 text-white' : 'border-gray-200 hover:border-gray-900 text-gray-700'
            }`}>
            {t(`cat.${cat.id}` as Parameters<typeof t>[0]) || cat.name}
            <span className={`text-xs font-bold px-1.5 rounded-full ${activeCategory === cat.id ? 'bg-white text-gray-900' : 'bg-gray-100'}`}>
              {cat.count}
            </span>
          </button>
        ))}
      </div>

      {/* Age group filter */}
      <div className="flex flex-wrap gap-2 justify-center mb-3">
        {AGE_GROUPS.map(ag => (
          <button key={ag.id} onClick={() => setAgeFilter(ag.id)}
            title={ag.desc}
            className={`flex flex-col items-center px-4 py-2 rounded-2xl border-2 font-semibold text-xs transition ${
              ageFilter === ag.id
                ? 'bg-amber-400 border-amber-400 text-gray-900'
                : 'border-gray-200 hover:border-amber-400 text-gray-600'
            }`}>
            <span className="font-bold text-sm">{ag.id === '' ? '🎯 ' : ''}{ag.label}</span>
            {'name' in ag && ag.name && <span className="text-[10px] opacity-80 mt-0.5">{ag.name}</span>}
          </button>
        ))}
      </div>

      {/* Gender filter */}
      <div className="flex gap-2 justify-center mb-8">
        {[
          { id: '' as const,      icon: '👥', label: isRtl ? 'الكل' : 'All' },
          { id: 'male' as const,  icon: '👦', label: isRtl ? 'ذكور' : 'Boys' },
          { id: 'female' as const, icon: '👧', label: isRtl ? 'إناث' : 'Girls' },
        ].map(g => (
          <button key={g.id} onClick={() => setGenderFilter(g.id)}
            className={`flex items-center gap-1.5 px-5 py-1.5 rounded-full border-2 font-semibold text-xs transition ${
              genderFilter === g.id
                ? 'bg-sky-500 border-sky-500 text-white'
                : 'border-gray-200 hover:border-sky-400 text-gray-600'
            }`}>
            {g.icon} {g.label}
          </button>
        ))}
      </div>

      {showChildBanner && (
        <div className="bg-gradient-to-l from-amber-50 to-yellow-50 border border-amber-200 rounded-2xl px-5 py-4 flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <span className="text-2xl">👨‍👩‍👧‍👦</span>
            <div>
              <p className="font-bold text-gray-900 text-sm">{isRtl ? 'أضف أطفالك واحصل على 50 نقطة مجانًا' : 'Add your children & earn 50 free points'}</p>
              <p className="text-xs text-gray-500">{isRtl ? 'نرشح لك منتجات مناسبة لعمر كل طفل' : "We'll suggest age-appropriate products for each child"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/account?tab=children" className="bg-[#F5C518] hover:bg-yellow-400 text-gray-900 font-bold px-4 py-2 rounded-xl text-xs transition whitespace-nowrap">
              {isRtl ? 'أضف الآن' : 'Add Now'}
            </Link>
            <button onClick={() => setShowChildBanner(false)} className="text-gray-400 hover:text-gray-600 text-lg leading-none">✕</button>
          </div>
        </div>
      )}

      <p className="text-gray-500 text-sm mb-6">{filtered.length} {t('shop.results')}</p>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {expandProducts(filtered).map(item => (
            <ProductCard key={item.key} product={item.product} modelIndex={item.modelIndex} priceLoading={priceLoading} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 text-gray-400">
          <div className="text-5xl mb-4">🔍</div>
          <p className="text-lg font-semibold">{t('shop.empty')}</p>
        </div>
      )}
    </div>
  );
}

export default function ShopPageClient({ initialProducts, latestMedia = [] }: { initialProducts?: Product[]; latestMedia?: PublicMediaItem[] }) {
  const { t, lang } = useLang();
  const isRtl = lang === 'ar';
  const [slide, setSlide] = useState(0);
  const [held, setHeld] = useState(false);
  const [clip, setClip] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (held || clip) return; // the clip ends by itself, then the slide's time starts
    const timer = setTimeout(() => setSlide(s => (s + 1) % heroSlides.length), heroSlides[slide].ms);
    return () => clearTimeout(timer);
  }, [slide, held, clip]);
  const game = heroSlides[slide].game;
  const pick = (i: number) => { setPaused(false); setClip(false); setSlide(i); };
  const hold = { onMouseEnter: () => setHeld(true), onMouseLeave: () => setHeld(false), onFocus: () => setHeld(true), onBlur: () => setHeld(false) };

  return (
    <>
      <section className="relative w-full h-screen overflow-hidden">
        <HeroSlideshow current={slide} onPick={pick} />
        <GameClip game="homat" active={game === 'homat'} paused={paused} onState={setClip} />
        <GameClip game="rahima" active={game === 'rahima'} paused={paused} onState={setClip} />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/10 to-black/75" style={{ zIndex: 2 }} />
        <div className={`absolute inset-x-0 bottom-[8.25rem] landscape:start-auto landscape:left-auto landscape:right-[2vw] [@media(orientation:landscape)_and_(max-height:500px)]:right-24 landscape:w-[36vw] [@media(orientation:landscape)_and_(max-height:500px)]:w-[32vw] landscape:top-16 landscape:bottom-10 flex flex-col items-center justify-center text-center px-6 landscape:px-0 transition-opacity duration-700 ${game === 'homat' ? '' : 'opacity-0 invisible'}`}
          style={{ zIndex: 4 }} dir={isRtl ? 'rtl' : 'ltr'} {...hold}>
          <HomatPanel isRtl={isRtl} />
        </div>
        <div className={`absolute inset-x-0 bottom-[max(7.5rem,20vh)] landscape:bottom-28 flex flex-col items-center text-center px-6 transition-opacity duration-700 ${game === 'rahima' ? '' : 'opacity-0 invisible'}`}
          style={{ zIndex: 4 }} dir={isRtl ? 'rtl' : 'ltr'} {...hold}>
          <p className="text-white text-lg sm:text-2xl font-bold leading-snug max-w-xl text-balance drop-shadow-lg mb-6 md:portrait:text-3xl lg:mb-8 lg:text-3xl [@media(max-height:500px)]:hidden">
            {isRtl ? 'لعبة قيم تربوية مجانية للبنات من 8 سنوات' : 'A free values game for girls 8 and up'}
          </p>
          <RahimaButton isRtl={isRtl} />
        </div>
        {game && clip && (
          <button type="button" onClick={() => setPaused(p => !p)} aria-label={paused ? (isRtl ? 'تشغيل الفيديو' : 'Play video') : (isRtl ? 'إيقاف الفيديو' : 'Pause video')}
            className="absolute top-24 end-4 flex items-center justify-center w-11 h-11 rounded-full bg-black/40 text-white border border-white/40" style={{ zIndex: 5 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={paused ? 'M7 4.5v15l12.500-7.500z' : 'M6 4h4.500v16H6zM13.500 4H18v16h-4.500z'} /></svg>
          </button>
        )}
        <div className={`absolute inset-x-0 bottom-32 sm:bottom-24 flex flex-col items-center text-center px-6 transition-opacity duration-700 ${game ? 'opacity-0 invisible' : ''}`}
          style={{ zIndex: 3 }} dir={isRtl ? 'rtl' : 'ltr'}>
          <h1 className="text-2xl sm:text-4xl md:text-6xl font-black text-white drop-shadow-lg leading-tight">
            {t('home.hero.title')}
          </h1>
          <p className="text-white/80 mt-3 text-base sm:text-lg md:text-xl max-w-xl drop-shadow">
            {t('home.hero.subtitle')}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link href="/library"
            className="inline-flex items-center gap-2 bg-[#F5C518] hover:bg-amber-400 text-[#1a1a2e] font-bold px-6 py-3 rounded-xl transition-all hover:scale-105 shadow-lg">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0118 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
            </svg>
            {isRtl ? 'اكتشف المكتبة الرقمية' : 'Explore Digital Library'}
            <span className="bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full leading-none animate-pulse">
              {isRtl ? 'جديد' : 'NEW'}
            </span>
          </Link>
          {/* The free media library — the second door from the front page. */}
          <Link href="/media"
            className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/40 font-bold px-6 py-3 rounded-xl transition-all hover:scale-105 backdrop-blur-sm">
            <Icon name="video" size={20} />
            {isRtl ? 'وسائط مجانية' : 'Free Media'}
          </Link>
          </div>
        </div>
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 animate-bounce" style={{ zIndex: 3 }}>
          <span className="text-white/60 text-xs tracking-widest uppercase">scroll</span>
          <svg className="w-6 h-6 text-white/70" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </section>

      <FadeInSection>
        <Suspense>
          <ShopContent ssrProducts={initialProducts} />
        </Suspense>
      </FadeInSection>

      <HomeMediaStrip items={latestMedia} />
    </>
  );
}
