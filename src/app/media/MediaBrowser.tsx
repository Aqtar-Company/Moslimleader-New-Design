'use client';
import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useLang } from '@/context/LanguageContext';
import { MEDIA_KINDS, KIND_LABEL, isMediaKind, mediaThumbUrl, type MediaKind } from '@/lib/free-media-shared';
import { CONTENT_LANGUAGES } from '@/lib/content-languages.mjs';
import type { PublicMediaCategory, PublicMediaItem, PublicPromo } from '@/lib/free-media-query';
import { PromoButton, PromoCard, PromoPlayer } from './MediaPromo';
import MediaThumb from '@/components/media/MediaThumb';
import MediaPlaylist from './MediaPlaylist';
import ZaeerInstallPopup from './ZaeerInstallPopup';
import Icon from '@/components/media/Icon';
import { useMediaDownload } from '@/components/media/useMediaDownload';
import FollowCategoryButton from '@/components/media/FollowCategoryButton';

/**
 * /media — the library as a browsing page: kind tabs on top, the kind's categories as a
 * row of chips under them (the YouTube pattern), and a grid of thumbnails. The chosen tab
 * and chip live in the URL, so «قصص قبل النوم» is a link that can be shared as it is.
 */
type Promos = { page: PublicPromo | null; categories: Record<string, PublicPromo> };

