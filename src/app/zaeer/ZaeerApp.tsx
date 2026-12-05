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
 * a closed app lives in localStorage: the track and the second it stopped at, a position
 * per long track («أكمل الاستماع»), likes, recent plays, speed and the last sleep timer.
 *
 * Performance rule: the CURRENT SECOND is never state of this component. Everything that
 * moves with the clock (seek bar, times, mini progress, preloading the next track) is a
 * small child that listens to the <audio> element itself — otherwise every `timeupdate`
 * (4×/s) re-renders every shelf and every cover.
 *
 * Android's back button closes the top layer (full player, a sheet, a playlist) instead of
 * leaving the app: each layer pushes a history entry and `popstate` closes it.
 */

type Item = PublicMediaItem;
type View = { tab: 'home' | 'search' | 'library' } | { tab: 'category'; id: number };
type Repeat = 'off' | 'all' | 'one';
type Sheet = 'sleep' | 'queue' | 'ios' | null;

const STORE = 'zaeer-state';
const LIKES = 'zaeer-likes';
const RECENT = 'zaeer-recent';
const POS = 'zaeer-pos';          // { [id]: second } for tracks ≥ 2 min
const SLEEP_LAST = 'zaeer-sleep'; // minutes of the last timer chosen
const LONG = 120;                 // a track this long remembers where it stopped
const RATES = [0.75, 1, 1.25, 1.5] as const;

