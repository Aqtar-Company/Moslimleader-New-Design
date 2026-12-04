'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLang } from '@/context/LanguageContext';
import { formatDuration, mediaThumbUrl } from '@/lib/free-media-shared';
import type { PublicMediaCategory, PublicMediaItem } from '@/lib/free-media-query';
import Icon from '@/components/media/Icon';

/**
 * زئير — مسلم ليدر's audio, as an app one installs on the phone (PWA, scope /zaeer).
 *
 * ONE page and ONE <audio> element: moving between Home, Search and «مكتبتي» is state, not
 * navigation, so the recitation never stops when the listener looks around. What survives
 * a closed app lives in localStorage: the track and the second it stopped at, likes, and
 * what was played recently. Lock-screen controls come from the Media Session API.
 */

type Item = PublicMediaItem;
type View = { tab: 'home' | 'search' | 'library' } | { tab: 'category'; id: number };
type Repeat = 'off' | 'all' | 'one';

const STORE = 'zaeer-state';
const LIKES = 'zaeer-likes';
const RECENT = 'zaeer-recent';
const read = <T,>(k: string, fallback: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

export default function ZaeerApp({ items, categories }: { items: Item[]; categories: PublicMediaCategory[] }) {
  const { lang } = useLang();
  const isEn = lang === 'en';
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const name = (i: Item) => (isEn && i.titleEn ? i.titleEn : i.title);
  const catName = (c: { name: string; nameEn: string | null }) => (isEn && c.nameEn ? c.nameEn : c.name);

  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const shelves = useMemo(() => categories
    .map(c => ({ cat: c, items: items.filter(i => i.categoryId === c.id) }))
    .filter(s => s.items.length), [categories, items]);
  const loose = useMemo(() => items.filter(i => !i.categoryId), [items]);
  const newest = useMemo(() => [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12), [items]);

  const [view, setView] = useState<View>({ tab: 'home' });
  const [query, setQuery] = useState('');
  const [queue, setQueue] = useState<number[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<Repeat>('all');
  const [full, setFull] = useState(false);
  const [likes, setLikes] = useState<number[]>([]);
  const [recent, setRecent] = useState<number[]>([]);
  const [sleepAt, setSleepAt] = useState<number | 'end' | null>(null);
  const [sheet, setSheet] = useState<'sleep' | null>(null);
  const [toast, setToast] = useState('');
  const audio = useRef<HTMLAudioElement>(null);
  const resumeAt = useRef(0);
  const autoStart = useRef(false);
  const counted = useRef(new Set<number>());

  const current = currentId ? byId.get(currentId) ?? null : null;

  // ── restore what the listener left ─────────────────────────────────────────────
  useEffect(() => {
    setLikes(read<number[]>(LIKES, []).filter(id => byId.has(id)));
    setRecent(read<number[]>(RECENT, []).filter(id => byId.has(id)));
    const s = read<{ id?: number; t?: number; queue?: number[]; shuffle?: boolean; repeat?: Repeat }>(STORE, {});
    if (s.shuffle) setShuffle(true);
    if (s.repeat) setRepeat(s.repeat);
    // A shared link (?play=<id>) wins over the last session.
    const shared = Number(new URLSearchParams(location.search).get('play'));
    if (shared && byId.has(shared)) {
      const it = byId.get(shared)!;
      setQueue(queueFor(it)); setCurrentId(shared); setFull(true);
    } else if (s.id && byId.has(s.id)) {
      setQueue((s.queue ?? []).filter(id => byId.has(id)).length ? s.queue!.filter(id => byId.has(id)) : [s.id]);
      setCurrentId(s.id); resumeAt.current = s.t ?? 0;
    }
    // Installed app: a dark status bar, not the shop's yellow.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const prev = meta?.content;
    if (meta) meta.content = '#0b0b0f';
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/zaeer-sw.js', { scope: '/zaeer' }).catch(() => {});
    return () => { if (meta && prev) meta.content = prev; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Remember the place every few seconds and on leaving.
  useEffect(() => {
    if (!current) return;
    const save = () => write(STORE, { id: current.id, t: Math.floor(audio.current?.currentTime ?? 0), queue, shuffle, repeat });
    save();
    const iv = setInterval(save, 5000);
    window.addEventListener('pagehide', save);
    return () => { clearInterval(iv); window.removeEventListener('pagehide', save); };
  }, [current, queue, shuffle, repeat]);

  /** The list a track plays through: its shelf, or the loose items, in the admin's order. */
  function queueFor(it: Item): number[] {
    const list = it.categoryId ? items.filter(i => i.categoryId === it.categoryId) : loose;
    return list.map(i => i.id);
  }

  const play = useCallback((id: number, list?: number[]) => {
    if (list) setQueue(list);
    resumeAt.current = 0;
    if (id === currentId) { void audio.current?.play().catch(() => {}); return; }
    autoStart.current = true;
    setCurrentId(id);
  }, [currentId]);

  // New source: start it (when asked), or seek to where the last session stopped.
  useEffect(() => {
    const a = audio.current;
    if (!a || !current) return;
    setTime(0); setDuration(current.durationSec ?? 0);
    const onMeta = () => {
      if (resumeAt.current && resumeAt.current < a.duration - 3) a.currentTime = resumeAt.current;
      resumeAt.current = 0;
    };
    a.addEventListener('loadedmetadata', onMeta, { once: true });
    if (autoStart.current) { autoStart.current = false; void a.play().catch(() => {}); }
    setRecent(r => { const next = [current.id, ...r.filter(x => x !== current.id)].slice(0, 30); write(RECENT, next); return next; });
    return () => a.removeEventListener('loadedmetadata', onMeta);
  }, [current]);

  const order = useMemo(() => {
    if (!shuffle || !currentId) return queue;
    // A stable shuffle per queue: the current track first, the rest in a seeded order.
    const rest = queue.filter(id => id !== currentId);
    let seed = queue.length * 7919;
    for (let i = rest.length - 1; i > 0; i--) { seed = (seed * 9301 + 49297) % 233280; const j = Math.floor((seed / 233280) * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [currentId, ...rest];
  }, [queue, shuffle]); // eslint-disable-line react-hooks/exhaustive-deps
  const pos = currentId ? order.indexOf(currentId) : -1;
  const nextId = pos >= 0 ? (order[pos + 1] ?? (repeat === 'all' ? order[0] : null)) : null;
  const prevId = pos > 0 ? order[pos - 1] : (repeat === 'all' && order.length > 1 ? order[order.length - 1] : null);

  const toggle = () => { const a = audio.current; if (!a) return; if (a.paused) void a.play().catch(() => {}); else a.pause(); };
  const goNext = () => { if (nextId) play(nextId); };
  const goPrev = () => {
    const a = audio.current;
    if (a && a.currentTime > 4) { a.currentTime = 0; return; } // the usual rule: first press restarts
    if (prevId) play(prevId);
  };
  const seek = (s: number) => { const a = audio.current; if (a && Number.isFinite(s)) a.currentTime = Math.max(0, Math.min(s, a.duration || s)); };

  const onEnded = () => {
    if (sleepAt === 'end') { setSleepAt(null); return; }
    if (repeat === 'one') { seek(0); void audio.current?.play(); return; }
    if (nextId && nextId !== currentId) play(nextId);
  };
  const onPlay = () => {
    setPlaying(true);
    if (current && !counted.current.has(current.id)) {
      counted.current.add(current.id);
      void fetch(`/api/media/${current.id}/view`, { method: 'POST' }).catch(() => {});
    }
  };

  // ── sleep timer: fades out over the last 10 seconds, then pauses ─────────────
  useEffect(() => {
    if (typeof sleepAt !== 'number') return;
    const a = audio.current;
    const iv = setInterval(() => {
      const left = sleepAt - Date.now();
      if (!a) return;
      if (left <= 0) { a.pause(); a.volume = 1; setSleepAt(null); }
      else if (left < 10_000) a.volume = Math.max(0.05, left / 10_000);
    }, 250);
    return () => { clearInterval(iv); if (a) a.volume = 1; };
  }, [sleepAt]);
  const [, tick] = useState(0);
  useEffect(() => { if (typeof sleepAt !== 'number') return; const iv = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(iv); }, [sleepAt]);

  // ── lock screen ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!current || !('mediaSession' in navigator)) return;
    const cat = categories.find(c => c.id === current.categoryId);
    try {
      const art = current.coverUrl ? mediaThumbUrl(current.coverUrl, 640)! : '/zaeer/icon-512.png';
      navigator.mediaSession.metadata = new MediaMetadata({
        title: name(current), artist: t('زئير — مسلم ليدر', 'Zaeer — Moslim Leader'), album: cat ? catName(cat) : '',
        artwork: [{ src: new URL(art, location.origin).href, sizes: '512x512' }],
      });
      const h = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
      h('play', () => void audio.current?.play());
      h('pause', () => audio.current?.pause());
      h('nexttrack', nextId ? () => play(nextId) : null);
      h('previoustrack', () => goPrev());
      h('seekbackward', () => seek((audio.current?.currentTime ?? 0) - 10));
      h('seekforward', () => seek((audio.current?.currentTime ?? 0) + 10));
      h('seekto', d => { if (d.seekTime != null) seek(d.seekTime); });
    } catch { /* older browsers */ }
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // ── likes, share, install ──────────────────────────────────────────────────────
  const liked = (id: number) => likes.includes(id);
  const toggleLike = (id: number) => setLikes(l => { const next = l.includes(id) ? l.filter(x => x !== id) : [id, ...l]; write(LIKES, next); return next; });
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2200); };
  async function share(it: Item) {
    const url = `${location.origin}/zaeer?play=${it.id}`;
    try {
      if (navigator.share) { await navigator.share({ title: name(it), text: `${name(it)} — ${t('على زئير', 'on Zaeer')}`, url }); return; }
      await navigator.clipboard.writeText(url); flash(t('تم نسخ الرابط', 'Link copied'));
    } catch { /* cancelled */ }
  }

  const [installEvt, setInstallEvt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  const [standalone, setStandalone] = useState(true);
  const [ios, setIos] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  useEffect(() => {
    setStandalone(window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
    setIos(/iPhone|iPad|iPod/.test(navigator.userAgent));
    const h = (e: Event) => { e.preventDefault(); setInstallEvt(e as Event & { prompt: () => Promise<void> }); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);
  const canInstall = !standalone && (!!installEvt || ios);
  const install = async () => { if (installEvt) { await installEvt.prompt(); setInstallEvt(null); } else setIosHelp(true); };

  // ── views ──────────────────────────────────────────────────────────────────────
  const q = query.trim().toLowerCase();
  const results = q ? items.filter(i => i.title.toLowerCase().includes(q) || (i.titleEn ?? '').toLowerCase().includes(q) || (i.description ?? '').toLowerCase().includes(q)) : [];
  const go = (v: View) => { setView(v); document.getElementById('zaeer-scroll')?.scrollTo({ top: 0 }); };
  const featured = shelves[0]?.items[0] ?? items[0] ?? null;

  const cover = (it: Item, size: 160 | 320 | 640, className = '') => {
    const src = mediaThumbUrl(it.coverUrl ?? it.previewUrl, size);
    return src
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={src} alt="" loading="lazy" className={`object-cover bg-[#1c1c24] ${className}`} />
      : <span className={`flex items-center justify-center bg-gradient-to-br from-[#F5C518] to-[#b8860b] text-[#0b0b0f] ${className}`}><Icon name="audio" size={size === 160 ? 20 : 36} /></span>;
  };

  const row = (it: Item, list: number[], n?: number) => {
    const on = it.id === currentId;
    return (
      <li key={it.id}>
        <button type="button" onClick={() => play(it.id, list)} className={`w-full flex items-center gap-3 p-2 rounded-xl text-start transition ${on ? 'bg-white/10' : 'hover:bg-white/5 active:bg-white/10'}`}>
          {n != null && <span className={`w-5 text-center text-xs tabular-nums ${on ? 'text-[#F5C518]' : 'text-white/40'}`}>{on && playing ? <Icon name="audio" size={14} /> : n}</span>}
          {cover(it, 160, "w-12 h-12 rounded-lg shrink-0")}
          <span className="flex-1 min-w-0">
            <span className={`block text-sm font-bold truncate ${on ? 'text-[#F5C518]' : 'text-white'}`}>{name(it)}</span>
            <span className="block text-xs text-white/45 truncate">{it.category ? catName(it.category) : t('مسلم ليدر', 'Moslim Leader')}{formatDuration(it.durationSec) ? ` · ${formatDuration(it.durationSec)}` : ''}</span>
          </span>
          {liked(it.id) && <Icon name="heart" size={15} className="text-[#F5C518] shrink-0" />}
        </button>
      </li>
    );
  };

  const card = (it: Item, list: number[]) => (
    <button key={it.id} type="button" onClick={() => play(it.id, list)} className="w-36 shrink-0 text-start group snap-start">
      <span className="relative block">
        {cover(it, 320, "w-36 h-36 rounded-2xl")}
        <span className={`absolute bottom-2 end-2 w-10 h-10 rounded-full bg-[#F5C518] text-[#0b0b0f] flex items-center justify-center shadow-lg transition ${it.id === currentId && playing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-active:opacity-100'}`}>
          <Icon name={it.id === currentId && playing ? 'pause' : 'play'} size={18} />
        </span>
      </span>
      <span className="block mt-2 text-[13px] font-bold text-white leading-snug line-clamp-2">{name(it)}</span>
    </button>
  );

  let body: React.ReactNode;
  if (view.tab === 'category') {
    const shelf = shelves.find(s => s.cat.id === view.id);
    const list = shelf?.items ?? [];
    body = (
      <section>
        <button type="button" onClick={() => go({ tab: 'home' })} className="inline-flex items-center gap-1.5 text-sm text-white/60 mb-4"><Icon name="back" size={16} className="icon-dir-flip" />{t('رجوع', 'Back')}</button>
        <div className="flex items-end gap-4 mb-5">
          {list[0] && cover(list[0], 320, "w-28 h-28 rounded-2xl shadow-xl")}
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#F5C518]">{t('قائمة', 'Playlist')}</p>
            <h2 className="text-2xl font-black text-white leading-tight">{shelf ? catName(shelf.cat) : ''}</h2>
            <p className="text-xs text-white/50 mt-1">{list.length} {t('مادة', 'tracks')}</p>
          </div>
        </div>
        <div className="flex gap-2 mb-4">
          <button type="button" onClick={() => { if (list[0]) { setShuffle(false); play(list[0].id, list.map(i => i.id)); } }} className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#F5C518] text-[#0b0b0f] font-black text-sm"><Icon name="play" size={18} />{t('تشغيل', 'Play')}</button>
          <button type="button" onClick={() => { if (list.length) { setShuffle(true); play(list[Math.floor(Math.random() * list.length)].id, list.map(i => i.id)); } }} className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white/10 text-white font-bold text-sm"><Icon name="shuffle" size={18} />{t('عشوائي', 'Shuffle')}</button>
        </div>
        <ul className="space-y-1">{list.map((it, n) => row(it, list.map(i => i.id), n + 1))}</ul>
      </section>
    );
  } else if (view.tab === 'search') {
    body = (
      <section>
        <label className="relative block mb-5">
          <Icon name="search" size={18} className="absolute top-1/2 -translate-y-1/2 start-4 text-white/40 pointer-events-none" />
          <input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder={t('ابحث عن قصة أو نشيد…', 'Search stories and nasheeds…')}
            className="w-full h-12 rounded-full bg-white/10 text-white placeholder:text-white/40 ps-11 pe-4 text-sm outline-none focus:ring-2 focus:ring-[#F5C518]" />
        </label>
        {q ? (
          results.length ? <ul className="space-y-1">{results.map(it => row(it, results.map(i => i.id)))}</ul>
            : <p className="text-center text-white/40 py-12 text-sm">{t('لا نتائج', 'No results')}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {shelves.map((s, n) => (
              <button key={s.cat.id} type="button" onClick={() => go({ tab: 'category', id: s.cat.id })}
                className="relative h-24 rounded-2xl overflow-hidden text-start p-3 font-black text-white"
                style={{ background: ['#b8860b', '#3b3b98', '#1e824c', '#8e44ad', '#c0392b', '#16a085'][n % 6] }}>
                {catName(s.cat)}
                {cover(s.items[0], 160, "absolute -bottom-2 -end-3 w-16 h-16 rounded-lg rotate-[20deg] shadow-lg")}
              </button>
            ))}
          </div>
        )}
      </section>
    );
  } else if (view.tab === 'library') {
    const likedItems = likes.map(id => byId.get(id)).filter((x): x is Item => !!x);
    const recentItems = recent.map(id => byId.get(id)).filter((x): x is Item => !!x).slice(0, 15);
    body = (
      <section className="space-y-8">
        <div>
          <h2 className="text-lg font-black text-white mb-3 flex items-center gap-2"><Icon name="heart" size={18} className="text-[#F5C518]" />{t('أعجبتني', 'Liked')}</h2>
          {likedItems.length ? <ul className="space-y-1">{likedItems.map(it => row(it, likes))}</ul>
            : <p className="text-sm text-white/40">{t('اضغط القلب على أي مادة لتجدها هنا.', 'Tap the heart on anything to keep it here.')}</p>}
        </div>
        <div>
          <h2 className="text-lg font-black text-white mb-3">{t('استمعت مؤخراً', 'Recently played')}</h2>
          {recentItems.length ? <ul className="space-y-1">{recentItems.map(it => row(it, recentItems.map(i => i.id)))}</ul>
            : <p className="text-sm text-white/40">{t('لم تستمع لشيء بعد.', 'Nothing played yet.')}</p>}
        </div>
      </section>
    );
  } else {
    body = (
      <div className="space-y-8">
        {canInstall && (
          <button type="button" onClick={install} className="w-full flex items-center gap-3 p-3 rounded-2xl bg-gradient-to-l from-[#F5C518]/20 to-transparent border border-[#F5C518]/30 text-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/zaeer/icon-192.png" alt="" className="w-11 h-11 rounded-xl" />
            <span className="flex-1">
              <span className="block text-sm font-black text-white">{t('ثبّت زئير على موبايلك', 'Install Zaeer on your phone')}</span>
              <span className="block text-xs text-white/55">{t('يفتح كتطبيق، ويكمّل التشغيل والشاشة مقفولة', 'Opens like an app and keeps playing with the screen locked')}</span>
            </span>
            <Icon name="download" size={20} className="text-[#F5C518]" />
          </button>
        )}
        {featured && (
          <button type="button" onClick={() => play(featured.id, queueFor(featured))} className="relative w-full aspect-[16/9] rounded-3xl overflow-hidden text-start">
            {cover(featured, 640, "absolute inset-0 w-full h-full")}
            <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
            <span className="absolute bottom-0 inset-x-0 p-4 flex items-end justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-[11px] font-black text-[#F5C518]">{t('استمع الآن', 'Listen now')}</span>
                <span className="block text-xl font-black text-white leading-snug line-clamp-2">{name(featured)}</span>
              </span>
              <span className="w-14 h-14 rounded-full bg-[#F5C518] text-[#0b0b0f] flex items-center justify-center shrink-0 shadow-xl"><Icon name="play" size={26} /></span>
            </span>
          </button>
        )}
        {shelves.map(s => (
          <section key={s.cat.id}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-black text-white">{catName(s.cat)}</h2>
              <button type="button" onClick={() => go({ tab: 'category', id: s.cat.id })} className="text-xs font-bold text-white/55 hover:text-white">{t('عرض الكل', 'See all')}</button>
            </div>
            <div className="flex gap-3 overflow-x-auto snap-x pb-1 -mx-4 px-4 [scrollbar-width:none]">
              {s.items.map(it => card(it, s.items.map(i => i.id)))}
            </div>
          </section>
        ))}
        {newest.length > 0 && (
          <section>
            <h2 className="text-lg font-black text-white mb-3">{t('الأحدث', 'New')}</h2>
            <ul className="space-y-1">{newest.slice(0, 6).map(it => row(it, newest.map(i => i.id)))}</ul>
          </section>
        )}
        {!items.length && <p className="text-center text-white/40 py-20">{t('لا توجد صوتيات بعد — قريباً بإذن الله.', 'Nothing yet — coming soon.')}</p>}
      </div>
    );
  }

  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;
  const sleepLeft = typeof sleepAt === 'number' ? Math.max(0, Math.round((sleepAt - Date.now()) / 1000)) : null;

  return (
    <div className="fixed inset-0 z-[60] bg-[#0b0b0f] text-white flex flex-col" dir={isEn ? 'ltr' : 'rtl'} style={{ fontFamily: isEn ? 'Inter, sans-serif' : 'Cairo, sans-serif' }}>
      <audio
        ref={audio}
        src={current?.url}
        preload="metadata"
        onPlay={onPlay}
        onPause={() => setPlaying(false)}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onCanPlay={() => setLoading(false)}
        onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
        onDurationChange={e => { if (Number.isFinite(e.currentTarget.duration)) setDuration(e.currentTarget.duration); }}
        onEnded={onEnded}
      />

      {/* top bar */}
      <header className="shrink-0 flex items-center gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 bg-[#0b0b0f]/95 backdrop-blur border-b border-white/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/zaeer/icon-192.png" alt="" className="w-9 h-9 rounded-xl" />
        <div className="flex-1 leading-tight">
          <p className="text-lg font-black">{t('زئير', 'Zaeer')} <span className="text-[#F5C518] text-xs font-black tracking-widest">ZAEER</span></p>
          <p className="text-[11px] text-white/45">{t('صوتيات مسلم ليدر', 'Moslim Leader audio')}</p>
        </div>
        <a href="/" className="text-xs font-bold text-white/50 hover:text-white">{t('الموقع', 'Website')}</a>
      </header>

      <div id="zaeer-scroll" className="flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-3xl mx-auto px-4 pt-5" style={{ paddingBottom: current ? 160 : 90 }}>{body}</div>
      </div>

      {/* mini player */}
      {current && !full && (
        <div className="fixed inset-x-0 z-10 px-2" style={{ bottom: 'calc(64px + env(safe-area-inset-bottom))' }}>
          <div className="max-w-3xl mx-auto rounded-2xl bg-[#22222c] shadow-2xl overflow-hidden">
            <div className="flex items-center gap-3 p-2">
              <button type="button" onClick={() => setFull(true)} className="flex-1 min-w-0 flex items-center gap-3 text-start">
                {cover(current, 160, "w-11 h-11 rounded-lg shrink-0")}
                <span className="min-w-0">
                  <span className="block text-sm font-bold truncate">{name(current)}</span>
                  <span className="block text-xs text-white/45 truncate">{current.category ? catName(current.category) : t('مسلم ليدر', 'Moslim Leader')}</span>
                </span>
              </button>
              <button type="button" onClick={() => toggleLike(current.id)} aria-label={t('أعجبني', 'Like')} className={`p-2 ${liked(current.id) ? 'text-[#F5C518]' : 'text-white/60'}`}><Icon name="heart" size={20} /></button>
              <button type="button" onClick={toggle} aria-label={playing ? t('إيقاف مؤقت', 'Pause') : t('تشغيل', 'Play')} className="w-11 h-11 rounded-full bg-white text-[#0b0b0f] flex items-center justify-center">
                {loading && playing ? <Icon name="loader" size={20} spin /> : <Icon name={playing ? 'pause' : 'play'} size={20} />}
              </button>
            </div>
            <div className="h-0.5 bg-white/10" dir="ltr"><div className="h-full bg-[#F5C518]" style={{ width: `${pct}%` }} /></div>
          </div>
        </div>
      )}

      {/* bottom nav */}
      <nav className="shrink-0 fixed bottom-0 inset-x-0 z-10 bg-[#0b0b0f]/95 backdrop-blur border-t border-white/5" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="max-w-3xl mx-auto grid grid-cols-3 h-16">
          {([['home', 'home', t('الرئيسية', 'Home')], ['search', 'search', t('بحث', 'Search')], ['library', 'heart', t('مكتبتي', 'Library')]] as const).map(([tab, icon, label]) => {
            const on = view.tab === tab || (tab === 'home' && view.tab === 'category');
            return (
              <button key={tab} type="button" onClick={() => go({ tab })} className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold ${on ? 'text-[#F5C518]' : 'text-white/50'}`}>
                <Icon name={icon} size={22} />{label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* full player */}
      {current && full && (
        <div className="fixed inset-0 z-20 flex flex-col bg-gradient-to-b from-[#2a2410] via-[#121217] to-[#0b0b0f]">
          <div className="flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
            <button type="button" onClick={() => setFull(false)} aria-label={t('تصغير', 'Minimise')} className="p-2 -m-2 text-white/80"><Icon name="down" size={26} /></button>
            <p className="text-xs font-bold text-white/60 truncate px-3">{current.category ? catName(current.category) : t('زئير', 'Zaeer')}</p>
            <button type="button" onClick={() => void share(current)} aria-label={t('مشاركة', 'Share')} className="p-2 -m-2 text-white/80"><Icon name="share" size={22} /></button>
          </div>
          <div className="flex-1 min-h-0 flex flex-col justify-center max-w-md w-full mx-auto px-6">
            {cover(current, 640, "w-full aspect-square rounded-3xl shadow-2xl")}
            <div className="flex items-start gap-3 mt-6">
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-black leading-snug line-clamp-2">{name(current)}</h2>
                <p className="text-sm text-white/50 mt-0.5">{t('مسلم ليدر', 'Moslim Leader')}</p>
              </div>
              <button type="button" onClick={() => toggleLike(current.id)} aria-label={t('أعجبني', 'Like')} className={`p-2 ${liked(current.id) ? 'text-[#F5C518]' : 'text-white/60'}`}><Icon name="heart" size={26} /></button>
            </div>
            <Wave item={current} time={time} duration={duration} onSeek={seek} />
            <div className="flex justify-between text-[11px] text-white/45 tabular-nums mt-1" dir="ltr">
              <span>{formatDuration(Math.floor(time)) || '0:00'}</span><span>{formatDuration(Math.floor(duration)) || ''}</span>
            </div>
            <div className="flex items-center justify-between mt-4" dir="ltr">
              <button type="button" onClick={() => setShuffle(s => !s)} aria-pressed={shuffle} aria-label={t('عشوائي', 'Shuffle')} className={`p-2 ${shuffle ? 'text-[#F5C518]' : 'text-white/50'}`}><Icon name="shuffle" size={22} /></button>
              <button type="button" onClick={goPrev} aria-label={t('السابق', 'Previous')} className="p-2 text-white"><Skip back /></button>
              <button type="button" onClick={toggle} aria-label={playing ? t('إيقاف مؤقت', 'Pause') : t('تشغيل', 'Play')} className="w-[72px] h-[72px] rounded-full bg-[#F5C518] text-[#0b0b0f] flex items-center justify-center shadow-xl">
                {loading && playing ? <Icon name="loader" size={30} spin /> : <Icon name={playing ? 'pause' : 'play'} size={32} />}
              </button>
              <button type="button" onClick={goNext} disabled={!nextId} aria-label={t('التالي', 'Next')} className="p-2 text-white disabled:opacity-30"><Skip /></button>
              <button type="button" onClick={() => setRepeat(r => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))} aria-label={t('تكرار', 'Repeat')} className={`relative p-2 ${repeat === 'off' ? 'text-white/50' : 'text-[#F5C518]'}`}>
                <Icon name="undo" size={22} />{repeat === 'one' && <span className="absolute top-0.5 end-0.5 text-[9px] font-black">1</span>}
              </button>
            </div>
            <div className="flex items-center justify-center gap-6 mt-5 pb-[max(16px,env(safe-area-inset-bottom))]">
              <button type="button" onClick={() => setSheet('sleep')} className={`inline-flex items-center gap-1.5 text-xs font-bold ${sleepAt ? 'text-[#F5C518]' : 'text-white/55'}`}>
                <Icon name="moon" size={18} />
                {sleepAt === 'end' ? t('بعد هذه المادة', 'End of track') : sleepLeft != null ? `${Math.floor(sleepLeft / 60)}:${String(sleepLeft % 60).padStart(2, '0')}` : t('مؤقّت النوم', 'Sleep timer')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* sleep sheet */}
      {sheet === 'sleep' && (
        <div className="fixed inset-0 z-30 bg-black/60 flex items-end" onClick={() => setSheet(null)}>
          <div className="w-full max-w-md mx-auto bg-[#1c1c24] rounded-t-3xl p-4 pb-[max(16px,env(safe-area-inset-bottom))]" onClick={e => e.stopPropagation()}>
            <p className="text-center font-black mb-3">{t('مؤقّت النوم', 'Sleep timer')}</p>
            {([[15, t('١٥ دقيقة', '15 min')], [30, t('٣٠ دقيقة', '30 min')], [45, t('٤٥ دقيقة', '45 min')], [60, t('ساعة', '1 hour')]] as const).map(([m, label]) => (
              <button key={m} type="button" onClick={() => { setSleepAt(Date.now() + m * 60_000); setSheet(null); }} className="w-full py-3 text-start px-3 rounded-xl hover:bg-white/5 font-bold">{label}</button>
            ))}
            <button type="button" onClick={() => { setSleepAt('end'); setSheet(null); }} className="w-full py-3 text-start px-3 rounded-xl hover:bg-white/5 font-bold">{t('بعد انتهاء هذه المادة', 'At the end of this track')}</button>
            {sleepAt && <button type="button" onClick={() => { setSleepAt(null); setSheet(null); }} className="w-full py-3 text-start px-3 rounded-xl hover:bg-white/5 font-bold text-red-400">{t('إلغاء المؤقّت', 'Turn off')}</button>}
          </div>
        </div>
      )}

      {/* iOS install help */}
      {iosHelp && (
        <div className="fixed inset-0 z-30 bg-black/70 flex items-end" onClick={() => setIosHelp(false)}>
          <div className="w-full max-w-md mx-auto bg-[#1c1c24] rounded-t-3xl p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-sm leading-relaxed" onClick={e => e.stopPropagation()}>
            <p className="font-black text-base mb-3">{t('تثبيت زئير على الآيفون', 'Install Zaeer on iPhone')}</p>
            <ol className="list-decimal ps-5 space-y-2 text-white/80">
              <li>{t('افتح الصفحة في Safari.', 'Open this page in Safari.')}</li>
              <li>{t('اضغط زر المشاركة (المربع والسهم) أسفل الشاشة.', 'Tap the Share button (square with an arrow).')}</li>
              <li>{t('اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».', 'Choose “Add to Home Screen”, then “Add”.')}</li>
            </ol>
            <button type="button" onClick={() => setIosHelp(false)} className="mt-4 w-full h-11 rounded-full bg-[#F5C518] text-[#0b0b0f] font-black">{t('تمام', 'OK')}</button>
          </div>
        </div>
      )}

      {toast && <div className="fixed top-6 inset-x-0 z-40 flex justify-center pointer-events-none"><span className="bg-white text-[#0b0b0f] text-sm font-bold px-4 py-2 rounded-full shadow-xl">{toast}</span></div>}
    </div>
  );
}

/** The track's real loudness as the seek bar — left→right in both languages. */
function Wave({ item, time, duration, onSeek }: { item: Item; time: number; duration: number; onSeek: (s: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const N = 60;
  const bars = useMemo(() => {
    const w = item.waveform;
    if (w && w.length) return Array.from({ length: N }, (_, i) => Math.max(...w.slice(Math.floor((i / N) * w.length), Math.max(Math.floor((i / N) * w.length) + 1, Math.floor(((i + 1) / N) * w.length)))) || 10);
    return Array.from({ length: N }, (_, i) => 30 + ((i * 37) % 40));
  }, [item.waveform]);
  const at = (x: number) => { const r = ref.current!.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)) * duration; };
  const p = duration ? time / duration : 0;
  return (
    <div
      ref={ref}
      dir="ltr"
      role="slider"
      tabIndex={0}
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(time)}
      onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); onSeek(at(e.clientX)); }}
      onPointerMove={e => { if (e.buttons) onSeek(at(e.clientX)); }}
      onKeyDown={e => { if (e.key === 'ArrowRight') onSeek(time + 5); if (e.key === 'ArrowLeft') onSeek(time - 5); }}
      className="mt-5 h-14 flex items-center gap-[2px] cursor-pointer touch-none select-none"
    >
      {bars.map((h, i) => (
        <span key={i} className={`flex-1 rounded-full ${i / N < p ? 'bg-[#F5C518]' : 'bg-white/25'}`} style={{ height: `${Math.max(8, h)}%` }} />
      ))}
    </div>
  );
}

/** Media skip icons. Not the site's arrows: those mirror in RTL, and a player's
 *  previous/next keep the LTR convention in Arabic apps too (the row is dir="ltr"). */
function Skip({ back = false }: { back?: boolean }) {
  return (
    <svg width={30} height={30} viewBox="0 0 24 24" fill="currentColor" aria-hidden style={back ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 5.5v13a1 1 0 0 0 1.53.85l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 5 5.5Z" />
      <rect x="17.5" y="5" width="2.5" height="14" rx="1" />
    </svg>
  );
}