export default function MediaBrowser({ items, categories, heroUrl: heroImage, promos = { page: null, categories: {} } }: { items: PublicMediaItem[]; categories: PublicMediaCategory[]; heroUrl: string | null; promos?: Promos }) {
  // With no hero picture, the page promo's cover fills the band instead.
  const heroUrl = heroImage ?? mediaThumbUrl(promos.page?.coverUrl, 640);
  const [promoOpen, setPromoOpen] = useState<PublicPromo | null>(null);
  const { lang } = useLang();
  const isEn = lang === 'en';
  const params = useSearchParams();

  const kinds = useMemo(() => MEDIA_KINDS.filter(k => items.some(i => i.kind === k)), [items]);
  const qKind = params.get('kind');
  const kind: MediaKind | null = isMediaKind(qKind) && kinds.includes(qKind) ? qKind : (kinds[0] ?? null);
  // A tab opens on its FIRST category (the admin's order), not on «الكل» — the shelf the
  // admin put first is the one meant to greet people. «الكل» is still a chip, kept as
  // `cat=all` in the URL so it is a choice of its own and not the absence of one.
  const qCatRaw = params.get('cat');
  const qCat = Number(qCatRaw);
  const kindCats = categories.filter(c => c.kind === kind);
  const cat: number | null = qCatRaw === 'all'
    ? null
    : kindCats.some(c => c.id === qCat) ? qCat : (kindCats[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const download = useMediaDownload();

  // Typing filters as you go; leaving the page and coming back should not keep a stale term.
  useEffect(() => { setQuery(''); }, [kind]);

  // Audio and video open on a player with the category as a playlist; «خلايا» switches to
  // the grid (`view=grid`). The other kinds have nothing to play through and stay a grid.
  const playable = kind === 'audio' || kind === 'video';
  const view: 'player' | 'grid' = playable && params.get('view') !== 'grid' ? 'player' : 'grid';

  // LANGUAGE — songs (and anything else) come in several languages. The row appears only
  // when this kind actually holds more than one, listing only those, most-stocked first.
  // An item with no language set counts as Arabic. `lang` in the URL; absent = all.
  const itemLang = (i: PublicMediaItem) => i.language || 'ar';
  const kindLangs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of items) if (i.kind === kind) counts.set(itemLang(i), (counts.get(itemLang(i)) ?? 0) + 1);
    return CONTENT_LANGUAGES.filter(l => counts.has(l.code)).sort((a, b) => (counts.get(b.code) ?? 0) - (counts.get(a.code) ?? 0));
  }, [items, kind]);
  const qLang = params.get('lang');
  const langFilter: string | null = kindLangs.length > 1 && kindLangs.some(l => l.code === qLang) ? qLang : null;

  const setParam = (next: { kind?: MediaKind; cat?: number | null; view?: 'player' | 'grid'; play?: number; lang?: string | null }) => {
    const sp = new URLSearchParams(params.toString());
    if (next.kind) { sp.set('kind', next.kind); sp.delete('cat'); sp.delete('view'); sp.delete('play'); sp.delete('lang'); }
    if (next.lang !== undefined) { if (next.lang) sp.set('lang', next.lang); else sp.delete('lang'); sp.delete('play'); }
    if (next.cat !== undefined) { sp.set('cat', next.cat ? String(next.cat) : 'all'); sp.delete('play'); }
    if (next.view) { if (next.view === 'grid') sp.set('view', 'grid'); else sp.delete('view'); }
    if (next.play) sp.set('play', String(next.play));
    // Everything on this page is already in the browser, so the URL is updated in place
    // (Next 14.1+ keeps useSearchParams in step) — router.replace would ask the server for
    // the whole library again on every tab, chip and track.
    window.history.replaceState(null, '', `/media${sp.toString() ? `?${sp}` : ''}`);
  };

  const q = query.trim().toLowerCase();
  const shown = items.filter(i =>
    i.kind === kind &&
    (!cat || i.categoryId === cat) &&
    (!langFilter || itemLang(i) === langFilter) &&
    (!q || i.title.toLowerCase().includes(q) || (i.titleEn ?? '').toLowerCase().includes(q) || (i.description ?? '').toLowerCase().includes(q)),
  );
  // The listener's OWN order of a playlist — one per kind + category + language, kept in
  // this browser. A search shows the library's order (a filtered list is not reordered).
  const orderKey = `${kind}:${cat ?? 'all'}:${langFilter ?? 'all'}`;
  const [orders, setOrders] = useState<Record<string, number[]>>({});
  useEffect(() => { setOrders(readOrders()); }, []);
  const saveOrder = (ids: number[] | null) => {
    const nextOrders = { ...orders };
    if (ids) nextOrders[orderKey] = ids; else delete nextOrders[orderKey];
    setOrders(nextOrders);
    try { localStorage.setItem(ORDER_STORE, JSON.stringify(nextOrders)); } catch { /* private mode */ }
    // Rearranging must not change what is playing: with no `play` in the URL the player
    // shows the list's FIRST item, which a move to the top would otherwise replace.
    if (playing && !params.get('play')) setParam({ play: playing.id });
  };
  const reorderable = view === 'player' && !q;
  const savedOrder = reorderable ? orders[orderKey] : undefined;
  const listed = savedOrder ? applyOrder(shown, savedOrder) : shown;

  const playId = Number(params.get('play'));
  const playing = view === 'player' ? (listed.find(i => i.id === playId) ?? listed[0] ?? null) : null;
  // A shared link (/media/<id> redirects here with ?play=) lands ON the player, not on the
  // header picture above it. Once, on arrival — never while browsing the list.
  const arrivedOn = useRef(playId);
  useEffect(() => {
    if (!arrivedOn.current) return;
    const el = document.getElementById('media-player');
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
  }, []);
  const shelfPromo = cat !== null ? promos.categories[String(cat)] ?? null : null;
  const closePromo = useCallback(() => setPromoOpen(null), []);
  const portrait = kind === 'image' || kind === 'pdf' || kind === 'reel';
  const t = (ar: string, en: string) => (isEn ? en : ar);

  return (
    <div className="min-h-screen bg-[#FAF8F3]" dir={isEn ? 'ltr' : 'rtl'}>
      {/* The site header is fixed and transparent with white icons; this band sits behind
          it so they stay readable, and carries the page's title and search. With a hero
          image (set in /admin/free-media) the band grows and the picture fills it, darkened
          toward the bottom where the title sits. No home/back bar here: this IS the top of
          the library, and the site header already leads home. */}
      <div className={`relative bg-[#1a1a2e] pt-24 pb-7 overflow-hidden ${heroUrl ? 'min-h-[340px] sm:min-h-[400px] flex flex-col justify-end' : ''}`}>
        {heroUrl && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroUrl} alt="" fetchPriority="high" className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1a1a2e] via-[#1a1a2e]/45 to-[#1a1a2e]/25" aria-hidden />
          </>
        )}
        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-white" style={{ textWrap: 'balance' } as React.CSSProperties}>
              {t('وسائط مسلم ليدر', 'Moslim Leader Media')}
            </h1>
            <p className="text-sm text-white/65 mt-1.5 max-w-xl">
              {t('أناشيد، قصص، فيديوهات ورسومات — شاهد واستمع مجاناً، وحمّل بعد إنشاء حساب.', 'Nasheeds, stories, videos and drawings — free to watch and listen; download with a free account.')}
            </p>
          </div>
          <label className="relative sm:w-72">
            <span className="sr-only">{t('بحث', 'Search')}</span>
            <Icon name="search" size={18} className="absolute top-1/2 -translate-y-1/2 start-3.5 text-white/50 pointer-events-none" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t('ابحث في الوسائط…', 'Search media…')}
              className="w-full rounded-full border border-white/15 bg-white/10 text-white placeholder:text-white/50 ps-10 pe-4 py-2.5 text-sm outline-none focus:bg-white/15 focus-visible:ring-2 focus-visible:ring-[#F5C518]"
            />
          </label>
        </div>
        {promos.page && (
          <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 mt-4">
            <PromoButton promo={promos.page} isEn={isEn} onOpen={() => setPromoOpen(promos.page)} />
          </div>
        )}
      </div>
      {promoOpen && <PromoPlayer promo={promoOpen} isEn={isEn} onClose={closePromo} />}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-16">
        {kinds.length === 0 ? (
          <div className="text-center py-24 bg-white rounded-2xl border border-gray-100">
            <span className="inline-flex text-gray-300 mb-3"><Icon name="video" size={44} strokeWidth={1.5} /></span>
            <p className="text-gray-500">{t('لا توجد وسائط منشورة بعد — قريباً بإذن الله.', 'Nothing published yet — coming soon.')}</p>
          </div>
        ) : (
          <>
            {/* Three levels, three weights, and nothing hidden at any width:
                1. KIND — the library's sections: big solid tabs, all five always on screen
                   (a five-column grid on a phone, icon over label);
                2. CATEGORY — shelves inside the section: light outlined chips that WRAP
                   instead of scrolling out of sight, the chosen one in soft gold;
                3. TOOLS — follow, playlist/grid: small, on their own line, after a rule. */}
            <div
              role="tablist"
              aria-label={t('أقسام المكتبة', 'Library sections')}
              className="grid grid-flow-col auto-cols-fr gap-0.5 min-[360px]:gap-1 sm:flex sm:w-fit bg-white border border-gray-200/80 rounded-2xl p-1 min-[360px]:p-1.5 shadow-[0_1px_3px_rgba(26,26,46,0.06)] mb-5"
            >
              {kinds.map(k => {
                const on = kind === k;
                return (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={on}
                    onClick={() => setParam({ kind: k })}
                    className={`min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-0.5 min-[360px]:px-1 sm:px-5 py-2.5 sm:py-3 rounded-xl font-black transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F5C518] ${on ? 'bg-[#1a1a2e] text-white shadow-sm' : 'text-gray-500 hover:text-[#1a1a2e] hover:bg-[#FAF8F3]'}`}
                  >
                    <Icon name={k} size={22} className={on ? 'text-[#F5C518]' : ''} />
                    <span className="max-w-full truncate text-[11px] min-[360px]:text-[12px] sm:text-[15px] leading-tight">
                      {isEn ? KIND_LABEL[k].en : <><span className="sm:hidden">{KIND_LABEL[k].short}</span><span className="hidden sm:inline">{KIND_LABEL[k].ar}</span></>}
                    </span>
                  </button>
                );
              })}
            </div>

            {kindCats.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label={t('التصنيفات', 'Categories')}>
                {[...kindCats.map(c => ({ id: c.id as number | null, label: isEn && c.nameEn ? c.nameEn : c.name })), { id: null as number | null, label: t('الكل', 'All') }].map(chip => {
                  const active = cat === chip.id;
                  return (
                    <button
                      key={String(chip.id)}
                      onClick={() => setParam({ cat: chip.id })}
                      aria-pressed={active}
                      className={`h-9 px-3.5 rounded-full border text-[13px] whitespace-nowrap transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F5C518] ${active ? 'bg-[#FFF3C4] border-[#F5C518] text-[#1a1a2e] font-bold' : 'bg-transparent border-[#1a1a2e]/15 text-[#1a1a2e]/75 font-semibold hover:border-[#1a1a2e]/40 hover:text-[#1a1a2e]'}`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            )}

            {kindLangs.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 mb-3" role="group" aria-label={t('اللغة', 'Language')}>
                <span className="text-xs font-bold text-[#1a1a2e]/50">{t('اللغة', 'Language')}</span>
                {[{ code: null as string | null, label: t('كل اللغات', 'All languages'), flag: '' }, ...kindLangs.map(l => ({ code: l.code as string | null, label: l.native, flag: l.flag }))].map(chip => {
                  const active = langFilter === chip.code;
                  return (
                    <button
                      key={chip.code ?? 'all'}
                      onClick={() => setParam({ lang: chip.code })}
                      aria-pressed={active}
                      className={`h-8 px-3 rounded-full border text-[12px] whitespace-nowrap transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F5C518] ${active ? 'bg-[#1a1a2e] border-[#1a1a2e] text-white font-bold' : 'bg-white border-[#1a1a2e]/15 text-[#1a1a2e]/75 font-semibold hover:border-[#1a1a2e]/40'}`}
                    >
                      {chip.flag && <span className="me-1" aria-hidden>{chip.flag}</span>}{chip.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-6 pt-3 border-t border-gray-200/70">
              <p className="text-xs text-gray-500 tabular-nums">
                {isEn
                  ? `${shown.length} item${shown.length === 1 ? '' : 's'}`
                  // Arabic counts: «مادة واحدة», «مادتان», «٣ مواد», «١١ مادة».
                  : shown.length === 1 ? 'مادة واحدة' : shown.length === 2 ? 'مادتان'
                  : `${shown.length.toLocaleString('ar-EG')} ${shown.length <= 10 ? 'مواد' : 'مادة'}`}
              </p>
              <div className="flex items-center gap-2">
                {cat !== null && <FollowCategoryButton categoryId={cat} isEn={isEn} />}
                {playable && (
                  <div className="flex rounded-lg bg-[#EFEBE2] p-0.5" role="group" aria-label={t('طريقة العرض', 'View')}>
                    {([['player', 'list', t('قائمة', 'Playlist')], ['grid', 'grid', t('خلايا', 'Grid')]] as const).map(([v, icon, label]) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setParam({ view: v })}
                        aria-pressed={view === v}
                        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F5C518] ${view === v ? 'bg-[#1a1a2e] text-[#F5C518]' : 'text-[#1a1a2e] hover:bg-[#E5DFD2]'}`}
                      >
                        <Icon name={icon} size={16} />{label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* The way into زئير — the same songs and videos as an installable app. */}
            <ZaeerInstallPopup isEn={isEn} />
            {(kind === 'audio' || kind === 'video') && !q && (
              <a href={isEn ? '/en/zaeer' : '/zaeer'} className="group mb-5 flex items-center gap-3 p-3 rounded-2xl bg-[#0b0b0f] text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C518]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/zaeer/icon-192.png?v=2" alt="" width={48} height={48} className="w-12 h-12 rounded-xl shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block font-black text-sm">{kind === 'video' ? t('شاهدها على زئير', 'Watch on Zaeer') : t('اسمعها على زئير', 'Listen on Zaeer')} <span className="text-[#F5C518] text-[10px] tracking-widest" aria-hidden>ZAEER</span></span>
                  <span className="block text-xs text-white/60 leading-snug">{t('تطبيق صوتيات وفيديوهات مسلم ليدر — ثبّته على موبايلك', "Moslim Leader's audio and video app — install it on your phone")}</span>
                </span>
                <span className="shrink-0 h-9 px-4 rounded-full bg-[#F5C518] text-[#0b0b0f] text-xs font-black inline-flex items-center gap-1.5"><Icon name="download" size={15} />{t('افتح', 'Open')}</span>
              </a>
            )}

            {shelfPromo && !q && (
              <PromoCard
                promo={shelfPromo}
                isEn={isEn}
                label={(() => { const c = kindCats.find(x => x.id === cat); return c ? (isEn && c.nameEn ? c.nameEn : c.name) : (isEn && shelfPromo.titleEn ? shelfPromo.titleEn : shelfPromo.title); })()}
                onOpen={() => setPromoOpen(shelfPromo)}
              />
            )}

            {shown.length === 0 ? (
              <p className="text-center text-gray-400 py-16">{t('لا نتائج هنا.', 'Nothing here.')}</p>
            ) : playing ? (
              <MediaPlaylist
                items={listed}
                current={playing}
                onPick={id => setParam({ play: id })}
                isEn={isEn}
                customOrder={!!savedOrder}
                onReorder={reorderable ? ids => saveOrder(ids) : undefined}
                onResetOrder={() => saveOrder(null)}
              />
            ) : (
              <div className={`grid gap-x-4 gap-y-7 ${portrait ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'}`}>
                {shown.map(item => {
                  const title = isEn && item.titleEn ? item.titleEn : item.title;
                  const catName = item.category ? (isEn && item.category.nameEn ? item.category.nameEn : item.category.name) : null;
                  // A drawing or a PDF is something one SAVES; its download button sits on the
                  // card itself instead of one page away.
                  const savable = item.kind === 'image' || item.kind === 'pdf';
                  return (
                    <div key={item.id} className="flex flex-col">
                      <Link href={item.kind === 'reel' ? `/media/reels/${item.id}` : `/media/${item.id}`} className="group block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5C518]">
                        <MediaThumb
                          kind={item.kind}
                          coverUrl={item.coverUrl ?? item.previewUrl ?? null}
                          title={title}
                          durationSec={item.durationSec}
                          className={`${kind === 'reel' ? 'aspect-[9/16]' : portrait ? 'aspect-[3/4]' : 'aspect-video'} transition group-hover:shadow-lg group-hover:-translate-y-0.5`}
                        />
                        <h2 className="mt-2.5 text-[15px] font-bold leading-snug text-[#1a1a2e] line-clamp-2">{title}</h2>
                        <p className="mt-0.5 text-xs text-gray-500">
                          {catName && <span>{catName}</span>}
                          {catName && item.viewCount > 0 && <span aria-hidden> · </span>}
                          {item.viewCount > 0 && <span>{item.viewCount.toLocaleString(isEn ? 'en' : 'ar-EG')} {t('مشاهدة', 'views')}</span>}
                        </p>
                      </Link>
                      {savable && (
                        <button
                          type="button"
                          onClick={() => download(item.id)}
                          className="mt-2 self-start inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#1a1a2e] text-[#F5C518] text-xs font-bold hover:bg-[#25254a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C518]"
                        >
                          <Icon name="download" size={15} />
                          {t('تحميل', 'Download')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const ORDER_STORE = 'ml-media-order';

function readOrders(): Record<string, number[]> {
  try {
    const v = JSON.parse(localStorage.getItem(ORDER_STORE) || '{}');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: Record<string, number[]> = {};
    for (const [k, ids] of Object.entries(v)) {
      if (Array.isArray(ids)) out[k] = ids.filter((n): n is number => Number.isInteger(n));
    }
    return out;
  } catch { return {}; }
}

/** A saved order applied to today's list: items added since the listener arranged it come
 *  FIRST (they are the new ones), then the rest in the listener's order; ids that no longer
 *  exist are simply skipped. */
function applyOrder<T extends { id: number }>(items: T[], ids: number[]): T[] {
  const pos = new Map(ids.map((id, i) => [id, i]));
  const fresh = items.filter(i => !pos.has(i.id));
  const known = items.filter(i => pos.has(i.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!);
  return [...fresh, ...known];
}