const read = <T,>(k: string, fallback: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

/** Arabic-aware search key: hamzas and madda → ا, ة → ه, ى → ي, no tashkeel or tatweel. */
function norm(s: string | null | undefined): string {
  return (s ?? '').toLowerCase().normalize('NFKD')
    .replace(/[̀-ͯؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ').trim();
}

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* in-app browsers refuse */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}

/** A fresh random seed — a stored one makes «عشوائي» the same order every time. */
const newSeed = () => Math.floor(Math.random() * 233280) + 1;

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
  const searchIndex = useMemo(() => items.map(i => ({
    id: i.id,
    key: norm([i.title, i.titleEn, i.description, i.category?.name, i.category?.nameEn].filter(Boolean).join(' ')),
  })), [items]);

  const [view, setView] = useState<View>({ tab: 'home' });
  const [query, setQuery] = useState('');
  const [queue, setQueue] = useState<number[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [seed, setSeed] = useState(1);
  const [repeat, setRepeat] = useState<Repeat>('all');
  const [rate, setRate] = useState<number>(1);
  const [full, setFull] = useState(false);
  const [likes, setLikes] = useState<number[]>([]);
  const [recent, setRecent] = useState<number[]>([]);
  const [positions, setPositions] = useState<Record<number, number>>({});
  const [sleepAt, setSleepAt] = useState<number | 'end' | null>(null);
  const [lastSleep, setLastSleep] = useState<number | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState('');
  const [el, setEl] = useState<HTMLAudioElement | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const audioRef = useCallback((n: HTMLAudioElement | null) => { audio.current = n; setEl(n); }, []);
  const resumeAt = useRef(0);      // a seek still waiting for the file's metadata
  const autoStart = useRef(false);
  const counted = useRef(new Set<number>());
  const currentIdRef = useRef<number | null>(null);
  currentIdRef.current = currentId;

  const current = currentId ? byId.get(currentId) ?? null : null;

  // ── layers and the back button ─────────────────────────────────────────────────
  const layers = useRef<(() => void)[]>([]);
  const pushLayer = useCallback((close: () => void) => {
    layers.current.push(close);
    history.pushState({ ...(history.state ?? {}), zaeer: layers.current.length }, '');
  }, []);
  /** Close the top layer — through history, so the entry it pushed goes too. */
  const popLayer = useCallback(() => { if (layers.current.length) history.back(); }, []);
  const dropLayers = useCallback(() => {
    const n = layers.current.length;
    if (!n) return;
    layers.current.forEach(close => close());
    layers.current = [];
    history.go(-n);
  }, []);
  useEffect(() => {
    const onPop = () => { const close = layers.current.pop(); close?.(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && layers.current.length) history.back(); };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('keydown', onKey); };
  }, []);
  const openFull = () => { setFull(true); pushLayer(() => setFull(false)); };
  const openSheet = (s: Exclude<Sheet, null>) => { setSheet(s); pushLayer(() => setSheet(null)); };
  const scrollTop = () => document.getElementById('zaeer-scroll')?.scrollTo({ top: 0 });
  const goTab = (tab: 'home' | 'search' | 'library') => { dropLayers(); setView({ tab }); scrollTop(); };
  const openCategory = (id: number) => {
    const back = view;
    setView({ tab: 'category', id }); scrollTop();
    pushLayer(() => { setView(back); scrollTop(); });
  };

  // ── restore what the listener left ─────────────────────────────────────────────
  useEffect(() => {
    setLikes(read<number[]>(LIKES, []).filter(id => byId.has(id)));
    setRecent(read<number[]>(RECENT, []).filter(id => byId.has(id)));
    setPositions(read<Record<number, number>>(POS, {}));
    setLastSleep(read<number | null>(SLEEP_LAST, null));
    const s = read<{ id?: number; t?: number; queue?: number[]; shuffle?: boolean; seed?: number; repeat?: Repeat; rate?: number }>(STORE, {});
    if (s.shuffle) setShuffle(true);
    setSeed(s.seed || newSeed());
    if (s.repeat) setRepeat(s.repeat);
    if (s.rate && (RATES as readonly number[]).includes(s.rate)) setRate(s.rate);
    // A shared link (?play=<id>) wins over the last session — then leaves the address,
    // or every later reload would jump back to it.
    const url = new URL(location.href);
    const shared = Number(url.searchParams.get('play'));
    if (url.searchParams.has('play') || url.searchParams.has('source')) {
      url.searchParams.delete('play'); url.searchParams.delete('source');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    if (shared && byId.has(shared)) {
      setQueue(queueFor(byId.get(shared)!)); setCurrentId(shared);
      setFull(true); pushLayer(() => setFull(false));
    } else if (s.id && byId.has(s.id)) {
      const q = (s.queue ?? []).filter(id => byId.has(id));
      setQueue(q.length ? q : [s.id]);
      setCurrentId(s.id); resumeAt.current = s.t ?? 0;
    }
    // A fixed worker must reach installed phones that never navigate: ask for it.
    if ('serviceWorker' in navigator) {
      let last = 0;
      const check = (reg: ServiceWorkerRegistration) => { if (Date.now() - last > 60_000) { last = Date.now(); void reg.update().catch(() => {}); } };
      navigator.serviceWorker.register('/zaeer-sw.js', { scope: '/zaeer' }).then(reg => {
        check(reg);
        const onVis = () => { if (document.visibilityState === 'visible') check(reg); };
        document.addEventListener('visibilitychange', onVis);
      }).catch(() => {});
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** The list a track plays through: its shelf, or the loose items, in the admin's order. */
  function queueFor(it: Item): number[] {
    const list = it.categoryId ? items.filter(i => i.categoryId === it.categoryId) : loose;
    return list.map(i => i.id);
  }

  // ── remembering the place ──────────────────────────────────────────────────────
  const settings = useRef({ queue, shuffle, seed, repeat, rate });
  settings.current = { queue, shuffle, seed, repeat, rate };
  const save = useCallback(() => {
    const a = audio.current; const id = currentIdRef.current;
    if (!a || !id) return;
    // A seek still waiting for metadata IS the position: the element reads 0 until it lands.
    const sec = Math.floor(resumeAt.current || a.currentTime || 0);
    write(STORE, { id, t: sec, ...settings.current });
    const dur = (Number.isFinite(a.duration) && a.duration) || byId.get(id)?.durationSec || 0;
    if (dur >= LONG) {
      const pos = read<Record<number, number>>(POS, {});
      if (sec > 15 && sec < dur - 15) pos[id] = sec; else delete pos[id];
      const keys = Object.keys(pos);
      if (keys.length > 60) keys.slice(0, keys.length - 60).forEach(k => delete pos[Number(k)]);
      write(POS, pos);
    }
  }, [byId]);
  useEffect(() => {
    if (!currentId) return;
    const iv = setInterval(() => { if (audio.current && !audio.current.paused) save(); }, 5000);
    const onVis = () => { if (document.visibilityState === 'hidden') save(); };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(iv); window.removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', onVis); };
  }, [currentId, save]);
  useEffect(() => { if (currentId) save(); }, [currentId, queue, shuffle, seed, repeat, rate, save]);

  const play = useCallback((id: number, list?: number[]) => {
    if (list) setQueue(list);
    const a = audio.current;
    if (id === currentIdRef.current) { void a?.play().catch(() => {}); return; }
    save(); // the track being left keeps its place
    resumeAt.current = read<Record<number, number>>(POS, {})[id] ?? 0;
    autoStart.current = true;
    setCurrentId(id);
  }, [save]);

  // New source: start it (when asked), and seek to where it was left once the file is known.
  useEffect(() => {
    const a = audio.current;
    if (!a || !current) return;
    a.defaultPlaybackRate = rate; a.playbackRate = rate;
    const onMeta = () => {
      const r = resumeAt.current;
      if (r && r < a.duration - 3) a.currentTime = r;
      resumeAt.current = 0;
    };
    // A cached file can be known before this effect runs (effects flush after paint).
    if (a.readyState >= 1) onMeta(); else a.addEventListener('loadedmetadata', onMeta, { once: true });
    if (autoStart.current) { autoStart.current = false; void a.play().catch(() => {}); }
    return () => a.removeEventListener('loadedmetadata', onMeta);
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const a = audio.current; if (a) { a.defaultPlaybackRate = rate; a.playbackRate = rate; } }, [rate]);

  const order = useMemo(() => {
    if (!shuffle || !currentId) return queue;
    // The current track first, the rest in this session's random order. Not recomputed
    // when the track changes, or «التالي» would reshuffle on every step.
    const rest = queue.filter(id => id !== currentId);
    let s = seed;
    for (let i = rest.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [currentId, ...rest];
  }, [queue, shuffle, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const pos = currentId ? order.indexOf(currentId) : -1;
  const nextId = pos >= 0 ? (order[pos + 1] ?? (repeat === 'all' ? order[0] : null)) : null;
  const prevId = pos > 0 ? order[pos - 1] : (repeat === 'all' && order.length ? order[order.length - 1] : null);
  const upNext = pos >= 0 ? [...order.slice(pos + 1), ...(repeat === 'all' ? order.slice(0, pos) : [])] : [];

  const seek = useCallback((s: number) => {
    const a = audio.current;
    if (a && Number.isFinite(s)) a.currentTime = Math.max(0, Math.min(s, Number.isFinite(a.duration) ? a.duration - 0.25 : s));
  }, []);
  const toggle = () => { const a = audio.current; if (!a) return; if (a.paused) void a.play().catch(() => {}); else a.pause(); };
  const restart = () => { seek(0); void audio.current?.play().catch(() => {}); };
  const goNext = () => { if (!nextId) return; if (nextId === currentId) restart(); else play(nextId); };
  const goPrev = () => {
    const a = audio.current;
    if (a && a.currentTime > 4) { a.currentTime = 0; return; } // the usual rule: first press restarts
    if (!prevId || prevId === currentId) { restart(); return; }
    play(prevId);
  };
  const jump = (d: number) => seek((audio.current?.currentTime ?? 0) + d);

  const onEnded = () => {
    if (currentId) { // finished: nothing left to resume
      const p = read<Record<number, number>>(POS, {});
      if (p[currentId] != null) { delete p[currentId]; write(POS, p); setPositions(p); }
    }
    if (sleepAt === 'end') { setSleepAt(null); return; }
    if (repeat === 'one') { restart(); return; }
    if (!nextId) return;
    if (nextId === currentId) restart(); // «تكرار الكل» on a one-track list
    else play(nextId);
  };
  const onPlay = () => {
    setPlaying(true);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
    if (!current) return;
    // «استمعت مؤخراً» means played — not «was restored paused when the app opened».
    setRecent(r => {
      if (r[0] === current.id) return r;
      const next = [current.id, ...r.filter(x => x !== current.id)].slice(0, 30);
      write(RECENT, next); return next;
    });
    if (!counted.current.has(current.id)) {
      counted.current.add(current.id);
      void fetch(`/api/media/${current.id}/view`, { method: 'POST', signal: AbortSignal.timeout(10_000) }).catch(() => {});
    }
  };
  const onPause = () => {
    setPlaying(false);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    save(); setPositions(read(POS, {}));
  };

  // ── sleep timer: fades out over the last 10 seconds, then pauses ─────────────
  useEffect(() => {
    if (typeof sleepAt !== 'number') return;
    const a = audio.current;
    const iv = setInterval(() => {
      const left = sleepAt - Date.now();
      if (!a) return;
      // iOS ignores `volume` (read-only there): the fade is skipped, the pause still happens.
      if (left <= 0) { a.pause(); a.volume = 1; setSleepAt(null); }
      else if (left < 10_000) a.volume = Math.max(0.05, left / 10_000);
    }, 250);
    return () => { clearInterval(iv); if (a) a.volume = 1; };
  }, [sleepAt]);
  const startSleep = (m: number) => { setSleepAt(Date.now() + m * 60_000); setLastSleep(m); write(SLEEP_LAST, m); popLayer(); };

  // ── lock screen ────────────────────────────────────────────────────────────────
  const act = useRef({ next: goNext, prev: goPrev, seek, jump });
  act.current = { next: goNext, prev: goPrev, seek, jump };
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => { try { navigator.mediaSession.setActionHandler(a, h); } catch { /* unsupported action */ } };
    set('play', () => void audio.current?.play());
    set('pause', () => audio.current?.pause());
    set('nexttrack', () => act.current.next());
    set('previoustrack', () => act.current.prev());
    set('seekbackward', d => act.current.jump(-(d.seekOffset ?? 15)));
    set('seekforward', d => act.current.jump(d.seekOffset ?? 15));
    set('seekto', d => { if (d.seekTime != null) act.current.seek(d.seekTime); });
  }, []);
  useEffect(() => {
    if (!current || !('mediaSession' in navigator)) return;
    const cat = categories.find(c => c.id === current.categoryId);
    try {
      const art = current.coverUrl ? mediaThumbUrl(current.coverUrl, 640)! : '/zaeer/icon-512.png';
      navigator.mediaSession.metadata = new MediaMetadata({
        title: name(current), artist: t('زئير — مسلم ليدر', 'Zaeer — Moslim Leader'), album: cat ? catName(cat) : '',
        artwork: [{ src: new URL(art, location.origin).href, sizes: '512x512' }],
      });
    } catch { /* older browsers */ }
  }, [current, isEn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const a = el;
    if (!a || !('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    const upd = () => {
      try {
        if (Number.isFinite(a.duration) && a.duration > 0) navigator.mediaSession.setPositionState({ duration: a.duration, playbackRate: a.playbackRate, position: Math.min(a.currentTime, a.duration) });
      } catch { /* invalid state while loading */ }
    };
    const evs = ['durationchange', 'ratechange', 'seeked', 'play', 'pause', 'loadedmetadata'];
    evs.forEach(e => a.addEventListener(e, upd));
    return () => evs.forEach(e => a.removeEventListener(e, upd));
  }, [el]);

  // ── likes, share, install ──────────────────────────────────────────────────────
  const liked = (id: number) => likes.includes(id);
  const toggleLike = (id: number) => setLikes(l => { const next = l.includes(id) ? l.filter(x => x !== id) : [id, ...l]; write(LIKES, next); return next; });
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2200); };
  async function share(it: Item) {
    const url = `${location.origin}${isEn ? '/en' : ''}/zaeer?play=${it.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: name(it), text: `${name(it)} — ${t('على زئير', 'on Zaeer')}`, url }); return; }
      catch (e) { if ((e as Error)?.name === 'AbortError') return; /* refused: fall back to copying */ }
    }
    flash(await copyText(url) ? t('تم نسخ الرابط', 'Link copied') : url);
  }

  const [installEvt, setInstallEvt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  const [standalone, setStandalone] = useState(true);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setStandalone(window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
    setIos(/iPhone|iPad|iPod/.test(navigator.userAgent));
    const h = (e: Event) => { e.preventDefault(); setInstallEvt(e as Event & { prompt: () => Promise<void> }); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);
  const canInstall = !standalone && (!!installEvt || ios);
  const install = async () => { if (installEvt) { await installEvt.prompt(); setInstallEvt(null); } else openSheet('ios'); };

  // ── views ──────────────────────────────────────────────────────────────────────
  const q = norm(query);
  const results = useMemo(() => (q ? searchIndex.filter(s => s.key.includes(q)).map(s => byId.get(s.id)!) : []), [q, searchIndex, byId]);
  const featured = shelves[0]?.items[0] ?? items[0] ?? null;
  const subtitle = (it: Item) => `${it.category ? catName(it.category) : t('مسلم ليدر', 'Moslim Leader')}${formatDuration(it.durationSec) ? ` · ${formatDuration(it.durationSec)}` : ''}`;

  const cover = (it: Item, size: 160 | 320 | 640, className = '') => {
    const src = mediaThumbUrl(it.coverUrl ?? it.previewUrl, size);
    return src
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={src} alt="" loading="lazy" className={`object-cover bg-[#1c1c24] ${className}`} />
      : <span className={`flex items-center justify-center bg-gradient-to-br from-[#F5C518] to-[#b8860b] text-[#0b0b0f] ${className}`}><Icon name="audio" size={size === 160 ? 20 : 36} /></span>;
  };

  const row = (it: Item, list: number[], n?: number, onPick?: () => void) => {
    const on = it.id === currentId;
    return (
      <li key={it.id}>
        <button type="button" onClick={() => { play(it.id, list); onPick?.(); }} aria-current={on ? 'true' : undefined}
          className={`w-full flex items-center gap-3 p-2 rounded-xl text-start transition ${on ? 'bg-white/10' : 'hover:bg-white/5 active:bg-white/10'}`}>
          {n != null && <span className={`w-5 text-center text-xs tabular-nums ${on ? 'text-[#F5C518]' : 'text-white/40'}`}>{on && playing ? <Icon name="audio" size={14} /> : n}</span>}
          {cover(it, 160, 'w-12 h-12 rounded-lg shrink-0')}
          <span className="flex-1 min-w-0">
            <span className={`block text-sm font-bold truncate ${on ? 'text-[#F5C518]' : 'text-white'}`}>{name(it)}</span>
            <span className="block text-xs text-white/45 truncate">{subtitle(it)}</span>
          </span>
          {liked(it.id) && <Icon name="heart" size={15} className="text-[#F5C518] shrink-0" aria-label={t('أعجبتني', 'Liked')} />}
        </button>
      </li>
    );
  };

  const card = (it: Item, list: number[]) => (
    <button key={it.id} type="button" onClick={() => play(it.id, list)} className="w-36 shrink-0 text-start group snap-start">
      <span className="relative block">
        {cover(it, 320, 'w-36 h-36 rounded-2xl')}
        <span className={`absolute bottom-2 end-2 w-10 h-10 rounded-full bg-[#F5C518] text-[#0b0b0f] flex items-center justify-center shadow-lg transition ${it.id === currentId && playing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-active:opacity-100 group-focus-visible:opacity-100'}`} aria-hidden>
          <Icon name={it.id === currentId && playing ? 'pause' : 'play'} size={18} />
        </span>
      </span>
      <span className="block mt-2 text-[13px] font-bold text-white leading-snug line-clamp-2">{name(it)}</span>
    </button>
  );

  // «أكمل الاستماع»: long tracks left part-way, most recently played first.
  const resumable = useMemo(() => recent.filter(id => positions[id] != null && byId.has(id)).slice(0, 6), [recent, positions, byId]);

  let body: React.ReactNode;
  if (view.tab === 'category') {
    const shelf = shelves.find(s => s.cat.id === view.id);
    const list = shelf?.items ?? [];
    const ids = list.map(i => i.id);
    body = (
      <section>
        <button type="button" onClick={popLayer} className="inline-flex items-center gap-1.5 text-sm text-white/60 mb-4"><Icon name="back" size={16} className="icon-dir-flip" />{t('رجوع', 'Back')}</button>
        <div className="flex items-end gap-4 mb-5">
          {list[0] && cover(list[0], 320, 'w-28 h-28 rounded-2xl shadow-xl')}
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#F5C518]">{t('قائمة', 'Playlist')}</p>
            <h2 className="text-2xl font-black text-white leading-tight">{shelf ? catName(shelf.cat) : ''}</h2>
            <p className="text-xs text-white/50 mt-1">{list.length} {t('مادة', 'tracks')}</p>
          </div>
        </div>
        <div className="flex gap-2 mb-4">
          <button type="button" onClick={() => { if (list[0]) { setShuffle(false); play(list[0].id, ids); } }} className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#F5C518] text-[#0b0b0f] font-black text-sm"><Icon name="play" size={18} />{t('تشغيل', 'Play')}</button>
          <button type="button" onClick={() => { if (list.length) { setShuffle(true); setSeed(newSeed()); play(list[Math.floor(Math.random() * list.length)].id, ids); } }} className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white/10 text-white font-bold text-sm"><Icon name="shuffle" size={18} />{t('عشوائي', 'Shuffle')}</button>
        </div>
        <ul className="space-y-1">{list.map((it, n) => row(it, ids, n + 1))}</ul>
      </section>
    );
  } else if (view.tab === 'search') {
    body = (
      <section>
        <label className="relative block mb-5">
          <span className="sr-only">{t('بحث', 'Search')}</span>
          <Icon name="search" size={18} className="absolute top-1/2 -translate-y-1/2 start-4 text-white/40 pointer-events-none" />
          <input type="search" autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder={t('ابحث عن قصة أو نشيد…', 'Search stories and nasheeds…')}
            enterKeyHint="search" className="w-full h-12 rounded-full bg-white/10 text-white placeholder:text-white/40 ps-11 pe-4 text-sm outline-none focus:ring-2 focus:ring-[#F5C518]" />
        </label>
        {q ? (
          results.length ? <ul className="space-y-1">{results.map(it => row(it, results.map(i => i.id)))}</ul>
            : <p className="text-center text-white/40 py-12 text-sm" role="status">{t('لا نتائج', 'No results')}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {shelves.map((s, n) => (
              <button key={s.cat.id} type="button" onClick={() => openCategory(s.cat.id)}
                className="relative h-24 rounded-2xl overflow-hidden text-start p-3 font-black text-white"
                style={{ background: ['#b8860b', '#3b3b98', '#1e824c', '#8e44ad', '#c0392b', '#16a085'][n % 6] }}>
                {catName(s.cat)}
                {cover(s.items[0], 160, 'absolute -bottom-2 -end-3 w-16 h-16 rounded-lg rotate-[20deg] shadow-lg')}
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
          <button type="button" onClick={install} className={`w-full flex items-center gap-3 p-3 rounded-2xl ${isEn ? 'bg-gradient-to-r' : 'bg-gradient-to-l'} from-[#F5C518]/20 to-transparent border border-[#F5C518]/30 text-start`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/zaeer/icon-192.png" alt="" className="w-11 h-11 rounded-xl" />
            <span className="flex-1">
              <span className="block text-sm font-black text-white">{t('ثبّت زئير على موبايلك', 'Install Zaeer on your phone')}</span>
              <span className="block text-xs text-white/55">{t('يفتح كتطبيق، ويكمّل التشغيل والشاشة مقفولة', 'Opens like an app and keeps playing with the screen locked')}</span>
            </span>
            <Icon name="download" size={20} className="text-[#F5C518]" />
          </button>
        )}
        {resumable.length > 0 && (
          <section>
            <h2 className="text-lg font-black text-white mb-3">{t('أكمل الاستماع', 'Continue listening')}</h2>
            <div className="flex gap-3 overflow-x-auto snap-x pb-1 -mx-4 px-4 [scrollbar-width:none]">
              {resumable.map(id => {
                const it = byId.get(id)!;
                const done = it.durationSec ? Math.min(100, (positions[id] / it.durationSec) * 100) : 0;
                const left = it.durationSec ? Math.max(0, it.durationSec - positions[id]) : 0;
                return (
                  <button key={id} type="button" onClick={() => play(id, queueFor(it))} className="w-60 shrink-0 snap-start flex items-center gap-3 p-2 rounded-2xl bg-white/[0.06] text-start">
                    {cover(it, 160, 'w-14 h-14 rounded-xl shrink-0')}
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-bold text-white truncate">{name(it)}</span>
                      <span className="block text-[11px] text-white/45">{left ? `${t('متبقٍ', 'left')} ${formatDuration(Math.round(left))}` : ''}</span>
                      <span className="block mt-1.5 h-1 rounded-full bg-white/15 overflow-hidden" dir="ltr"><span className="block h-full bg-[#F5C518]" style={{ width: `${done}%` }} /></span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {featured && (
          <button type="button" onClick={() => play(featured.id, queueFor(featured))} className="relative w-full aspect-[16/9] rounded-3xl overflow-hidden text-start">
            {cover(featured, 640, 'absolute inset-0 w-full h-full')}
            <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
            <span className="absolute bottom-0 inset-x-0 p-4 flex items-end justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-[11px] font-black text-[#F5C518]">{t('استمع الآن', 'Listen now')}</span>
                <span className="block text-xl font-black text-white leading-snug line-clamp-2">{name(featured)}</span>
              </span>
              <span className="w-14 h-14 rounded-full bg-[#F5C518] text-[#0b0b0f] flex items-center justify-center shrink-0 shadow-xl" aria-hidden><Icon name="play" size={26} /></span>
            </span>
          </button>
        )}
        {shelves.map(s => (
          <section key={s.cat.id}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-black text-white">{catName(s.cat)}</h2>
              <button type="button" onClick={() => openCategory(s.cat.id)} className="text-xs font-bold text-white/55 hover:text-white">{t('عرض الكل', 'See all')}</button>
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

  const repeatLabel = repeat === 'off' ? t('التكرار: متوقف', 'Repeat: off') : repeat === 'all' ? t('التكرار: القائمة كلها', 'Repeat: all') : t('التكرار: هذه المادة', 'Repeat: this track');
  const nextItem = nextId && nextId !== currentId ? byId.get(nextId) ?? null : null;
  const fallbackDur = current?.durationSec ?? 0;

  return (
    <div className="fixed inset-0 z-[60] bg-[#0b0b0f] text-white flex flex-col" dir={isEn ? 'ltr' : 'rtl'} style={{ fontFamily: isEn ? 'Inter, sans-serif' : 'Cairo, sans-serif' }}>
      <audio
        ref={audioRef}
        src={current?.url}
        preload="metadata"
        onPlay={onPlay}
        onPause={onPause}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onCanPlay={() => setLoading(false)}
        onEnded={onEnded}
      />
      {nextItem && <Preloader key={nextItem.id} el={el} url={nextItem.url} />}

      {/* top bar */}
      <header className="shrink-0 flex items-center gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 bg-[#0b0b0f]/95 backdrop-blur border-b border-white/5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/zaeer/icon-192.png" alt="" className="w-9 h-9 rounded-xl" />
        <div className="flex-1 leading-tight">
          <h1 className="text-lg font-black">{t('زئير', 'Zaeer')} <span className="text-[#F5C518] text-xs font-black tracking-widest" aria-hidden>ZAEER</span></h1>
          <p className="text-[11px] text-white/45">{t('صوتيات مسلم ليدر', 'Moslim Leader audio')}</p>
        </div>
        <a href={isEn ? '/en' : '/'} className="text-xs font-bold text-white/50 hover:text-white">{t('الموقع', 'Website')}</a>
      </header>

      <main id="zaeer-scroll" className="flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-3xl mx-auto px-4 pt-5" style={{ paddingBottom: `calc(${current ? 160 : 90}px + env(safe-area-inset-bottom))` }}>{body}</div>
      </main>

      {/* mini player */}
      {current && !full && (
        <div className="fixed inset-x-0 z-10 px-2" style={{ bottom: 'calc(64px + env(safe-area-inset-bottom))' }}>
          <div className="max-w-3xl mx-auto rounded-2xl bg-[#22222c] shadow-2xl overflow-hidden">
            <div className="flex items-center gap-2 p-2">
              <button type="button" onClick={openFull} aria-label={`${t('فتح المشغّل', 'Open player')}: ${name(current)}`} className="flex-1 min-w-0 flex items-center gap-3 text-start">
                {cover(current, 160, 'w-11 h-11 rounded-lg shrink-0')}
                <span className="min-w-0">
                  <span className="block text-sm font-bold truncate">{name(current)}</span>
                  <span className="block text-xs text-white/45 truncate">
                    {sleepAt ? <span className="text-[#F5C518] inline-flex items-center gap-1"><Icon name="moon" size={12} /><SleepLabel at={sleepAt} t={t} /></span>
                      : current.category ? catName(current.category) : t('مسلم ليدر', 'Moslim Leader')}
                  </span>
                </span>
              </button>
              <button type="button" onClick={() => toggleLike(current.id)} aria-pressed={liked(current.id)} aria-label={t('أعجبني', 'Like')} className={`p-2 ${liked(current.id) ? 'text-[#F5C518]' : 'text-white/60'}`}><Icon name="heart" size={20} /></button>
              <button type="button" onClick={toggle} aria-label={playing ? t('إيقاف مؤقت', 'Pause') : t('تشغيل', 'Play')} className="w-11 h-11 rounded-full bg-white text-[#0b0b0f] flex items-center justify-center">
                {loading && playing ? <Icon name="loader" size={20} spin /> : <Icon name={playing ? 'pause' : 'play'} size={20} />}
              </button>
            </div>
            <MiniProgress el={el} fallback={fallbackDur} />
          </div>
        </div>
      )}

      {/* bottom nav */}
      <nav aria-label={t('أقسام زئير', 'Zaeer sections')} className="shrink-0 fixed bottom-0 inset-x-0 z-10 bg-[#0b0b0f]/95 backdrop-blur border-t border-white/5" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="max-w-3xl mx-auto grid grid-cols-3 h-16">
          {([['home', 'home', t('الرئيسية', 'Home')], ['search', 'search', t('بحث', 'Search')], ['library', 'heart', t('مكتبتي', 'Library')]] as const).map(([tab, icon, label]) => {
            const on = view.tab === tab || (tab === 'home' && view.tab === 'category');
            return (
              <button key={tab} type="button" onClick={() => goTab(tab)} aria-current={on ? 'page' : undefined} className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold ${on ? 'text-[#F5C518]' : 'text-white/50'}`}>
                <Icon name={icon} size={22} />{label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* full player */}
      {current && full && (
        <div role="dialog" aria-modal="true" aria-label={t('المشغّل', 'Player')} className="fixed inset-0 z-20 flex flex-col bg-gradient-to-b from-[#2a2410] via-[#121217] to-[#0b0b0f]">
          <div className="flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
            <button type="button" onClick={popLayer} aria-label={t('تصغير', 'Minimise')} className="p-2 -m-2 text-white/80"><Icon name="down" size={26} /></button>
            <p className="text-xs font-bold text-white/60 truncate px-3">{current.category ? catName(current.category) : t('زئير', 'Zaeer')}</p>
            <button type="button" onClick={() => void share(current)} aria-label={t('مشاركة', 'Share')} className="p-2 -m-2 text-white/80"><Icon name="share" size={22} /></button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            <div className="min-h-full flex flex-col justify-center max-w-md w-full mx-auto px-6 pb-[max(16px,env(safe-area-inset-bottom))]">
              {cover(current, 640, 'w-full max-h-[42vh] aspect-square rounded-3xl shadow-2xl mx-auto')}
              <div className="flex items-start gap-3 mt-6">
                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-black leading-snug line-clamp-2">{name(current)}</h2>
                  <p className="text-sm text-white/50 mt-0.5">{t('مسلم ليدر', 'Moslim Leader')}</p>
                </div>
                <button type="button" onClick={() => toggleLike(current.id)} aria-pressed={liked(current.id)} aria-label={t('أعجبني', 'Like')} className={`p-2 ${liked(current.id) ? 'text-[#F5C518]' : 'text-white/60'}`}><Icon name="heart" size={26} /></button>
              </div>
              <Wave key={current.id} el={el} item={current} fallback={fallbackDur} onSeek={seek} label={t('موضع التشغيل', 'Playback position')} />
              <div className="flex items-center justify-between mt-3" dir="ltr">
                <button type="button" onClick={() => { setShuffle(s => !s); setSeed(newSeed()); }} aria-pressed={shuffle} aria-label={t('عشوائي', 'Shuffle')} className={`p-2 ${shuffle ? 'text-[#F5C518]' : 'text-white/50'}`}><Icon name="shuffle" size={22} /></button>
                <button type="button" onClick={goPrev} aria-label={t('السابق', 'Previous')} className="p-2 text-white"><Skip back /></button>
                <button type="button" onClick={() => jump(-15)} aria-label={t('رجوع ١٥ ثانية', 'Back 15 seconds')} className="p-1.5 text-white/85"><Jump back /></button>
                <button type="button" onClick={toggle} aria-label={playing ? t('إيقاف مؤقت', 'Pause') : t('تشغيل', 'Play')} className="w-[68px] h-[68px] rounded-full bg-[#F5C518] text-[#0b0b0f] flex items-center justify-center shadow-xl">
                  {loading && playing ? <Icon name="loader" size={30} spin /> : <Icon name={playing ? 'pause' : 'play'} size={32} />}
                </button>
                <button type="button" onClick={() => jump(15)} aria-label={t('تقديم ١٥ ثانية', 'Forward 15 seconds')} className="p-1.5 text-white/85"><Jump /></button>
                <button type="button" onClick={goNext} disabled={!nextId} aria-label={t('التالي', 'Next')} className="p-2 text-white disabled:opacity-30"><Skip /></button>
                <button type="button" onClick={() => setRepeat(r => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))} aria-label={repeatLabel} title={repeatLabel} className={`relative p-2 ${repeat === 'off' ? 'text-white/50' : 'text-[#F5C518]'}`}>
                  <Icon name="undo" size={22} />{repeat === 'one' && <span className="absolute top-0.5 end-0.5 text-[9px] font-black" aria-hidden>1</span>}
                </button>
              </div>
              <div className="grid grid-cols-3 items-center mt-5 text-xs font-bold">
                <button type="button" onClick={() => openSheet('sleep')} className={`justify-self-start inline-flex items-center gap-1.5 ${sleepAt ? 'text-[#F5C518]' : 'text-white/55'}`}>
                  <Icon name="moon" size={18} />
                  {sleepAt ? <SleepLabel at={sleepAt} t={t} /> : t('مؤقّت النوم', 'Sleep timer')}
                </button>
                <button type="button" onClick={() => setRate(r => RATES[(RATES.indexOf(r as typeof RATES[number]) + 1) % RATES.length])}
                  aria-label={`${t('سرعة التشغيل', 'Playback speed')} ${rate}×`} className={`justify-self-center min-w-[52px] h-8 px-3 rounded-full border ${rate === 1 ? 'border-white/20 text-white/60' : 'border-[#F5C518] text-[#F5C518]'}`} dir="ltr">
                  {rate}×
                </button>
                <button type="button" onClick={() => openSheet('queue')} className="justify-self-end inline-flex items-center gap-1.5 text-white/55">
                  <Icon name="list" size={18} />{t('التالي', 'Up next')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* sleep sheet */}
      {sheet === 'sleep' && (
        <BottomSheet label={t('مؤقّت النوم', 'Sleep timer')} onClose={popLayer}>
          {([[15, t('١٥ دقيقة', '15 min')], [30, t('٣٠ دقيقة', '30 min')], [45, t('٤٥ دقيقة', '45 min')], [60, t('ساعة', '1 hour')]] as const).map(([m, label]) => (
            <button key={m} type="button" onClick={() => startSleep(m)} className="w-full py-3 px-3 rounded-xl hover:bg-white/5 font-bold flex items-center justify-between text-start">
              {label}{lastSleep === m && <span className="text-[11px] text-[#F5C518]">{t('آخر اختيار', 'Last used')}</span>}
            </button>
          ))}
          <button type="button" onClick={() => { setSleepAt('end'); popLayer(); }} className="w-full py-3 text-start px-3 rounded-xl hover:bg-white/5 font-bold">{t('بعد انتهاء هذه المادة', 'At the end of this track')}</button>
          {sleepAt && <button type="button" onClick={() => { setSleepAt(null); popLayer(); }} className="w-full py-3 text-start px-3 rounded-xl hover:bg-white/5 font-bold text-red-400">{t('إلغاء المؤقّت', 'Turn off')}</button>}
          <p className="text-[11px] text-white/40 px-3 pt-2">{t('الصوت يخفت تدريجياً في آخر ١٠ ثوانٍ.', 'The sound fades out over the last 10 seconds.')}</p>
        </BottomSheet>
      )}

      {/* up next */}
      {sheet === 'queue' && current && (
        <BottomSheet label={t('التالي في القائمة', 'Up next')} onClose={popLayer} tall>
          <p className="text-[11px] font-bold text-white/45 px-2 mb-1">{t('يُشغَّل الآن', 'Now playing')}</p>
          <ul className="mb-3">{row(current, queue)}</ul>
          {upNext.length ? (
            <>
              <p className="text-[11px] font-bold text-white/45 px-2 mb-1">{shuffle ? t('التالي (عشوائي)', 'Next (shuffled)') : t('التالي', 'Next')}</p>
              <ul className="space-y-1">{upNext.map(id => byId.get(id)).filter((x): x is Item => !!x).map((it, n) => row(it, queue, n + 1, popLayer))}</ul>
            </>
          ) : <p className="text-sm text-white/40 px-2 py-4">{t('هذه آخر مادة في القائمة.', 'This is the last track in the list.')}</p>}
        </BottomSheet>
      )}

      {/* iOS install help */}
      {sheet === 'ios' && (
        <BottomSheet label={t('تثبيت زئير على الآيفون', 'Install Zaeer on iPhone')} onClose={popLayer}>
          <ol className="list-decimal ps-8 pe-3 space-y-2 text-sm leading-relaxed text-white/80">
            <li>{t('افتح الصفحة في Safari.', 'Open this page in Safari.')}</li>
            <li>{t('اضغط زر المشاركة (المربع والسهم) أسفل الشاشة.', 'Tap the Share button (square with an arrow).')}</li>
            <li>{t('اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».', 'Choose “Add to Home Screen”, then “Add”.')}</li>
          </ol>
          <button type="button" onClick={popLayer} className="mt-4 w-full h-11 rounded-full bg-[#F5C518] text-[#0b0b0f] font-black">{t('تمام', 'OK')}</button>
        </BottomSheet>
      )}

      <div className="fixed top-6 inset-x-0 z-40 flex justify-center pointer-events-none" role="status" aria-live="polite">
        {toast && <span className="bg-white text-[#0b0b0f] text-sm font-bold px-4 py-2 rounded-full shadow-xl max-w-[90vw] truncate" dir="auto">{toast}</span>}
      </div>
    </div>
  );
}

// ── clock-driven children ─────────────────────────────────────────────────────────

/** The element's second and length, owned by whichever small part shows them. */
function useAudioClock(el: HTMLAudioElement | null, fallback: number) {
  const [s, setS] = useState({ t: 0, d: 0 });
  useEffect(() => {
    if (!el) return;
    const u = () => setS({ t: el.currentTime || 0, d: Number.isFinite(el.duration) ? el.duration : 0 });
    u();
    const evs = ['timeupdate', 'durationchange', 'loadedmetadata', 'emptied', 'seeked'];
    evs.forEach(e => el.addEventListener(e, u));
    return () => evs.forEach(e => el.removeEventListener(e, u));
  }, [el]);
  return { time: s.t, duration: s.d || fallback };
}

function MiniProgress({ el, fallback }: { el: HTMLAudioElement | null; fallback: number }) {
  const { time, duration } = useAudioClock(el, fallback);
  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;
  return <div className="h-0.5 bg-white/10" dir="ltr" aria-hidden><div className="h-full bg-[#F5C518]" style={{ width: `${pct}%` }} /></div>;
}

/** Warms the next track's first bytes during the last 30 seconds, so «التالي» starts at once. */
function Preloader({ el, url }: { el: HTMLAudioElement | null; url: string }) {
  const { time, duration } = useAudioClock(el, 0);
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed && duration > 0 && duration - time < 30) setArmed(true); }, [armed, time, duration]);
  return armed ? <audio src={url} preload="auto" muted aria-hidden className="hidden" /> : null;
}

function SleepLabel({ at, t }: { at: number | 'end'; t: (ar: string, en: string) => string }) {
  const [, tick] = useState(0);
  useEffect(() => { if (typeof at !== 'number') return; const iv = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(iv); }, [at]);
  if (at === 'end') return <>{t('بعد هذه المادة', 'End of track')}</>;
  const left = Math.max(0, Math.round((at - Date.now()) / 1000));
  return <span dir="ltr" className="tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>;
}

/** The track's real loudness as the seek bar — left→right in both languages. Dragging
 *  previews the position and seeks once, on release: a seek per pointermove made the
 *  browser fetch a new range for every pixel. */
function Wave({ el, item, fallback, onSeek, label }: { el: HTMLAudioElement | null; item: Item; fallback: number; onSeek: (s: number) => void; label: string }) {
  const { time, duration } = useAudioClock(el, fallback);
  const [drag, setDrag] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const N = 60;
  const bars = useMemo(() => {
    const w = item.waveform;
    if (w && w.length) return Array.from({ length: N }, (_, i) => Math.max(...w.slice(Math.floor((i / N) * w.length), Math.max(Math.floor((i / N) * w.length) + 1, Math.floor(((i + 1) / N) * w.length)))) || 10);
    return Array.from({ length: N }, (_, i) => 30 + ((i * 37) % 40));
  }, [item.waveform]);
  const at = (x: number) => { const r = ref.current!.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)) * duration; };
  const shown = drag ?? time;
  const p = duration ? shown / duration : 0;
  const fmt = (s: number) => formatDuration(Math.floor(s)) || '0:00';
  const key = (e: React.KeyboardEvent) => {
    const step: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 };
    // Read the element, not `time`: a second key press lands before `seeked` updates it.
    if (e.key in step) { e.preventDefault(); onSeek((el?.currentTime ?? time) + step[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); onSeek(0); }
    else if (e.key === 'End') { e.preventDefault(); onSeek(duration - 1); }
  };
  return (
    <>
      <div
        ref={ref}
        dir="ltr"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(shown)}
        aria-valuetext={`${fmt(shown)} / ${fmt(duration)}`}
        onPointerDown={e => { if (!duration) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag(at(e.clientX)); }}
        onPointerMove={e => { if (drag != null) setDrag(at(e.clientX)); }}
        onPointerUp={e => { if (drag != null) { onSeek(at(e.clientX)); setDrag(null); } }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={key}
        className="mt-5 h-14 flex items-center gap-[2px] cursor-pointer touch-none select-none rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5C518]"
      >
        {bars.map((h, i) => (
          <span key={i} className={`flex-1 rounded-full ${i / N < p ? 'bg-[#F5C518]' : 'bg-white/25'}`} style={{ height: `${Math.max(8, h)}%` }} />
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-white/45 tabular-nums mt-1" dir="ltr" aria-hidden>
        <span className={drag != null ? 'text-[#F5C518]' : ''}>{fmt(shown)}</span><span>{duration ? fmt(duration) : ''}</span>
      </div>
    </>
  );
}

function BottomSheet({ label, onClose, tall = false, children }: { label: string; onClose: () => void; tall?: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus(); }, []);
  return (
    <div className="fixed inset-0 z-30 bg-black/60 flex items-end" onClick={onClose}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} onClick={e => e.stopPropagation()}
        className={`w-full max-w-md mx-auto bg-[#1c1c24] rounded-t-3xl p-4 pb-[max(16px,env(safe-area-inset-bottom))] outline-none ${tall ? 'max-h-[80vh] overflow-y-auto' : ''}`}>
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" aria-hidden />
        <p className="text-center font-black mb-3">{label}</p>
        {children}
      </div>
    </div>
  );
}

/** Media skip icons. Not the site's arrows: those mirror in RTL, and a player's
 *  previous/next keep the LTR convention in Arabic apps too (the row is dir="ltr"). */
function Skip({ back = false }: { back?: boolean }) {
  return (
    <svg width={28} height={28} viewBox="0 0 24 24" fill="currentColor" aria-hidden style={back ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 5.5v13a1 1 0 0 0 1.53.85l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 5 5.5Z" />
      <rect x="17.5" y="5" width="2.5" height="14" rx="1" />
    </svg>
  );
}

/** ±15 seconds: a circular arrow with the number upright (only the arrow mirrors). */
function Jump({ back = false }: { back?: boolean }) {
  return (
    <svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <g style={back ? { transform: 'scaleX(-1)', transformOrigin: '12px 12px' } : undefined}>
        <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
        <path d="M21 3v5h-5" />
      </g>
      <text x="12" y="15.3" textAnchor="middle" fontSize="7.5" fontWeight={800} fill="currentColor" stroke="none">15</text>
    </svg>
  );
}
