'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLang } from '@/context/LanguageContext';
import { formatDuration, mediaThumbUrl } from '@/lib/free-media-shared';
import type { PublicMediaCategory, PublicMediaItem } from '@/lib/free-media-query';
import Icon from '@/components/media/Icon';
import MediaReactions, { REACTION_EVENT, type Summary } from '@/components/media/MediaReactions';
import MediaComments from '@/components/media/MediaComments';
import { useKeyboardInset } from '@/components/media/useKeyboard';

/**
 * زئير — مسلم ليدر's audio, as an app one installs on the phone (PWA, scope /zaeer).
 *
 * Layout (the owner's rule): every CATEGORY is a tab of its own, listed vertically. There
 * is no «الكل» and no shelf mixing categories; the one mixed place is «المفضلة», the
 * listener's own hearts. Playing a track queues ITS category only, so «التالي» — on screen,
 * on the lock screen or from the car's Bluetooth button — is the next track of that category.
 *
 * ONE page and ONE <audio>: tabs, search and sheets are state, so playback never stops.
 * The current second is never state here — the seek bar, times and mini progress are
 * children that read the element (`useAudioClock`), or every `timeupdate` re-renders the list.
 *
 * Offline: a track that has played for a few seconds is saved automatically (whole file,
 * through the same-origin `/api/media/<id>/stream`, into the `zaeer-audio-v1` cache), and
 * `public/zaeer-sw.js` plays it from there — Range included — with no signal. Saved
 * tracks are capped by size and the least recently played go first; favourites are kept.
 *
 * Android's back button closes the top layer (full player, search, settings, a sheet): each
 * layer pushes a history entry and `popstate` closes it.
 *
 * «الرئيسية» is the first tab: what to continue, what is new, what this listener plays most.
 * Each list can be rearranged BY HAND (grip, or press-and-hold a row) and the queue follows
 * the listener's order; it lives in localStorage `zaeer-order`, one per tab.
 *
 * Install vs update: an installed app is never shown install steps. It compares the build it
 * was rendered with (`version`) with `/api/zaeer/version` and offers «تحديث» when they differ.
 */

type Item = PublicMediaItem;
/** An item's reactions (`r`) and comment count (`c`) — the same as /media and طريق show. */
export type Social = { r: Summary; c: number };
const NO_REACTIONS: Summary = { counts: {}, total: 0, mine: null };
type Tab = 'home' | 'fav' | 'video' | 'misc' | number;
type Repeat = 'off' | 'all' | 'one';
type Sheet = 'sleep' | 'queue' | 'install' | null;
/** `keep`: downloaded on purpose («تحميل») — never evicted to make room, like a favourite. */
type DlMeta = Record<number, { at: number; size: number; keep?: boolean }>;

const STORE = 'zaeer-state';
const LIKES = 'zaeer-likes';
const RECENT = 'zaeer-recent';
const POS = 'zaeer-pos';
const SLEEP_LAST = 'zaeer-sleep';
const DL = 'zaeer-dl';
const WIFI = 'zaeer-wifi-only';
const INSTALL_X = 'zaeer-install-x';
const INSTALLED = 'zaeer-installed'; // set once the app ran standalone or `appinstalled` fired
const ORDER = 'zaeer-order';         // { tabKey: ids[] } — the listener's own arrangement
const PLAYS = 'zaeer-plays';         // { id: times played } — «أكثر ما تسمعه»
const AUTOSAVE = 'zaeer-autosave';
const RESUME = 'zaeer-resume';
const HINT_ORDER = 'zaeer-hint-order'; // the «رتّبها بنفسك» hint, until the first reorder
const AUDIO_CACHE = 'zaeer-audio-v1';
const DL_CAP = 500 * 1024 * 1024; // saved audio beyond this evicts the least recently played
const SAVE_AFTER_MS = 8000;       // a tap that is changed at once is not worth a download
const LONG = 120;          // ±15s buttons from here
// Only a long item (a story) keeps its place. A song does not: a song left half-way is not
// "unfinished" — and a kept place on songs filled the list with «أكمل الاستماع» cards.
const RESUME_MIN = 360;
const RATES = [0.75, 1, 1.25, 1.5] as const;

const read = <T,>(k: string, fallback: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const streamUrl = (id: number) => `/api/media/${id}/stream`;
const swReady = () => typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller;
/** iPhone/iPad (an iPad reports itself as a Mac with touch). */
const isIOS = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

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

const newSeed = () => Math.floor(Math.random() * 233280) + 1;
/** «مادة» counted the Arabic way: 1 مادة واحدة, 2 مادتان, 3–10 مواد, 11+ مادة. */
const countAr = (n: number) => (n === 1 ? 'مادة واحدة' : n === 2 ? 'مادتان' : n >= 3 && n <= 10 ? `${n} مواد` : `${n} مادة`);
/** A listen count, short: 950 · 1.2K / 1.2 ألف · 3M / 3 مليون. */
function listenLabel(n: number, isEn: boolean): string {
  const short = (v: number) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toString();
  const num = n < 1000 ? String(n) : n < 1e6 ? (isEn ? `${short(n / 1e3)}K` : `${short(n / 1e3)} ألف`) : (isEn ? `${short(n / 1e6)}M` : `${short(n / 1e6)} مليون`);
  return isEn ? `${num} ${n === 1 ? 'play' : 'plays'}` : `${num} استماع`;
}
const mb = (bytes: number) => `${(bytes / 1048576).toFixed(bytes > 100 * 1048576 ? 0 : 1)} MB`;

export default function ZaeerApp({ items, categories, videos = [], videoCategories = [], version, social = {} }: { items: Item[]; categories: PublicMediaCategory[]; videos?: Item[]; videoCategories?: PublicMediaCategory[]; version: string; social?: Record<number, Social> }) {
  const { lang, toggleLang } = useLang();
  const isEn = lang === 'en';
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const name = (i: Item) => (isEn && i.titleEn ? i.titleEn : i.title);
  const catName = (c: { name: string; nameEn: string | null }) => (isEn && c.nameEn ? c.nameEn : c.name);

  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const baseShelves = useMemo(() => categories
    .map(c => ({ cat: c, items: items.filter(i => i.categoryId === c.id) }))
    .filter(s => s.items.length), [categories, items]);
  const baseLoose = useMemo(() => items.filter(i => !i.categoryId || !baseShelves.some(s => s.cat.id === i.categoryId)), [items, baseShelves]);

  // The listener's own order of each list. Items added after it was arranged come FIRST
  // (something new is what one looks for), the rest keep the listener's order.
  const [orders, setOrders] = useState<Record<string, number[]>>({});
  const arrange = useCallback((key: string, list: Item[]): Item[] => {
    const o = orders[key];
    if (!o?.length) return list;
    const m = new Map(list.map(i => [i.id, i]));
    const known = new Set(o);
    return [...list.filter(i => !known.has(i.id)), ...o.map(id => m.get(id)).filter((x): x is Item => !!x)];
  }, [orders]);
  const shelves = useMemo(() => baseShelves.map(s => ({ cat: s.cat, items: arrange(String(s.cat.id), s.items) })), [baseShelves, arrange]);
  const loose = useMemo(() => arrange('misc', baseLoose), [baseLoose, arrange]);
  const searchIndex = useMemo(() => items.map(i => ({
    id: i.id,
    key: norm([i.title, i.titleEn, i.description, i.category?.name, i.category?.nameEn].filter(Boolean).join(' ')),
  })), [items]);

  const [tab, setTab] = useState<Tab>('home');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [video, setVideo] = useState<{ id: number; list: number[] } | null>(null);
  const [anchor, setAnchor] = useState<number | null>(null); // the track a shuffle is built around
  const [plays, setPlays] = useState<Record<number, number>>({});
  const [autoSave, setAutoSave] = useState(true);
  const [resumeOn, setResumeOn] = useState(true);
  const [orderHint, setOrderHint] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [queue, setQueue] = useState<number[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failedId, setFailedId] = useState<number | null>(null);
  const failedRef = useRef(failedId); failedRef.current = failedId;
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
  const [online, setOnline] = useState(true);
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState<Set<number>>(new Set());
  const [dlBytes, setDlBytes] = useState(0);
  const [wifiOnly, setWifiOnly] = useState(false);
  const [installHidden, setInstallHidden] = useState(true);
  // Reactions, comments and listens — the same numbers /media and طريق show. Reactions are
  // kept in step through MediaReactions' broadcast; a listen counted in this visit is added
  // to the server's count at once instead of waiting for the next launch.
  const [soc, setSoc] = useState<Record<number, Social>>(social);
  const [viewsAdded, setViewsAdded] = useState<Record<number, number>>({});
  const [commentsFor, setCommentsFor] = useState<number | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ id: number; s: Summary }>).detail;
      if (d) setSoc(m => ({ ...m, [d.id]: { r: d.s, c: m[d.id]?.c ?? 0 } }));
    };
    window.addEventListener(REACTION_EVENT, on);
    return () => window.removeEventListener(REACTION_EVENT, on);
  }, []);
  const listens = (it: Item) => it.viewCount + (viewsAdded[it.id] ?? 0);
  const viewed = (id: number) => setViewsAdded(v => ({ ...v, [id]: (v[id] ?? 0) + 1 }));
  const addComments = (id: number, d: number) => setSoc(m => ({ ...m, [id]: { r: m[id]?.r ?? NO_REACTIONS, c: Math.max(0, (m[id]?.c ?? 0) + d) } }));
  // Launch splash: in the server HTML from the first paint (no flash of the lists before
  // it), held ~0.9s after the app is alive, then faded. Same black as the manifest's
  // background_color, so Android's own launch screen runs straight into it.
  const [splash, setSplash] = useState<'on' | 'out' | 'off'>('on');
  useEffect(() => {
    const a = setTimeout(() => setSplash('out'), 900);
    const b = setTimeout(() => setSplash('off'), 1300);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  const [el, setEl] = useState<HTMLAudioElement | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const audioRef = useCallback((n: HTMLAudioElement | null) => { audio.current = n; setEl(n); }, []);
  const resumeAt = useRef(0);
  const autoStart = useRef(false);
  const counted = useRef(new Set<number>());
  const currentIdRef = useRef<number | null>(null);
  currentIdRef.current = currentId;
  const savedRef = useRef(saved); savedRef.current = saved;
  const savingRef = useRef(new Set<number>());
  const likesRef = useRef(likes); likesRef.current = likes;
  const wifiRef = useRef(wifiOnly); wifiRef.current = wifiOnly;
  const resumeRef = useRef(resumeOn); resumeRef.current = resumeOn;

  const current = currentId ? byId.get(currentId) ?? null : null;
  const available = useCallback((id: number) => online || saved.has(id), [online, saved]);

  // ── layers and the back button ─────────────────────────────────────────────────
  const layers = useRef<(() => void)[]>([]);
  const pushLayer = useCallback((close: () => void) => {
    layers.current.push(close);
    history.pushState({ ...(history.state ?? {}), zaeer: layers.current.length }, '');
  }, []);
  // A back already asked for and not yet arrived: a quick second tap on «رجوع» must not
  // go back PAST the page (in the installed app that closes it).
  const pendingBack = useRef(0);
  const popLayer = useCallback(() => {
    if (layers.current.length > pendingBack.current) { pendingBack.current++; history.back(); }
  }, []);
  useEffect(() => {
    const onPop = () => { if (pendingBack.current > 0) pendingBack.current--; const close = layers.current.pop(); close?.(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') popLayer(); };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('keydown', onKey); };
  }, [popLayer]);
  const openFull = () => { setFull(true); pushLayer(() => setFull(false)); };
  const openComments = (id: number) => { setCommentsFor(id); pushLayer(() => setCommentsFor(null)); };
  const openSheet = (s: Exclude<Sheet, null>) => { setSheet(s); pushLayer(() => setSheet(null)); };
  const openSearch = () => { setSearchOpen(true); pushLayer(() => setSearchOpen(false)); };
  const openSettings = () => { setSettingsOpen(true); pushLayer(() => setSettingsOpen(false)); };
  const chooseTab = (next: Tab) => { setTab(next); document.getElementById('zaeer-scroll')?.scrollTo({ top: 0 }); };

  /** The list a track plays through: its own category (the owner's rule), never a mix. */
  const queueFor = useCallback((it: Item): number[] => {
    const shelf = shelves.find(s => s.cat.id === it.categoryId);
    return (shelf ? shelf.items : loose).map(i => i.id);
  }, [shelves, loose]);

  // ── restore what the listener left ─────────────────────────────────────────────
  useEffect(() => {
    const likesNow = read<number[]>(LIKES, []).filter(id => byId.has(id));
    setLikes(likesNow);
    setRecent(read<number[]>(RECENT, []).filter(id => byId.has(id)));
    setPositions(read<Record<number, number>>(POS, {}));
    setLastSleep(read<number | null>(SLEEP_LAST, null));
    setWifiOnly(read<boolean>(WIFI, false));
    setInstallHidden(read<boolean>(INSTALL_X, false));
    setOrders(read<Record<string, number[]>>(ORDER, {}));
    setPlays(read<Record<number, number>>(PLAYS, {}));
    setAutoSave(read<boolean>(AUTOSAVE, true));
    setResumeOn(read<boolean>(RESUME, true));
    setOrderHint(!read<boolean>(HINT_ORDER, false));
    setOnline(navigator.onLine);
    const s = read<{ id?: number; t?: number; queue?: number[]; shuffle?: boolean; seed?: number; repeat?: Repeat; rate?: number }>(STORE, {});
    if (s.shuffle) setShuffle(true);
    setSeed(s.seed || newSeed());
    if (s.repeat) setRepeat(s.repeat);
    if (s.rate && (RATES as readonly number[]).includes(s.rate)) setRate(s.rate);

    const url = new URL(location.href);
    const shared = Number(url.searchParams.get('play'));
    const wantsInstall = url.searchParams.get('install') === '1';
    if (['play', 'source', 'install'].some(k => url.searchParams.has(k))) {
      ['play', 'source', 'install'].forEach(k => url.searchParams.delete(k));
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    let opened: Item | null = null;
    if (shared && byId.has(shared)) {
      opened = byId.get(shared)!;
      setQueue(queueFor(opened)); setCurrentId(shared);
      setFull(true); pushLayer(() => setFull(false));
    } else if (s.id && byId.has(s.id)) {
      opened = byId.get(s.id)!;
      const q = (s.queue ?? []).filter(id => byId.has(id));
      setQueue(q.length ? q : queueFor(opened));
      setCurrentId(s.id); resumeAt.current = s.t ?? 0;
    }
    // A shared VIDEO (the same /zaeer?play=<id> link) opens in the video player, over Home.
    const sharedVideo = shared ? videos.find(v => v.id === shared) : undefined;
    if (sharedVideo) { setTab('video'); setVideo({ id: sharedVideo.id, list: videoListFor(sharedVideo) }); pushLayer(() => setVideo(null)); }
    // A shared track opens on its category; otherwise the app opens on «الرئيسية».
    if (shared && opened) setTab(opened.categoryId && baseShelves.some(sh => sh.cat.id === opened!.categoryId) ? opened.categoryId : 'misc');
    // The poster link (/zaeer/install). Installed already: check for an update instead.
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    if (wantsInstall && !isStandalone) { setSheet('install'); pushLayer(() => setSheet(null)); }
    if (wantsInstall && isStandalone) wantsUpdateCheck.current = true;

    // Saved tracks: what the audio cache holds, measured by the record kept beside it.
    if ('caches' in window) {
      caches.open(AUDIO_CACHE).then(c => c.keys()).then(keys => {
        const ids = new Set<number>();
        keys.forEach(k => { const m = /\/api\/media\/(\d+)\/stream$/.exec(new URL(k.url).pathname); if (m) ids.add(Number(m[1])); });
        setSaved(ids);
        const meta = read<DlMeta>(DL, {});
        setDlBytes(Object.entries(meta).filter(([id]) => ids.has(Number(id))).reduce((n, [, v]) => n + (v.size || 0), 0));
      }).catch(() => {});
    }
    if ('serviceWorker' in navigator) {
      let last = 0;
      const check = (reg: ServiceWorkerRegistration) => { if (Date.now() - last > 60_000) { last = Date.now(); void reg.update().catch(() => {}); } };
      navigator.serviceWorker.register('/zaeer-sw.js', { scope: '/zaeer' }).then(reg => {
        check(reg);
        // Hand the worker the files this page started with, so the very first launch is
        // already enough to open the app with no signal.
        void navigator.serviceWorker.ready.then(r => {
          const urls = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.includes('/_next/static/'));
          document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>('script[src], link[rel="stylesheet"][href]').forEach(n => urls.push('src' in n && n.src ? n.src : (n as HTMLLinkElement).href));
          r.active?.postMessage({ type: 'warm', urls: [...new Set(urls)] });
        }).catch(() => {});
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(reg); });
      }).catch(() => {});
    }
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── remembering the place ──────────────────────────────────────────────────────
  const settings = useRef({ queue, shuffle, seed, repeat, rate });
  settings.current = { queue, shuffle, seed, repeat, rate };
  const save = useCallback(() => {
    const a = audio.current; const id = currentIdRef.current;
    if (!a || !id) return;
    const sec = Math.floor(resumeAt.current || a.currentTime || 0);
    write(STORE, { id, t: sec, ...settings.current });
    const dur = (Number.isFinite(a.duration) && a.duration) || byId.get(id)?.durationSec || 0;
    if (dur >= RESUME_MIN) {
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

  // The source: the saved copy when there is one (the worker serves it with no signal),
  // else the file on R2. Chosen when the TRACK changes only — a copy finishing mid-play
  // must not reload what is playing.
  function loadSrc(a: HTMLAudioElement, it: Item) {
    a.dataset.id = String(it.id);
    a.src = savedRef.current.has(it.id) && swReady() ? streamUrl(it.id) : it.url;
  }

  const play = useCallback((id: number, list?: number[]) => {
    if (list) { setQueue(list); setAnchor(id); } // picked from a list: a new shuffle starts here
    // Tapping the current track after it failed: reload it, or play() on an element in error
    // does nothing.
    if (failedRef.current === id && id === currentIdRef.current) audio.current?.load();
    setFailedId(null);
    const a = audio.current;
    if (id === currentIdRef.current) { void a?.play().catch(() => {}); return; }
    save();
    resumeAt.current = resumeRef.current ? read<Record<number, number>>(POS, {})[id] ?? 0 : 0;
    // The new file is put on the element and started HERE, inside the event that asked for
    // it (`ended`, the car's «التالي», a tap) — not in an effect after React renders. With
    // the screen locked (in the car) iOS may suspend the page the moment one track ends;
    // starting the next one in the same task is what keeps the audio session alive.
    const it = byId.get(id);
    if (a && it) { loadSrc(a, it); void a.play().catch(() => {}); autoStart.current = false; }
    else autoStart.current = true;
    setCurrentId(id);
  }, [save, byId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const a = audio.current;
    if (!a || !current) return;
    // The source is set imperatively (no `src` prop): React re-setting the same URL would
    // restart the file. A track opened without play() (the saved place on launch, a shared
    // link) gets its file here.
    if (a.dataset.id !== String(current.id)) loadSrc(a, current);
    a.defaultPlaybackRate = rate; a.playbackRate = rate;
    const onMeta = () => {
      const r = resumeAt.current;
      if (r && r < a.duration - 3) a.currentTime = r;
      resumeAt.current = 0;
    };
    if (a.readyState >= 1) onMeta(); else a.addEventListener('loadedmetadata', onMeta, { once: true });
    if (autoStart.current) { autoStart.current = false; void a.play().catch(() => {}); }
    return () => a.removeEventListener('loadedmetadata', onMeta);
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const a = audio.current; if (a) { a.defaultPlaybackRate = rate; a.playbackRate = rate; } }, [rate]);

  // Shuffled order: built around the track it started from (`anchor`), NOT the current one —
  // rebuilt per track, «التالي» would keep landing on tracks already heard.
  const order = useMemo(() => {
    const head = anchor && queue.includes(anchor) ? anchor : currentId;
    if (!shuffle || !head) return queue;
    const rest = queue.filter(id => id !== head);
    let s = seed;
    for (let i = rest.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [head, ...rest];
  }, [queue, shuffle, seed, anchor]); // eslint-disable-line react-hooks/exhaustive-deps
  const pos = currentId ? order.indexOf(currentId) : -1;

  /** The next playable track in the queue — skipping what cannot play offline. With
   *  `wrap` it goes round to the start (and may land on the current track itself). */
  const step = (dir: 1 | -1, wrap: boolean): number | null => {
    const n = order.length;
    if (pos < 0 || !n) return null;
    for (let k = 1; k <= n; k++) {
      let i = pos + dir * k;
      if (i < 0 || i >= n) { if (!wrap) return null; i = ((i % n) + n) % n; }
      if (available(order[i])) return order[i];
    }
    return null;
  };
  const autoNextId = step(1, repeat === 'all');
  const upNext = pos >= 0 ? [...order.slice(pos + 1), ...(repeat === 'all' ? order.slice(0, pos) : [])] : [];

  const seek = useCallback((s: number) => {
    const a = audio.current;
    if (a && Number.isFinite(s)) a.currentTime = Math.max(0, Math.min(s, Number.isFinite(a.duration) ? a.duration - 0.25 : s));
  }, []);
  const toggle = () => { const a = audio.current; if (!a) return; if (failedId === currentId) { a.load(); setFailedId(null); } if (a.paused) void a.play().catch(() => {}); else a.pause(); };
  const restart = () => { seek(0); void audio.current?.play().catch(() => {}); };
  // «التالي» pressed (screen, lock screen, car): always advances, round to the start at the
  // end of the category — a driver who presses next expects a track, not silence.
  const goNext = () => { const id = step(1, true); if (!id) return; if (id === currentId) restart(); else play(id); };
  const goPrev = () => {
    const a = audio.current;
    if (a && a.currentTime > 4) { a.currentTime = 0; return; }
    const id = step(-1, true);
    if (!id || id === currentId) { restart(); return; }
    play(id);
  };
  const jump = (d: number) => seek((audio.current?.currentTime ?? 0) + d);

  /** «إغلاق المشغّل» (the ✕ or a swipe on the mini player): stop, let go of the file and
   *  forget the track as «last played», so the bar does not come back on the next launch.
   *  Its listening position is kept (resume, «استمعت مؤخراً»). */
  const closePlayer = () => {
    const a = audio.current;
    save(); setPositions(read(POS, {}));
    // Cleared BEFORE pausing: the pause event saves the place, and must not write the
    // closed track back into STORE.
    currentIdRef.current = null;
    if (a) { a.pause(); a.removeAttribute('src'); delete a.dataset.id; a.load(); }
    const s = read<Record<string, unknown>>(STORE, {}); delete s.id; delete s.t; write(STORE, s);
    setSleepAt(null); setCurrentId(null); setPlaying(false); setLoading(false); setFailedId(null);
    if ('mediaSession' in navigator) { try { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } catch { /* older browsers */ } }
  };

  const onEnded = () => {
    if (currentId) {
      const p = read<Record<number, number>>(POS, {});
      if (p[currentId] != null) { delete p[currentId]; write(POS, p); setPositions(p); }
    }
    if (sleepAt === 'end') { setSleepAt(null); return; }
    if (repeat === 'one') { restart(); return; }
    if (!autoNextId) return;
    if (autoNextId === currentId) restart(); else play(autoNextId);
  };
  // «أكثر ما تسمعه»: one play each time a track is chosen, not per pause/resume. (The
  // server's view count stays once per visit — `counted`.)
  const playedThis = useRef<number | null>(null);
  const onPlay = () => {
    setPlaying(true);
    setFailedId(null);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
    if (!current) return;
    setRecent(r => {
      if (r[0] === current.id) return r;
      const next = [current.id, ...r.filter(x => x !== current.id)].slice(0, 30);
      write(RECENT, next); return next;
    });
    if (savedRef.current.has(current.id)) { const m = read<DlMeta>(DL, {}); if (m[current.id]) { m[current.id].at = Date.now(); write(DL, m); } }
    if (playedThis.current !== current.id) {
      playedThis.current = current.id;
      setPlays(p => { const n = { ...p, [current.id]: (p[current.id] ?? 0) + 1 }; write(PLAYS, n); return n; });
    }
    if (!counted.current.has(current.id) && navigator.onLine) {
      counted.current.add(current.id);
      viewed(current.id);
      void fetch(`/api/media/${current.id}/view`, { method: 'POST', signal: AbortSignal.timeout(10_000) }).catch(() => {});
    }
  };
  const onPause = () => {
    setPlaying(false);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    save(); setPositions(read(POS, {}));
  };
  const nextRef = useRef(goNext); nextRef.current = goNext;
  const onError = () => {
    if (!current) return;
    setLoading(false); setFailedId(current.id);
    if (!navigator.onLine) {
      flash(t('هذه المادة غير محمّلة على جهازك', 'This track is not saved on your device'));
      // In the car a dead track must not end the listening: move on to a saved one.
      setTimeout(() => { if (currentIdRef.current === current.id) nextRef.current(); }, 2500);
    } else flash(t('تعذّر تشغيل هذه المادة', 'This track could not be played'));
  };

  // ── saving for offline ─────────────────────────────────────────────────────────
  const evict = useCallback(async (meta: DlMeta) => {
    const cache = await caches.open(AUDIO_CACHE);
    let total = Object.values(meta).reduce((n, v) => n + (v.size || 0), 0);
    const oldest = Object.entries(meta).sort((a, b) => a[1].at - b[1].at);
    for (const [k, v] of oldest) {
      if (total <= DL_CAP) break;
      const id = Number(k);
      if (v.keep || likesRef.current.includes(id) || id === currentIdRef.current) continue; // favourites and downloads stay
      await cache.delete(streamUrl(id)).catch(() => {});
      delete meta[id]; total -= v.size || 0;
      setSaved(s => { const n = new Set(s); n.delete(id); return n; });
    }
    write(DL, meta); setDlBytes(total);
  }, []);

  /** Keep a track on the device. `keep` = the listener pressed «تحميل»: it skips the data-saver
   *  and Wi-Fi-only checks (they asked for it) and is never evicted. Returns whether it is saved. */
  const saveTrack = useCallback(async (it: Item, keep = false): Promise<boolean> => {
    if (!('caches' in window)) return false;
    if (savedRef.current.has(it.id)) {
      if (keep) { const m = read<DlMeta>(DL, {}); if (m[it.id] && !m[it.id].keep) { m[it.id].keep = true; write(DL, m); } }
      return true;
    }
    if (savingRef.current.has(it.id) || !navigator.onLine) return false;
    const conn = (navigator as { connection?: { saveData?: boolean; type?: string } }).connection;
    if (!keep && (conn?.saveData || (wifiRef.current && conn?.type === 'cellular'))) return false;
    savingRef.current.add(it.id); setSaving(new Set(savingRef.current));
    try {
      const res = await fetch(streamUrl(it.id), { signal: AbortSignal.timeout(keep ? 1_800_000 : 600_000) });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      if (!blob.size) throw new Error('empty');
      const cache = await caches.open(AUDIO_CACHE);
      await cache.put(streamUrl(it.id), new Response(blob, { headers: { 'Content-Type': res.headers.get('content-type') || 'audio/mpeg', 'Content-Length': String(blob.size) } }));
      // Its cover too, so the list is not grey squares offline (the worker keeps these).
      for (const w of [160, 640] as const) { const u = mediaThumbUrl(it.coverUrl ?? it.previewUrl, w); if (u) void fetch(u).catch(() => {}); }
      const meta = read<DlMeta>(DL, {});
      meta[it.id] = { at: Date.now(), size: blob.size, ...(keep ? { keep: true } : {}) };
      setSaved(s => new Set(s).add(it.id));
      void navigator.storage?.persist?.().catch(() => false); // or the phone may clear it under pressure
      await evict(meta);
      return true;
    } catch (e) {
      // A full device is the one failure the listener can act on: say so.
      if ((e as Error)?.name === 'QuotaExceededError') flash(t('مساحة الجهاز امتلأت — احذف بعض المحفوظ من الإعدادات', 'Device storage is full — delete some saved tracks in settings'));
      return false; // otherwise retried the next time it plays
    }
    finally { savingRef.current.delete(it.id); setSaving(new Set(savingRef.current)); }
  }, [evict]); // eslint-disable-line react-hooks/exhaustive-deps

  // «تحميل الكل» for a category: one file at a time (a phone on 4G must not open twelve
  // downloads at once), stoppable, and it says how far it got.
  const [bulk, setBulk] = useState<{ key: string; done: number; total: number } | null>(null);
  const bulkStop = useRef(false);
  const downloadAll = async (key: string, list: Item[]) => {
    if (bulk) { bulkStop.current = true; return; }
    const todo = list.filter(i => !savedRef.current.has(i.id));
    if (!todo.length) { list.forEach(i => void saveTrack(i, true)); flash(t('كلها محفوظة على جهازك', 'All saved on your device')); return; }
    const conn = (navigator as { connection?: { type?: string } }).connection;
    if (conn?.type === 'cellular' && !confirm(t(`تحميل ${countAr(todo.length)} على باقة الموبايل؟`, `Download ${todo.length} tracks over mobile data?`))) return;
    bulkStop.current = false;
    let ok = 0;
    setBulk({ key, done: 0, total: todo.length });
    for (const it of todo) {
      if (bulkStop.current || !navigator.onLine) break;
      if (await saveTrack(it, true)) ok++;
      setBulk({ key, done: ok, total: todo.length });
    }
    list.forEach(i => { if (savedRef.current.has(i.id)) void saveTrack(i, true); });
    setBulk(null);
    flash(ok === todo.length ? t('تم التحميل — تعمل الآن بدون نت', 'Downloaded — they now play offline')
      : t(`تم تحميل ${ok} من ${todo.length}`, `Downloaded ${ok} of ${todo.length}`));
  };
  const downloadOne = async (it: Item) => {
    if (!navigator.onLine) { flash(t('التحميل يحتاج اتصالاً بالإنترنت', 'Downloading needs a connection')); return; }
    if (await saveTrack(it, true)) flash(t('تم التحميل — تعمل بدون نت', 'Downloaded — plays offline'));
    else if (navigator.onLine) flash(t('تعذّر التحميل، حاول مرة أخرى', 'Download failed, try again'));
  };

  useEffect(() => {
    if (!autoSave || !playing || !current || saved.has(current.id) || !online) return;
    const it = current;
    const tm = setTimeout(() => void saveTrack(it), SAVE_AFTER_MS);
    return () => clearTimeout(tm);
  }, [autoSave, playing, current, saved, online, saveTrack]);

  const clearDownloads = async () => {
    if (!confirm(t('حذف كل الصوتيات المحفوظة على هذا الجهاز؟', 'Delete every saved track on this device?'))) return;
    await caches.delete(AUDIO_CACHE).catch(() => {});
    write(DL, {}); setSaved(new Set()); setDlBytes(0);
    flash(t('تم حذف التنزيلات', 'Downloads deleted'));
  };

  // ── sleep timer ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (typeof sleepAt !== 'number') return;
    const a = audio.current;
    const iv = setInterval(() => {
      const left = sleepAt - Date.now();
      if (!a) return;
      if (left <= 0) { a.pause(); a.volume = 1; document.querySelector<HTMLVideoElement>('video[data-zaeer-video]')?.pause(); setSleepAt(null); }
      else if (left < 10_000) a.volume = Math.max(0.05, left / 10_000);
    }, 250);
    return () => { clearInterval(iv); if (a) a.volume = 1; };
  }, [sleepAt]);
  const startSleep = (m: number) => { setSleepAt(Date.now() + m * 60_000); setLastSleep(m); write(SLEEP_LAST, m); popLayer(); };

  // ── lock screen and car ────────────────────────────────────────────────────────
  const act = useRef({ next: goNext, prev: goPrev, seek, jump });
  act.current = { next: goNext, prev: goPrev, seek, jump };
  // While a video is open the lock screen, headset and car belong to it: the audio's
  // handlers are removed (the browser drives the <video> itself) and come back on close.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => { try { navigator.mediaSession.setActionHandler(a, h); } catch { /* unsupported action */ } };
    if (video) {
      (['play', 'pause', 'nexttrack', 'previoustrack', 'seekbackward', 'seekforward', 'seekto'] as MediaSessionAction[]).forEach(k => set(k, null));
      return;
    }
    set('play', () => void audio.current?.play());
    set('pause', () => audio.current?.pause());
    set('nexttrack', () => act.current.next());
    set('previoustrack', () => act.current.prev());
    // On iPhone (lock screen, CarPlay, a car's steering-wheel buttons) a seek handler TAKES
    // THE PLACE of «السابق/التالي»: the buttons become ±15 s and a driver can no longer
    // change the track. So iOS gets track buttons only; Android shows both.
    const ios = isIOS();
    set('seekbackward', ios ? null : d => act.current.jump(-(d.seekOffset ?? 15)));
    set('seekforward', ios ? null : d => act.current.jump(d.seekOffset ?? 15));
    set('seekto', d => { if (d.seekTime != null) act.current.seek(d.seekTime); });
  }, [video]);
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const abs = (u: string) => new URL(u, location.origin).href;
    const v = video ? videos.find(x => x.id === video.id) : null;
    if (v) {
      try {
        const th = mediaThumbUrl(v.coverUrl ?? v.previewUrl, 640);
        navigator.mediaSession.metadata = new MediaMetadata({
          title: name(v), artist: v.category ? catName(v.category) : t('فيديوهات', 'Videos'), album: t('زئير', 'Zaeer'),
          artwork: [...(th ? [{ src: abs(th), sizes: '640x640', type: 'image/webp' }] : []), { src: abs('/zaeer/icon-512.png?v=2'), sizes: '512x512', type: 'image/png' }],
        });
      } catch { /* older browsers */ }
      return;
    }
    if (!current) return;
    const cat = categories.find(c => c.id === current.categoryId);
    try {
      // Several sizes: a car's screen, the lock screen and a watch each take the one they
      // need instead of decoding a 640px picture for a 96px slot.
      const art = current.coverUrl
        ? ([160, 320, 640] as const).map(w => ({ src: abs(mediaThumbUrl(current.coverUrl!, w)!), sizes: `${w}x${w}`, type: 'image/webp' }))
        : [];
      navigator.mediaSession.metadata = new MediaMetadata({
        // A car shows the artist line: the category tells more than the brand.
        title: name(current), artist: cat ? catName(cat) : t('مسلم ليدر', 'Moslim Leader'), album: t('زئير', 'Zaeer'),
        artwork: [
          ...art,
          { src: abs('/zaeer/icon-192.png?v=2'), sizes: '192x192', type: 'image/png' },
          { src: abs('/zaeer/icon-512.png?v=2'), sizes: '512x512', type: 'image/png' },
        ],
      });
    } catch { /* older browsers */ }
  }, [current, isEn, video]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const a = el;
    if (!a || !('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    const upd = () => {
      try { if (Number.isFinite(a.duration) && a.duration > 0) navigator.mediaSession.setPositionState({ duration: a.duration, playbackRate: a.playbackRate, position: Math.min(a.currentTime, a.duration) }); } catch { /* loading */ }
    };
    // A new file: clear the old track's progress at once, or the car shows the previous
    // song's bar until the new one's length is known.
    const clear = () => { try { navigator.mediaSession.setPositionState(); } catch { /* unsupported */ } };
    const evs = ['durationchange', 'ratechange', 'seeked', 'play', 'pause', 'loadedmetadata'];
    evs.forEach(e => a.addEventListener(e, upd));
    a.addEventListener('emptied', clear);
    return () => { evs.forEach(e => a.removeEventListener(e, upd)); a.removeEventListener('emptied', clear); };
  }, [el]);

  // ── likes, share, install ──────────────────────────────────────────────────────
  const liked = (id: number) => likes.includes(id);
  const toggleLike = (id: number) => setLikes(l => { const next = l.includes(id) ? l.filter(x => x !== id) : [id, ...l]; write(LIKES, next); return next; });
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  function flash(m: string) { setToast(m); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2600); }
  async function share(it: Item) {
    // No /en: the installed app's scope is /zaeer, and the language rides on the cookie.
    const url = `${location.origin}/zaeer?play=${it.id}`;
    if (navigator.share) {
      const verb = it.kind === 'video' ? t('شاهد', 'Watch') : t('اسمع', 'Listen to');
      try { await navigator.share({ title: name(it), text: `${verb} «${name(it)}» ${t('على زئير', 'on Zaeer')}`, url }); return; }
      catch (e) { if ((e as Error)?.name === 'AbortError') return; }
    }
    flash(await copyText(url) ? t('تم نسخ الرابط', 'Link copied') : url);
  }

  const [installEvt, setInstallEvt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  const [standalone, setStandalone] = useState(true);
  const [installed, setInstalled] = useState(true); // until measured: never flash an install banner
  const [ios, setIos] = useState(false);
  useEffect(() => {
    const sa = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    setStandalone(sa);
    if (sa) write(INSTALLED, true);
    setInstalled(sa || read<boolean>(INSTALLED, false));
    setIos(/iPhone|iPad|iPod/.test(navigator.userAgent));
    // Chrome on Android: is the app installed although this page is open in the browser?
    const nav = navigator as { getInstalledRelatedApps?: () => Promise<unknown[]> };
    nav.getInstalledRelatedApps?.().then(list => { if (list.length) { setInstalled(true); write(INSTALLED, true); } }).catch(() => {});
    const h = (e: Event) => {
      // Chrome offers to install only what is NOT installed — so this also clears a stale flag
      // (the app was removed from the home screen).
      e.preventDefault(); setInstallEvt(e as Event & { prompt: () => Promise<void> });
      if (!sa) { setInstalled(false); write(INSTALLED, false); }
    };
    const done = () => { setInstalled(true); write(INSTALLED, true); setInstallEvt(null); };
    window.addEventListener('beforeinstallprompt', h);
    window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', h); window.removeEventListener('appinstalled', done); };
  }, []);
  // Offer installing only where it can happen: Chrome's prompt arrived, or iOS (Add to Home
  // Screen). Elsewhere (desktop Firefox, an in-app browser) the steps would be wrong.
  const canInstall = !installed && (!!installEvt || ios);
  const install = async () => { if (installEvt) { await installEvt.prompt(); setInstallEvt(null); popLayer(); } };
  const hideInstall = () => { setInstallHidden(true); write(INSTALL_X, true); };

  // ── updates ────────────────────────────────────────────────────────────────────
  // The page knows the build it was rendered with; the server says which build it runs now.
  // When they differ a new version is waiting — the app offers it and never reloads by itself
  // (that would cut off what is playing).
  const [updateReady, setUpdateReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const wantsUpdateCheck = useRef(false);
  const lastCheck = useRef(0);
  const checkUpdate = useCallback(async (manual = false): Promise<boolean | null> => {
    if (!navigator.onLine || version === 'dev') return null;
    if (!manual && Date.now() - lastCheck.current < 60_000) return null;
    lastCheck.current = Date.now();
    try {
      const r = await fetch('/api/zaeer/version', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      const d = await r.json() as { version?: string };
      const fresh = !!d.version && d.version !== version;
      if (fresh) setUpdateReady(true);
      return fresh;
    } catch { return null; }
  }, [version]);
  useEffect(() => {
    const first = setTimeout(async () => {
      const r = await checkUpdate(true);
      if (wantsUpdateCheck.current) { wantsUpdateCheck.current = false; if (r === false) flash(t('زئير على أحدث نسخة', 'Zaeer is up to date')); }
    }, 1500);
    const onVis = () => { if (document.visibilityState === 'visible') void checkUpdate(); };
    document.addEventListener('visibilitychange', onVis);
    // A new service worker took over (it changed on the server): the page is older than it.
    const hadController = !!navigator.serviceWorker?.controller;
    const onCtl = () => { if (hadController) setUpdateReady(true); };
    navigator.serviceWorker?.addEventListener('controllerchange', onCtl);
    return () => { clearTimeout(first); document.removeEventListener('visibilitychange', onVis); navigator.serviceWorker?.removeEventListener('controllerchange', onCtl); };
  }, [checkUpdate]); // eslint-disable-line react-hooks/exhaustive-deps
  const applyUpdate = async () => {
    save();
    try { const reg = await navigator.serviceWorker?.getRegistration('/zaeer'); await reg?.update(); } catch { /* reload anyway */ }
    // Leave the layers' history entries first, or the next back presses after the reload
    // land on dead entries and seem to do nothing.
    const n = layers.current.length;
    if (n) {
      layers.current = []; pendingBack.current = 0;
      window.addEventListener('popstate', () => location.reload(), { once: true });
      history.go(-n);
    } else location.reload(); // the worker answers navigations network-first: the new build
  };
  const manualCheck = async () => {
    setChecking(true);
    const r = await checkUpdate(true);
    setChecking(false);
    if (r === false) flash(t('زئير على أحدث نسخة', 'Zaeer is up to date'));
    else if (r === null) flash(t('تعذّر التحقق — تأكد من الاتصال', 'Could not check — are you online?'));
  };

  // ── the listener's order ───────────────────────────────────────────────────────
  const reorder = (key: string, ids: number[]) => {
    if (orderHint) { setOrderHint(false); write(HINT_ORDER, true); }
    if (key === 'fav') { setLikes(ids); write(LIKES, ids); }
    else setOrders(o => { const n = { ...o, [key]: ids }; write(ORDER, n); return n; });
    // The list playing now follows at once, so «التالي» is the next in the new order.
    setQueue(q => (q.length === ids.length && ids.every(id => q.includes(id)) ? ids : q));
  };
  const resetOrder = (key: string | 'all') => {
    setOrders(o => {
      const n = key === 'all' ? {} : { ...o }; if (key !== 'all') delete n[key];
      write(ORDER, n);
      const restored = key === 'all' ? null : (key === 'misc' ? baseLoose : baseShelves.find(sh => String(sh.cat.id) === key)?.items)?.map(i => i.id);
      if (restored) setQueue(q => (q.length === restored.length && restored.every(id => q.includes(id)) ? restored : q));
      return n;
    });
  };

  // ── the tab bar ────────────────────────────────────────────────────────────────
  const tabs = useMemo(() => [
    // Categories right after Home — on a phone what follows them is off screen.
    { key: 'home' as Tab, label: t('الرئيسية', 'Home'), icon: 'home' as const },
    ...shelves.map(s => ({ key: s.cat.id as Tab, label: catName(s.cat), icon: null })),
    ...(loose.length ? [{ key: 'misc' as Tab, label: t('منوعات', 'More'), icon: null }] : []),
    ...(videos.length ? [{ key: 'video' as Tab, label: t('فيديوهات', 'Videos'), icon: 'video' as const }] : []),
  ], [shelves, loose, videos.length, isEn]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  useLayoutEffect(() => { tabRefs.current.get(String(tab))?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [tab]);

  // ── arranging a list by hand ───────────────────────────────────────────────────
  // The grip drags at once; a finger pressed and HELD on a row (400ms) drags too, while a
  // quick swipe still scrolls; a mouse drags any row after 6px. Positions are read on
  // WINDOW (React moves the row's node as the order changes). The row's new place is the
  // count of OTHER rows whose middle is above the finger. A tap that ended a drag does not play.
  const listRef = useRef<HTMLUListElement | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const dragRef = useRef<{ id: number; key: string; ids: number[] } | null>(null);
  const noClickUntil = useRef(0);
  const beginDrag = (id: number, key: string, ids: number[]) => {
    dragRef.current = { id, key, ids };
    setDragId(id);
    try { navigator.vibrate?.(15); } catch { /* not supported */ }
  };
  const endDrag = () => {
    if (dragRef.current) noClickUntil.current = Date.now() + 400;
    dragRef.current = null; setDragId(null);
  };
  const placeAt = (y: number) => {
    const d = dragRef.current; const list = listRef.current;
    if (!d || !list) return;
    const sc = document.getElementById('zaeer-scroll');
    if (sc) { const box = sc.getBoundingClientRect(); if (y < box.top + 50) sc.scrollBy(0, -14); else if (y > box.bottom - 110) sc.scrollBy(0, 14); }
    let k = 0;
    list.querySelectorAll<HTMLElement>('li[data-id]').forEach(li => {
      if (Number(li.dataset.id) === d.id) return;
      const r = li.getBoundingClientRect();
      if (r.top + r.height / 2 < y) k++;
    });
    const rest = d.ids.filter(x => x !== d.id);
    const next = [...rest.slice(0, k), d.id, ...rest.slice(k)];
    if (next.join() !== d.ids.join()) { d.ids = next; reorder(d.key, next); }
  };
  const onRowPointerDown = (e: React.PointerEvent, id: number, key: string, ids: number[]) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const y0 = e.clientY; let started = false;
    const mv = (ev: PointerEvent) => {
      if (!started) { if (Math.abs(ev.clientY - y0) < 6) return; started = true; beginDrag(id, key, ids); }
      ev.preventDefault(); lastY.current = ev.clientY; placeAt(ev.clientY);
    };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); endDrag(); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  // A finger: the grip drags at once. On a row, a HOLD only arms the drag (the row lifts);
  // it starts when the finger then moves. Lifted without moving, it was a slow tap — and a
  // child's tap is often slow — so it plays.
  const onRowTouchStart = (e: React.TouchEvent, id: number, key: string, ids: number[], holdMs: number) => {
    if (e.touches.length !== 1) return;
    const x0 = e.touches[0].clientX, y0 = e.touches[0].clientY;
    let armed = !holdMs;
    let timer = holdMs ? window.setTimeout(() => {
      timer = 0; armed = true; setDragId(id);
      try { navigator.vibrate?.(15); } catch { /* not supported */ }
    }, holdMs) : 0;
    if (!holdMs) beginDrag(id, key, ids);
    const cleanup = () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('touchmove', mv); window.removeEventListener('touchend', end); window.removeEventListener('touchcancel', end);
    };
    function mv(ev: TouchEvent) {
      const pt = ev.touches[0];
      const moved = Math.hypot(pt.clientX - x0, pt.clientY - y0);
      if (!armed) { if (moved > 8) cleanup(); return; } // a scroll, not a drag
      ev.preventDefault();
      if (!dragRef.current) { if (moved < 6) return; dragRef.current = { id, key, ids }; }
      lastY.current = pt.clientY; placeAt(pt.clientY);
    }
    function end() { cleanup(); if (dragRef.current) endDrag(); else setDragId(null); }
    window.addEventListener('touchmove', mv, { passive: false });
    window.addEventListener('touchend', end); window.addEventListener('touchcancel', end);
  };
  // A finger held still at the top or bottom edge keeps the list scrolling.
  const lastY = useRef(0);
  useEffect(() => {
    if (dragId == null) return;
    let raf = 0;
    const tick = () => {
      const sc = document.getElementById('zaeer-scroll');
      if (dragRef.current && sc && lastY.current) {
        const box = sc.getBoundingClientRect();
        if (lastY.current < box.top + 50 || lastY.current > box.bottom - 110) placeAt(lastY.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); lastY.current = 0; };
  }, [dragId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── rows ───────────────────────────────────────────────────────────────────────
  const cover = (it: Item, size: 160 | 320 | 640, className = '') => {
    const s = mediaThumbUrl(it.coverUrl ?? it.previewUrl, size);
    return s
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={s} alt="" loading="lazy" className={`object-cover bg-[#1c1c24] ${className}`} />
      : <span className={`flex items-center justify-center bg-gradient-to-br from-[#F5C518] to-[#b8860b] text-[#0b0b0f] ${className}`}><Icon name="audio" size={size === 160 ? 20 : 36} /></span>;
  };
  const status = (id: number) => saving.has(id)
    ? <span className="w-6 flex justify-center text-[#F5C518]" title={t('جارٍ الحفظ للاستماع بدون نت', 'Saving for offline')} aria-label={t('جارٍ الحفظ', 'Saving')}><Icon name="download" size={16} className="animate-pulse" /></span>
    : saved.has(id)
      ? <span className="w-6 flex justify-center text-[#F5C518]" title={t('محفوظة — تعمل بدون نت', 'Saved — plays offline')} aria-label={t('محفوظة على الجهاز', 'Saved on device')}><Icon name="check" size={16} /></span>
      : online
        ? <button type="button" onClick={() => void downloadOne(byId.get(id)!)} onTouchStart={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}
            aria-label={t('تحميل للاستماع بدون نت', 'Download for offline')} title={t('تحميل للاستماع بدون نت', 'Download for offline')}
            className="w-9 h-11 shrink-0 flex items-center justify-center text-white/40 active:text-[#F5C518]"><Icon name="download" size={17} /></button>
        : <span className="w-6" aria-hidden />;

  const row = (it: Item, list: number[], n: number, opts: { showCat?: boolean; onPick?: () => void; arrangeKey?: string } = {}) => {
    const on = it.id === currentId;
    const ok = available(it.id);
    const key = opts.arrangeKey;
    const canArrange = !!key && list.length > 1;
    const dragging = dragId === it.id;
    return (
      <li key={it.id} data-id={it.id}
        onPointerDown={canArrange ? e => onRowPointerDown(e, it.id, key!, list) : undefined}
        onTouchStart={canArrange ? e => onRowTouchStart(e, it.id, key!, list, 400) : undefined}
        onContextMenu={canArrange ? e => e.preventDefault() : undefined}
        className={`flex items-center gap-1 rounded-xl transition select-none [-webkit-touch-callout:none] ${dragging ? 'relative z-10 scale-[1.02] bg-[#F5C518]/25 ring-2 ring-[#F5C518] shadow-2xl' : on ? 'bg-white/10' : ''} ${ok ? '' : 'opacity-45'}`}>
        <button type="button" aria-current={on ? 'true' : undefined}
          onKeyDown={canArrange ? e => {
            // Keyboard path: Alt + ↑/↓ moves the focused row.
            if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
            e.preventDefault();
            const i = list.indexOf(it.id); const j = e.key === 'ArrowUp' ? i - 1 : i + 1;
            if (j < 0 || j >= list.length) return;
            const next = [...list]; [next[i], next[j]] = [next[j], next[i]]; reorder(key!, next);
          } : undefined}
          onClick={() => {
            if (Date.now() < noClickUntil.current) return;
            if (!ok) { flash(t('هذه المادة غير محمّلة على جهازك — اتصل بالإنترنت لتشغيلها', 'Not saved on this device — connect to play it')); return; }
            play(it.id, list); opts.onPick?.();
          }}
          className="flex-1 min-w-0 flex items-center gap-3 p-2 text-start rounded-xl active:bg-white/10">
          <span className={`w-6 flex justify-center text-xs tabular-nums ${on ? 'text-[#F5C518]' : 'text-white/55'}`}>
            {on && failedId === it.id ? <Icon name="alert" size={15} /> : on && loading ? <Icon name="loader" size={15} spin /> : on && playing ? <Bars /> : n}
          </span>
          {cover(it, 160, 'w-12 h-12 rounded-lg shrink-0')}
          <span className="flex-1 min-w-0">
            <span className={`block text-[15px] font-bold truncate ${on ? 'text-[#F5C518]' : 'text-white'}`}>{name(it)}</span>
            <span className="block text-xs text-white/60 truncate">
              {opts.showCat && it.category ? `${catName(it.category)} · ` : ''}{formatDuration(it.durationSec) || ''}
              {listens(it) > 0 && <>{formatDuration(it.durationSec) || (opts.showCat && it.category) ? ' · ' : ''}{listenLabel(listens(it), isEn)}</>}
              {!ok && ` · ${t('غير محمّلة', 'not saved')}`}
            </span>
          </span>
        </button>
        {status(it.id)}
        <button type="button" onClick={() => toggleLike(it.id)} aria-pressed={liked(it.id)}
          onTouchStart={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}
          aria-label={liked(it.id) ? t('أزل من المفضلة', 'Remove from favourites') : t('أضف للمفضلة', 'Add to favourites')}
          className={`w-11 h-11 shrink-0 flex items-center justify-center ${liked(it.id) ? 'text-[#F5C518]' : 'text-white/45'}`}>
          <Icon name="heart" size={20} fill={liked(it.id) ? 'currentColor' : 'none'} />
        </button>
        {canArrange && (
          <span aria-hidden title={t('اسحب لتغيير الترتيب', 'Drag to reorder')}
            onTouchStart={e => { e.stopPropagation(); onRowTouchStart(e, it.id, key!, list, 0); }}
            onPointerDown={e => { if (e.pointerType !== 'touch') { e.stopPropagation(); onRowPointerDown(e, it.id, key!, list); } }}
            className="shrink-0 w-11 h-12 -ms-2 flex items-center justify-center text-white/35 cursor-grab touch-none">
            <Icon name="grip" size={18} />
          </span>
        )}
      </li>
    );
  };

  // ── videos ─────────────────────────────────────────────────────────────────────
  // Their own tab, one chip per video category (no mixed «الكل», like the audio). A video
  // plays in a full-screen layer and pauses the audio; it is not saved for offline (too big).
  const videoShelves = useMemo(() => {
    const list = videoCategories.map(c => ({ key: String(c.id), label: catName(c), items: videos.filter(v => v.categoryId === c.id) })).filter(x => x.items.length);
    const rest = videos.filter(v => !list.some(x => x.items.includes(v)));
    return rest.length ? [...list, { key: 'misc', label: t('منوعات', 'More'), items: rest }] : list;
  }, [videos, videoCategories, isEn]); // eslint-disable-line react-hooks/exhaustive-deps
  const [videoCat, setVideoCat] = useState<string | null>(null);
  const vShelf = videoShelves.find(x => x.key === videoCat) ?? videoShelves[0];
  const videoById = useMemo(() => new Map(videos.map(v => [v.id, v])), [videos]);
  const openVideo = (v: Item, list: number[]) => {
    if (!online) { flash(t('الفيديوهات تحتاج اتصالاً بالإنترنت', 'Videos need an internet connection')); return; }
    audio.current?.pause();
    if (video) setVideo({ id: v.id, list });
    else { setVideo({ id: v.id, list }); pushLayer(() => setVideo(null)); }
  };
  const videoListFor = (v: Item) => (videoShelves.find(x => x.items.includes(v))?.items ?? [v]).map(x => x.id);
  const newestVideos = useMemo(() => [...videos].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10), [videos]);

  // ── the selected tab ───────────────────────────────────────────────────────────
  const shelf = typeof tab === 'number' ? shelves.find(s => s.cat.id === tab) : null;
  const tabItems = tab === 'fav' ? likes.map(id => byId.get(id)).filter((x): x is Item => !!x) : tab === 'misc' ? loose : shelf?.items ?? [];
  const tabIds = tabItems.map(i => i.id);
  const tabKey = typeof tab === 'number' ? String(tab) : tab;
  const customOrder = tab !== 'fav' && tab !== 'home' && tab !== 'video' && !!orders[tabKey]?.length;
  const firstPlayable = tabItems.find(i => available(i.id));
  const recentItems = recent.map(id => byId.get(id)).filter((x): x is Item => !!x).slice(0, 12);

  // «الرئيسية»
  // No «أكمل الاستماع» card anywhere (the owner's rule): it kept an old track on screen
  // after another was chosen and confused listeners. A long story still resumes silently.
  const NEW_DAYS = 30;
  const newest = useMemo(() => [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12), [items]);
  const isNew = (i: Item) => Date.now() - Date.parse(i.createdAt) < NEW_DAYS * 864e5;
  const mine = useMemo(() => Object.entries(plays).filter(([id, n]) => n >= 2 && byId.has(Number(id)))
    .sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id]) => byId.get(Number(id))!), [plays, byId]);
  const popular = useMemo(() => [...items].filter(i => i.viewCount > 0).sort((a, b) => b.viewCount - a.viewCount).slice(0, 10), [items]);
  const pickFromHome = (it: Item) => {
    if (!available(it.id)) { flash(t('هذه المادة غير محمّلة على جهازك — اتصل بالإنترنت لتشغيلها', 'Not saved on this device — connect to play it')); return; }
    play(it.id, queueFor(it)); // a track always plays through its own category
  };
  const card = (it: Item, badge?: string) => {
    const on = it.id === currentId;
    return (
      <li key={it.id} className="shrink-0 w-[132px]">
        <button type="button" onClick={() => pickFromHome(it)} aria-current={on ? 'true' : undefined} className={`block w-full text-start ${available(it.id) ? '' : 'opacity-45'}`}>
          <span className="relative block">
            {cover(it, 320, `w-[132px] h-[132px] rounded-2xl ${on ? 'ring-2 ring-[#F5C518]' : ''}`)}
            {badge && <span className="absolute top-2 start-2 px-2 py-0.5 rounded-full bg-[#F5C518] text-[#0b0b0f] text-[10px] font-black">{badge}</span>}
            {on && playing && <span className="absolute bottom-2 end-2 w-8 h-8 rounded-full bg-[#0b0b0f]/80 text-[#F5C518] flex items-center justify-center"><Bars /></span>}
          </span>
          <span className={`block mt-2 text-sm font-bold leading-snug line-clamp-2 ${on ? 'text-[#F5C518]' : 'text-white'}`}>{name(it)}</span>
          {(it.category || listens(it) > 0) && (
            <span className="block text-[11px] text-white/55 truncate">
              {it.category ? catName(it.category) : ''}{it.category && listens(it) > 0 ? ' · ' : ''}{listens(it) > 0 ? listenLabel(listens(it), isEn) : ''}
            </span>
          )}
        </button>
      </li>
    );
  };
  const rail = (title: string, icon: 'sparkle' | 'trend' | 'clock' | 'heart', list: Item[], badge?: (i: Item) => string | undefined) => list.length > 0 && (
    <section className="mb-7">
      <h3 className="flex items-center gap-2 text-base font-black text-white mb-3"><Icon name={icon} size={18} className="text-[#F5C518]" />{title}</h3>
      <ul className="flex gap-3 overflow-x-auto -mx-3 px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{list.map(i => card(i, badge?.(i)))}</ul>
    </section>
  );
  const ranked = (title: string, list: Item[]) => list.length > 0 && (
    <section className="mb-7">
      <h3 className="flex items-center gap-2 text-base font-black text-white mb-2"><Icon name="trend" size={18} className="text-[#F5C518]" />{title}</h3>
      <ul className="space-y-0.5">{list.slice(0, 5).map((it, n) => row(it, queueFor(it), n + 1, { showCat: true }))}</ul>
    </section>
  );

  const videoCard = (v: Item, list: number[], fresh = false) => {
    const thumb = mediaThumbUrl(v.coverUrl ?? v.previewUrl, 640);
    return (
      <button type="button" onClick={() => openVideo(v, list)} className={`block w-full text-start ${online ? '' : 'opacity-45'}`}>
        <span className="relative block aspect-video rounded-2xl overflow-hidden bg-[#1c1c24]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {thumb ? <img src={thumb} alt="" loading="lazy" className="w-full h-full object-cover" /> : <span className="w-full h-full flex items-center justify-center text-white/40"><Icon name="video" size={36} /></span>}
          {thumb && <span className="absolute inset-0 flex items-center justify-center"><span className="w-12 h-12 rounded-full bg-black/55 text-white flex items-center justify-center"><Icon name="play" size={22} /></span></span>}
          {fresh && <span className="absolute top-2 start-2 px-2 py-0.5 rounded-full bg-[#F5C518] text-[#0b0b0f] text-[10px] font-black">{t('جديد', 'New')}</span>}
          {formatDuration(v.durationSec) && <span dir="ltr" className="absolute bottom-2 end-2 px-1.5 py-0.5 rounded-md bg-black/70 text-[11px] font-bold tabular-nums">{formatDuration(v.durationSec)}</span>}
        </span>
        <span className="block mt-2 text-sm font-bold leading-snug line-clamp-2 text-white">{name(v)}</span>
      </button>
    );
  };
  const videoTab = (
    <section id="zaeer-tabpanel" role="tabpanel">
      <h2 className="text-xl font-black text-white mb-3">{t('فيديوهات', 'Videos')}</h2>
      {videoShelves.length > 1 && (
        <div className="flex gap-2 overflow-x-auto -mx-3 px-3 mb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {videoShelves.map(x => (
            <button key={x.key} type="button" onClick={() => setVideoCat(x.key)} aria-pressed={x === vShelf}
              className={`shrink-0 h-9 px-4 rounded-full text-[13px] font-bold whitespace-nowrap ${x === vShelf ? 'bg-white text-[#0b0b0f]' : 'bg-white/[0.08] text-white/85'}`}>{x.label}</button>
          ))}
        </div>
      )}
      {!online && <p className="text-xs text-amber-300 mb-3">{t('الفيديوهات تحتاج اتصالاً بالإنترنت.', 'Videos need an internet connection.')}</p>}
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5">
        {vShelf?.items.map(v => <li key={v.id}>{videoCard(v, vShelf.items.map(x => x.id), isNew(v))}</li>)}
      </ul>
    </section>
  );

  const savedItems = items.filter(i => saved.has(i.id));
  const home = (
    <section id="zaeer-tabpanel" role="tabpanel">
      {!online && (
        <section className="mb-7">
          <h3 className="flex items-center gap-2 text-base font-black text-white mb-2"><Icon name="download" size={18} className="text-[#F5C518]" />{t('محفوظ على جهازك', 'Saved on your device')}</h3>
          {savedItems.length
            ? <ul className="space-y-0.5">{savedItems.map((it, n) => row(it, savedItems.map(x => x.id), n + 1, { showCat: true }))}</ul>
            : <p className="text-sm text-white/60 leading-relaxed">{t('لا يوجد شيء محفوظ بعد. لما ترجع للإنترنت اضغط زر التحميل بجانب أي مادة، أو «تحميل الكل» في أي تصنيف.', 'Nothing saved yet. When you are back online, press the download button beside a track, or «download all» in a category.')}</p>}
        </section>
      )}
      {rail(t('أحدث ما نزل', 'Just added'), 'sparkle', newest, i => (isNew(i) ? t('جديد', 'New') : undefined))}
      {shelves.length + (loose.length ? 1 : 0) > 0 && (
        <section className="mb-7">
          <h3 className="text-base font-black text-white mb-3">{t('التصنيفات', 'Categories')}</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {[...shelves.map(sh => ({ key: sh.cat.id as Tab, label: catName(sh.cat), first: sh.items[0], n: sh.items.length })),
              ...(loose.length ? [{ key: 'misc' as Tab, label: t('منوعات', 'More'), first: loose[0], n: loose.length }] : [])].map(c => (
              <button key={String(c.key)} type="button" onClick={() => chooseTab(c.key)} className="flex items-center gap-2.5 p-2 rounded-2xl bg-white/[0.07] text-start active:bg-white/15">
                {c.first ? cover(c.first, 160, 'w-12 h-12 rounded-xl shrink-0') : null}
                <span className="min-w-0">
                  <span className="block text-sm font-black text-white truncate">{c.label}</span>
                  <span className="block text-[11px] text-white/55">{t(countAr(c.n), `${c.n} ${c.n === 1 ? 'track' : 'tracks'}`)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      {newestVideos.length > 0 && (
        <section className="mb-7">
          <div className="flex items-center justify-between mb-3">
            <h3 className="flex items-center gap-2 text-base font-black text-white"><Icon name="video" size={18} className="text-[#F5C518]" />{t('أحدث الفيديوهات', 'New videos')}</h3>
            <button type="button" onClick={() => chooseTab('video')} className="text-xs font-bold text-[#F5C518] min-h-[44px] px-3">{t('المزيد', 'See all')}</button>
          </div>
          <ul className="flex gap-3 overflow-x-auto -mx-3 px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {newestVideos.map(v => <li key={v.id} className="shrink-0 w-[220px]">{videoCard(v, videoListFor(v), isNew(v))}</li>)}
          </ul>
        </section>
      )}
      {rail(t('أكثر ما تسمعه', 'Your most played'), 'heart', mine)}
      {ranked(t('الأكثر استماعاً', 'Most played'), popular)}
      {rail(t('استمعت مؤخراً', 'Recently played'), 'clock', recentItems)}
      {!items.length && <p className="text-center text-white/60 py-20">{t('لا توجد صوتيات بعد — قريباً بإذن الله.', 'Nothing yet — coming soon.')}</p>}
    </section>
  );

  const body = tab === 'home' ? home : tab === 'video' ? videoTab : (
    <section id="zaeer-tabpanel" role="tabpanel">
      <div className="flex items-center gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-black text-white truncate">{tab === 'fav' ? t('المفضلة', 'Favourites') : tab === 'misc' ? t('منوعات', 'More') : shelf ? catName(shelf.cat) : ''}</h2>
          <p className="text-xs text-white/60">{t(countAr(tabItems.length), `${tabItems.length} ${tabItems.length === 1 ? 'track' : 'tracks'}`)}</p>
        </div>
        {tabItems.length > 0 && <>
          {(() => {
            const all = tabItems.every(i => saved.has(i.id));
            const mineBulk = bulk?.key === tabKey;
            if (!online && !all) return null;
            return (
              <button type="button" onClick={() => void downloadAll(tabKey, tabItems)} disabled={!!bulk && !mineBulk}
                aria-label={mineBulk ? t('إيقاف التحميل', 'Stop downloading') : all ? t('كلها محفوظة على جهازك', 'All saved on your device') : t('تحميل الكل للاستماع بدون نت', 'Download all for offline')}
                className={`h-11 min-w-11 px-2.5 rounded-full flex items-center justify-center gap-1 text-xs font-black tabular-nums disabled:opacity-40 ${all ? 'bg-[#F5C518]/15 text-[#F5C518]' : 'bg-white/10 text-white'}`}>
                {mineBulk ? <><Icon name="loader" size={16} spin /><span dir="ltr">{bulk!.done}/{bulk!.total}</span></>
                  : all ? <Icon name="check" size={18} /> : <Icon name="download" size={18} />}
              </button>
            );
          })()}
          <button type="button" onClick={() => { if (tabItems.length > 1) { setShuffle(true); setSeed(newSeed()); const pool = tabItems.filter(i => available(i.id)); const pick = pool[Math.floor(Math.random() * pool.length)]; if (pick) play(pick.id, tabIds); } }}
            aria-label={t('تشغيل عشوائي', 'Shuffle play')} className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center"><Icon name="shuffle" size={19} /></button>
          <button type="button" onClick={() => { if (firstPlayable) { setShuffle(false); play(firstPlayable.id, tabIds); } }}
            className="h-11 px-5 rounded-full bg-[#F5C518] text-[#0b0b0f] font-black text-sm inline-flex items-center gap-2"><Icon name="play" size={18} />{t('تشغيل', 'Play')}</button>
        </>}
      </div>
      {tabItems.length > 1 && (orderHint || customOrder) && (
        <div className="flex items-center justify-between gap-2 mb-2">
          {orderHint ? <p className="text-[11px] text-white/50 flex items-center gap-1"><Icon name="grip" size={13} />{t('رتّبها بنفسك: اسحب من النقاط', 'Arrange it yourself: drag the dots')}</p> : <span />}
          {customOrder && <button type="button" onClick={() => resetOrder(tabKey)} className="shrink-0 h-11 px-3 rounded-full bg-white/10 text-xs font-bold inline-flex items-center gap-1"><Icon name="undo" size={13} />{t('الترتيب الأصلي', 'Original order')}</button>}
        </div>
      )}

      {tabItems.length ? (
        <ul ref={listRef} className="space-y-0.5">{tabItems.map((it, n) => row(it, tabIds, n + 1, { showCat: tab === 'fav', arrangeKey: tabKey }))}</ul>
      ) : tab === 'fav' ? (
        <p className="text-sm text-white/60 py-8 text-center leading-relaxed">{t('اضغط القلب بجانب أي مادة لتجدها هنا.', 'Tap the heart beside any track to keep it here.')}</p>
      ) : (
        <p className="text-sm text-white/60 py-8 text-center">{t('لا توجد مواد هنا بعد.', 'Nothing here yet.')}</p>
      )}
    </section>
  );

  const q = norm(query);
  const results = useMemo(() => (q ? searchIndex.filter(s => s.key.includes(q)).map(s => byId.get(s.id)!) : []), [q, searchIndex, byId]);
  const repeatLabel = repeat === 'off' ? t('التكرار: متوقف', 'Repeat: off') : repeat === 'all' ? t('التكرار: القائمة كلها', 'Repeat: all') : t('التكرار: هذه المادة', 'Repeat: this track');
  const preloadItem = autoNextId && autoNextId !== currentId && !saved.has(autoNextId) ? byId.get(autoNextId) ?? null : null;
  const fallbackDur = current?.durationSec ?? 0;
  const long = (current?.durationSec ?? 0) >= LONG;
  const currentCat = current?.category && shelves.some(s => s.cat.id === current.categoryId) ? current.category : null;
  const secondary = 'w-11 h-11 rounded-full flex items-center justify-center';

  return (
    <div className="fixed inset-0 z-[60] bg-[#0b0b0f] text-white flex flex-col" dir={isEn ? 'ltr' : 'rtl'} style={{ fontFamily: isEn ? 'Inter, sans-serif' : 'Cairo, sans-serif' }}>
      <style>{`@keyframes zq{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}.zq span{animation:zq .9s ease-in-out infinite;transform-origin:bottom}.zq span:nth-child(2){animation-delay:-.3s}.zq span:nth-child(3){animation-delay:-.6s}@keyframes zsIn{from{opacity:0;transform:scale(.82)}to{opacity:1;transform:scale(1)}}@keyframes zsUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}.zs-logo{animation:zsIn .55s cubic-bezier(.2,.9,.3,1.2) both}.zs-name{animation:zsUp .45s .25s ease-out both}@media (prefers-reduced-motion:reduce){.zq span,.zs-logo,.zs-name{animation:none}}`}</style>
      {splash !== 'off' && (
        <div aria-hidden className={`fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#0b0b0f] transition-opacity duration-[400ms] ${splash === 'out' ? 'opacity-0 pointer-events-none' : ''}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/zaeer/splash-384.webp" alt="" width={152} height={152} className="zs-logo w-[152px] h-[152px] drop-shadow-[0_0_40px_rgba(245,197,24,0.25)]" />
          <div className="zs-name mt-5 text-center">
            <div className="text-3xl font-black leading-none" style={{ fontFamily: 'Cairo, sans-serif' }}>زئير</div>
            <div className="mt-2 text-xs font-bold tracking-[0.4em] text-[#F5C518]/80" dir="ltr" style={{ fontFamily: 'Inter, sans-serif' }}>ZAEER</div>
          </div>
        </div>
      )}
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={onPlay}
        onPause={onPause}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onCanPlay={() => setLoading(false)}
        onError={onError}
        onEnded={onEnded}
      />
      {preloadItem && online && <Preloader key={preloadItem.id} el={el} url={preloadItem.url} />}

      {/* header */}
      <header className="shrink-0 flex items-center gap-2 px-3 pt-[max(8px,env(safe-area-inset-top))] pb-1 bg-[#0b0b0f]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/zaeer/icon-192.png?v=2" alt="" width={34} height={34} className="w-[34px] h-[34px] rounded-xl" />
        <h1 className="flex-1 text-lg font-black leading-none">{t('زئير', 'Zaeer')}</h1>
        {/* «المفضلة» is a heart up here, not a tab (the owner's rule): a second press goes home. */}
        <button type="button" onClick={() => chooseTab(tab === 'fav' ? 'home' : 'fav')} aria-pressed={tab === 'fav'} aria-label={t('المفضلة', 'Favourites')}
          className={`relative w-11 h-11 rounded-full flex items-center justify-center ${tab === 'fav' ? 'text-[#F5C518] bg-[#F5C518]/10' : 'text-white/85 hover:bg-white/10'}`}>
          <Icon name="heart" size={21} fill={tab === 'fav' ? 'currentColor' : 'none'} />
          {likes.length > 0 && tab !== 'fav' && <span className="absolute top-1.5 end-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F5C518] text-[#0b0b0f] text-[10px] font-black leading-4 text-center tabular-nums" aria-hidden>{likes.length > 99 ? '99+' : likes.length}</span>}
        </button>
        <button type="button" onClick={openSearch} aria-label={t('بحث', 'Search')} className="w-11 h-11 rounded-full flex items-center justify-center text-white/85 hover:bg-white/10"><Icon name="search" size={21} /></button>
        <button type="button" onClick={openSettings} aria-label={t('الإعدادات', 'Settings')} className="relative w-11 h-11 rounded-full flex items-center justify-center text-white/85 hover:bg-white/10">
          <Icon name="settings" size={21} />{updateReady && <span className="absolute top-2 end-2 w-2.5 h-2.5 rounded-full bg-[#F5C518]" aria-hidden />}
        </button>
      </header>

      {/* tabs: one per category; «المفضلة» first */}
      <div className="shrink-0 relative bg-[#0b0b0f] border-b border-white/5">
        <div role="tablist" aria-label={t('التصنيفات', 'Categories')} className="flex gap-2 overflow-x-auto px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map(tb => {
            const on = tb.key === tab;
            return (
              <button key={String(tb.key)} ref={n => { if (n) tabRefs.current.set(String(tb.key), n); }} type="button" role="tab" aria-selected={on} aria-controls="zaeer-tabpanel"
                onClick={() => chooseTab(tb.key)}
                className={`shrink-0 h-11 px-4 rounded-full text-sm font-bold whitespace-nowrap max-w-[12rem] truncate inline-flex items-center gap-1.5 transition ${on ? 'bg-[#F5C518] text-[#0b0b0f]' : 'bg-white/[0.08] text-white/85'}`}>
                {tb.icon && <Icon name={tb.icon} size={16}  />}{tb.label}
              </button>
            );
          })}
        </div>
        <span className={`pointer-events-none absolute inset-y-0 end-0 w-8 ${isEn ? 'bg-gradient-to-l' : 'bg-gradient-to-r'} from-[#0b0b0f] to-transparent`} aria-hidden />
      </div>

      {!online && (
        <p role="status" className="shrink-0 px-4 py-2 text-xs font-bold bg-amber-500/15 text-amber-300 flex items-center gap-2">
          <Icon name="alert" size={15} />{t('أنت غير متصل — المواد المحفوظة على جهازك فقط تعمل', 'You are offline — only tracks saved on this device play')}
        </p>
      )}

      <main id="zaeer-scroll" className="flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-3xl mx-auto px-3 pt-4" style={{ paddingBottom: `calc(${current ? 96 : 24}px + env(safe-area-inset-bottom))` }}>
          {updateReady && (
            <div role="status" className="mb-4 flex items-center gap-2 p-2 ps-3 rounded-2xl border border-[#F5C518]/40 bg-[#F5C518]/15">
              <Icon name="refresh" size={20} className="text-[#F5C518] shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-black">{t('نسخة جديدة من زئير', 'A new version of Zaeer')}</span>
                <span className="block text-xs text-white/65">{t('حدّث الآن لتحصل على آخر التحسينات', 'Update now to get the latest improvements')}</span>
              </span>
              <button type="button" onClick={() => void applyUpdate()} className="h-11 px-4 rounded-full bg-[#F5C518] text-[#0b0b0f] text-xs font-black">{t('تحديث', 'Update')}</button>
            </div>
          )}
          {canInstall && !installHidden && !updateReady && (
            <div className="mb-4 flex items-center gap-2 p-2 ps-3 rounded-2xl border border-[#F5C518]/30 bg-[#F5C518]/10">
              <button type="button" onClick={() => openSheet('install')} className="flex-1 min-w-0 text-start">
                <span className="block text-sm font-black">{t('ثبّت زئير على موبايلك', 'Install Zaeer on your phone')}</span>
                <span className="block text-xs text-white/65">{t('يفتح كتطبيق، ويشتغل والشاشة مقفولة وبدون نت', 'Opens like an app, plays with the screen locked and offline')}</span>
              </button>
              <button type="button" onClick={() => openSheet('install')} className="h-11 px-4 rounded-full bg-[#F5C518] text-[#0b0b0f] text-xs font-black">{t('تثبيت', 'Install')}</button>
              <button type="button" onClick={hideInstall} aria-label={t('إخفاء', 'Dismiss')} className="w-11 h-11 flex items-center justify-center text-white/60"><Icon name="close" size={17} /></button>
            </div>
          )}
          {body}
        </div>
      </main>

      {/* mini player */}
      {current && !full && (
        <div className="fixed inset-x-0 z-[27] px-2" style={{ bottom: 'calc(8px + env(safe-area-inset-bottom))' }}>
          <SwipeAway onDismiss={closePlayer} className="max-w-3xl mx-auto rounded-2xl bg-[#22222c] shadow-2xl overflow-hidden">
            <div className="flex items-center gap-1 p-2">
              <button type="button" onClick={openFull} aria-label={`${t('فتح المشغّل', 'Open player')}: ${name(current)}`} className="flex-1 min-w-0 flex items-center gap-3 text-start">
                {cover(current, 160, 'w-11 h-11 rounded-lg shrink-0')}
                <span className="min-w-0">
                  <span className="block text-sm font-bold truncate">{name(current)}</span>
                  <span className="block text-xs text-white/60 truncate">
                    {failedId === current.id ? <span className="text-amber-300">{t('تعذّر التشغيل — اضغط للمحاولة', 'Could not play — tap to retry')}</span>
                      : sleepAt ? <span className="text-[#F5C518] inline-flex items-center gap-1"><Icon name="moon" size={12} /><SleepLabel at={sleepAt} t={t} /></span>
                        : currentCat ? catName(currentCat) : t('مسلم ليدر', 'Moslim Leader')}
                  </span>
                </span>
              </button>
              <button type="button" onClick={toggle} aria-label={playing ? t('إيقاف مؤقت', 'Pause') : t('تشغيل', 'Play')} className="w-12 h-12 rounded-full bg-white text-[#0b0b0f] flex items-center justify-center shrink-0">
                {loading && playing ? <Icon name="loader" size={20} spin /> : <Icon name={playing ? 'pause' : 'play'} size={20} />}
              </button>
              <button type="button" onClick={goNext} aria-label={t('التالي', 'Next')} className="w-11 h-11 flex items-center justify-center text-white shrink-0" dir="ltr"><Skip size={24} /></button>
              <button type="button" onClick={closePlayer} aria-label={t('إغلاق المشغّل', 'Close player')} className="w-9 h-11 flex items-center justify-center text-white/55 hover:text-white shrink-0"><Icon name="close" size={18} /></button>
            </div>
            <MiniProgress el={el} fallback={fallbackDur} />
          </SwipeAway>
        </div>
      )}

      {/* full player */}
      {current && full && (
        <div role="dialog" aria-modal="true" aria-label={t('المشغّل', 'Player')} className="fixed inset-0 z-20 flex flex-col bg-gradient-to-b from-[#2a2410] via-[#121217] to-[#0b0b0f]">
          <div className="flex items-center justify-between gap-2 px-2 pt-[max(8px,env(safe-area-inset-top))] pb-1">
            <button type="button" onClick={popLayer} aria-label={t('تصغير', 'Minimise')} className="w-11 h-11 flex items-center justify-center text-white/85"><Icon name="down" size={26} /></button>
            <button type="button" disabled={!currentCat}
              onClick={() => { if (currentCat) { chooseTab(currentCat.id); popLayer(); } }}
              className="min-w-0 flex-1 min-h-[44px] text-center text-xs font-bold text-white/70 truncate px-2">
              {currentCat ? <>{t('من', 'From')}: <span className="text-white">{catName(currentCat)}</span></> : t('زئير', 'Zaeer')}
            </button>
            <button type="button" onClick={() => void share(current)} aria-label={t('مشاركة', 'Share')} className="w-11 h-11 flex items-center justify-center text-white/85"><Icon name="share" size={22} /></button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            <div className="min-h-full flex flex-col justify-center max-w-md w-full mx-auto px-6 pb-[max(16px,env(safe-area-inset-bottom))]">
              {cover(current, 640, 'w-full max-w-[42vh] max-h-[42vh] aspect-square rounded-3xl shadow-2xl mx-auto')}
              <div className="flex items-start gap-2 mt-6">
                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-black leading-snug line-clamp-2">{name(current)}</h2>
                  {(isEn ? current.descriptionEn || current.description : current.description) && (
                    <p className="text-[13px] text-white/60 mt-1 line-clamp-2 leading-relaxed">{isEn ? current.descriptionEn || current.description : current.description}</p>
                  )}
                </div>
                <button type="button" onClick={() => toggleLike(current.id)} aria-pressed={liked(current.id)}
                  aria-label={liked(current.id) ? t('أزل من المفضلة', 'Remove from favourites') : t('أضف للمفضلة', 'Add to favourites')}
                  className={`w-12 h-12 flex items-center justify-center shrink-0 ${liked(current.id) ? 'text-[#F5C518]' : 'text-white/60'}`}>
                  <Icon name="heart" size={26} fill={liked(current.id) ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div className="mt-4">
                <Engage id={current.id} s={soc[current.id]} listens={listens(current)} kind="audio" isEn={isEn} t={t} onComments={() => openComments(current.id)} />
              </div>
              {failedId === current.id && (
                <p className="mt-3 text-xs font-bold text-amber-300 flex items-center gap-2"><Icon name="alert" size={15} />
                  {online ? t('تعذّر تشغيل هذه المادة — اضغط تشغيل للمحاولة مرة أخرى', 'Could not play this track — press play to retry') : t('هذه المادة غير محفوظة على جهازك', 'This track is not saved on your device')}
                </p>
              )}
              <Wave key={current.id} el={el} item={current} fallback={fallbackDur} onSeek={seek} label={t('موضع التشغيل', 'Playback position')} />
              <div className="flex items-center justify-center gap-3 mt-3" dir="ltr">
                <button type="button" onClick={goPrev} aria-label={t('السابق', 'Previous')} className="w-14 h-14 flex items-center justify-center text-white"><Skip back /></button>
                {long && <button type="button" onClick={() => jump(-15)} aria-label={t('رجوع 15 ثانية', 'Back 15 seconds')} className="w-12 h-12 flex items-center justify-center text-white/85"><Jump back /></button>}
                <button type="button" onClick={toggle} aria-label={playing ? t('إيقاف مؤقت', 'Pause') : t('تشغيل', 'Play')} className="w-[72px] h-[72px] rounded-full bg-[#F5C518] text-[#0b0b0f] flex items-center justify-center shadow-xl">
                  {loading && playing ? <Icon name="loader" size={30} spin /> : <Icon name={playing ? 'pause' : 'play'} size={32} />}
                </button>
                {long && <button type="button" onClick={() => jump(15)} aria-label={t('تقديم 15 ثانية', 'Forward 15 seconds')} className="w-12 h-12 flex items-center justify-center text-white/85"><Jump /></button>}
                <button type="button" onClick={goNext} aria-label={t('التالي', 'Next')} className="w-14 h-14 flex items-center justify-center text-white"><Skip /></button>
              </div>
              <div className="flex items-center justify-between mt-5" dir="ltr">
                <button type="button" onClick={() => { setShuffle(s => !s); setSeed(newSeed()); setAnchor(currentId); }} aria-pressed={shuffle} aria-label={t('عشوائي', 'Shuffle')} className={`${secondary} ${shuffle ? 'text-[#F5C518] bg-[#F5C518]/10' : 'text-white/60'}`}><Icon name="shuffle" size={21} /></button>
                <button type="button" onClick={() => setRepeat(r => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))} aria-label={repeatLabel} title={repeatLabel} className={`${secondary} ${repeat === 'off' ? 'text-white/60' : 'text-[#F5C518] bg-[#F5C518]/10'}`}><RepeatIcon one={repeat === 'one'} /></button>
                <button type="button" onClick={() => openSheet('sleep')} aria-label={t('مؤقّت النوم', 'Sleep timer')} className={`h-11 min-w-[44px] justify-center px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-bold ${sleepAt ? 'text-[#F5C518] bg-[#F5C518]/10' : 'text-white/60'}`}>
                  <Icon name="moon" size={19} />{sleepAt ? <SleepLabel at={sleepAt} t={t} /> : null}
                </button>
                <button type="button" onClick={() => setRate(r => RATES[(RATES.indexOf(r as typeof RATES[number]) + 1) % RATES.length])}
                  aria-label={`${t('سرعة التشغيل', 'Playback speed')} ${rate}×`} className={`${secondary} text-xs font-black ${rate === 1 ? 'text-white/60' : 'text-[#F5C518] bg-[#F5C518]/10'}`}>{rate}×</button>
                <button type="button" onClick={() => openSheet('queue')} aria-label={t('القائمة', 'Queue')} className={`${secondary} text-white/60`}><Icon name="list" size={21} /></button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* search */}
      {searchOpen && (
        <div role="dialog" aria-modal="true" aria-label={t('بحث', 'Search')} className="fixed inset-0 z-[25] bg-[#0b0b0f] flex flex-col">
          <div className="flex items-center gap-2 px-2 pt-[max(8px,env(safe-area-inset-top))] pb-2 border-b border-white/5">
            <button type="button" onClick={popLayer} aria-label={t('رجوع', 'Back')} className="w-11 h-11 flex items-center justify-center text-white/85"><Icon name="back" size={22} /></button>
            <label className="relative flex-1">
              <span className="sr-only">{t('بحث', 'Search')}</span>
              <input type="search" autoFocus value={query} onChange={e => setQuery(e.target.value)} enterKeyHint="search"
                placeholder={t('ابحث عن قصة أو نشيد…', 'Search stories and nasheeds…')}
                className="w-full h-11 rounded-full bg-white/10 text-white placeholder:text-white/50 px-4 text-[15px] outline-none focus:ring-2 focus:ring-[#F5C518]" />
            </label>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-3" style={{ paddingBottom: `calc(${current ? 96 : 24}px + env(safe-area-inset-bottom))` }}>
            {q ? (
              results.length
                // A result plays through ITS category — search is a way in, not a queue.
                ? <ul className="space-y-0.5 max-w-3xl mx-auto">{results.map((it, n) => row(it, queueFor(it), n + 1, { showCat: true }))}</ul>
                : <p className="text-center text-white/60 py-12 text-sm" role="status">{t('لا نتائج', 'No results')}</p>
            ) : <p className="text-center text-white/50 py-12 text-sm">{t('اكتب اسم قصة أو نشيد أو تصنيف', 'Type a story, nasheed or category')}</p>}
          </div>
        </div>
      )}

      {/* sleep */}
      {sheet === 'sleep' && (
        <BottomSheet label={t('مؤقّت النوم', 'Sleep timer')} onClose={popLayer}>
          {([15, 30, 45, 60] as const).map(m => (
            <button key={m} type="button" onClick={() => startSleep(m)} className="w-full min-h-[48px] px-3 rounded-xl hover:bg-white/5 font-bold flex items-center justify-between text-start">
              {m === 60 ? t('ساعة', '1 hour') : `${m} ${t('دقيقة', 'min')}`}{lastSleep === m && <span className="text-[11px] text-[#F5C518]">{t('آخر اختيار', 'Last used')}</span>}
            </button>
          ))}
          <button type="button" onClick={() => { setSleepAt('end'); popLayer(); }} className="w-full min-h-[48px] text-start px-3 rounded-xl hover:bg-white/5 font-bold">{t('بعد انتهاء هذه المادة', 'At the end of this track')}</button>
          {sleepAt && <button type="button" onClick={() => { setSleepAt(null); popLayer(); }} className="w-full min-h-[48px] text-start px-3 rounded-xl hover:bg-white/5 font-bold text-red-400">{t('إلغاء المؤقّت', 'Turn off')}</button>}
          <p className="text-xs text-white/55 px-3 pt-2">{t('الصوت يخفت تدريجياً في آخر 10 ثوانٍ.', 'The sound fades out over the last 10 seconds.')}</p>
        </BottomSheet>
      )}

      {/* queue */}
      {sheet === 'queue' && current && (
        <BottomSheet label={t('القائمة', 'Queue')} onClose={popLayer} tall>
          <p className="text-xs font-bold text-white/55 px-2 mb-1">{t('يُشغَّل الآن', 'Now playing')}{currentCat ? ` — ${catName(currentCat)}` : ''}</p>
          <ul className="mb-3">{row(current, queue, 1)}</ul>
          {upNext.length ? (
            <>
              <p className="text-xs font-bold text-white/55 px-2 mb-1">{shuffle ? t('التالي (عشوائي)', 'Next (shuffled)') : t('التالي', 'Next')}</p>
              <ul className="space-y-0.5">{upNext.map(id => byId.get(id)).filter((x): x is Item => !!x).map((it, n) => row(it, queue, n + 1, { onPick: popLayer }))}</ul>
            </>
          ) : <p className="text-sm text-white/60 px-2 py-4">{t('هذه آخر مادة في القائمة.', 'This is the last track in the list.')}</p>}
        </BottomSheet>
      )}

      {/* install */}
      {sheet === 'install' && (
        <BottomSheet label={t('تثبيت زئير', 'Install Zaeer')} onClose={popLayer}>
          <div className="flex items-center gap-3 px-2 mb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/zaeer/icon-192.png?v=2" alt="" width={56} height={56} className="w-14 h-14 rounded-2xl" />
            <div>
              <p className="font-black">ZAEER زئير</p>
              <p className="text-xs text-white/60">{t('صوت الأسد — أغاني وقصص مسلم ليدر', "The lion's voice — Moslim Leader's songs and stories")}</p>
            </div>
          </div>
          {installed && !installEvt ? (
            <p className="text-sm text-white/80 px-2 leading-relaxed">{standalone
              ? t('زئير مثبّت على هذا الجهاز.', 'Zaeer is installed on this device.')
              : t('زئير مثبّت بالفعل على جهازك — افتحه من أيقونة «ZAEER زئير» على الشاشة الرئيسية.', 'Zaeer is already installed — open it from the “ZAEER زئير” icon on your home screen.')}</p>
          ) : installEvt ? (
            <button type="button" onClick={() => void install()} className="w-full h-12 rounded-full bg-[#F5C518] text-[#0b0b0f] font-black inline-flex items-center justify-center gap-2"><Icon name="download" size={19} />{t('ثبّت التطبيق', 'Install the app')}</button>
          ) : ios ? (
            <ol className="list-decimal ps-8 pe-3 space-y-2 text-sm leading-relaxed text-white/85">
              <li>{t('افتح هذه الصفحة في Safari.', 'Open this page in Safari.')}</li>
              <li>{t('اضغط زر المشاركة (المربع والسهم) أسفل الشاشة.', 'Tap the Share button (square with an arrow).')}</li>
              <li>{t('اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».', 'Choose “Add to Home Screen”, then “Add”.')}</li>
            </ol>
          ) : (
            <ol className="list-decimal ps-8 pe-3 space-y-2 text-sm leading-relaxed text-white/85">
              <li>{t('افتح هذه الصفحة في Chrome.', 'Open this page in Chrome.')}</li>
              <li>{t('اضغط قائمة المتصفح ( ⋮ ) أعلى الشاشة.', 'Tap the browser menu ( ⋮ ).')}</li>
              <li>{t('اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 'Choose “Install app” or “Add to Home screen”.')}</li>
            </ol>
          )}
        </BottomSheet>
      )}

      {/* video */}
      {video && videoById.get(video.id) && (
        <VideoLayer item={videoById.get(video.id)!} list={video.list.map(id => videoById.get(id)).filter((x): x is Item => !!x)}
          onPick={v => setVideo({ id: v.id, list: video.list })} onClose={popLayer} onShare={v => void share(v)} t={t} name={name} isEn={isEn}
          social={soc} listens={listens} onViewed={viewed} onComments={openComments} />
      )}

      {/* comments — over the player or a video */}
      {commentsFor !== null && (
        <CommentsSheet id={commentsFor} title={(() => { const it = byId.get(commentsFor) ?? videos.find(v => v.id === commentsFor); return it ? name(it) : ''; })()}
          count={soc[commentsFor]?.c ?? 0} isEn={isEn} t={t} onClose={popLayer} onCount={d => addComments(commentsFor, d)} />
      )}

      {/* settings */}
      {settingsOpen && (
        <div role="dialog" aria-modal="true" aria-label={t('الإعدادات', 'Settings')} className="fixed inset-0 z-[25] bg-[#0b0b0f] flex flex-col">
          <div className="flex items-center gap-2 px-2 pt-[max(8px,env(safe-area-inset-top))] pb-2 border-b border-white/5">
            <button type="button" onClick={popLayer} aria-label={t('رجوع', 'Back')} className="w-11 h-11 flex items-center justify-center text-white/85"><Icon name="back" size={22} /></button>
            <h2 className="text-lg font-black">{t('الإعدادات', 'Settings')}</h2>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-4" style={{ paddingBottom: `calc(${current ? 96 : 24}px + env(safe-area-inset-bottom))` }}>
            <div className="max-w-xl mx-auto space-y-5">
              <SettingsGroup title={t('التطبيق', 'App')}>
                <div className="flex items-center gap-3 px-3 py-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/zaeer/icon-192.png?v=2" alt="" width={44} height={44} className="w-11 h-11 rounded-xl" />
                  <div className="flex-1 min-w-0">
                    <p className="font-black text-sm">ZAEER زئير</p>
                    <p className="text-xs text-white/55">{installed ? t('مثبّت على هذا الجهاز', 'Installed on this device') : t('غير مثبّت', 'Not installed')} · {t('نسخة', 'Version')} <span dir="ltr">{version.slice(0, 8)}</span></p>
                  </div>
                </div>
                {updateReady ? (
                  <SettingsButton icon="refresh" accent onClick={() => void applyUpdate()}>{t('حدّث زئير الآن', 'Update Zaeer now')}</SettingsButton>
                ) : (
                  <SettingsButton icon={checking ? 'loader' : 'refresh'} onClick={() => void manualCheck()}>{t('البحث عن تحديث', 'Check for updates')}</SettingsButton>
                )}
                {canInstall && <SettingsButton icon="download" accent onClick={() => openSheet('install')}>{t('ثبّت زئير على موبايلك', 'Install Zaeer')}</SettingsButton>}
                <div className="px-3 py-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold flex items-center gap-3"><Icon name="globe" size={19} className="text-[#F5C518]" />{t('اللغة', 'Language')}</span>
                  <span className="flex p-1 rounded-full bg-white/10" role="radiogroup" aria-label={t('اللغة', 'Language')}>
                    {(['ar', 'en'] as const).map(l => (
                      <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => { if (lang !== l) toggleLang({ refresh: false }); }}
                        className={`h-9 min-w-[64px] px-3 rounded-full text-xs font-black ${lang === l ? 'bg-[#F5C518] text-[#0b0b0f]' : 'text-white/80'}`}>{l === 'ar' ? 'عربي' : 'English'}</button>
                    ))}
                  </span>
                </div>
              </SettingsGroup>

              <SettingsGroup title={t('الاستماع بدون نت', 'Offline listening')}>
                <SettingsToggle checked={autoSave} onChange={v => { setAutoSave(v); write(AUTOSAVE, v); }}
                  label={t('احفظ ما أسمعه تلقائياً', 'Save what I play automatically')} hint={t('أي مادة تسمعها تُحفظ على جهازك وتشتغل بعد كده بدون نت.', 'Anything you play is kept on your device and then plays offline.')} />
                <SettingsToggle checked={wifiOnly} disabled={!autoSave} onChange={v => { setWifiOnly(v); write(WIFI, v); }} label={t('الحفظ على الواي فاي فقط', 'Save on Wi-Fi only')} />
                <div className="px-3 py-3">
                  <p className="text-xs text-white/70">{t(`${countAr(saved.size)} محفوظة`, `${saved.size} saved tracks`)} · {mb(dlBytes)} {t('من', 'of')} {mb(DL_CAP)}</p>
                  <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden" dir="ltr"><div className="h-full bg-[#F5C518]" style={{ width: `${Math.min(100, (dlBytes / DL_CAP) * 100)}%` }} /></div>
                  <p className="text-[11px] text-white/45 mt-2 leading-relaxed">{t('لو امتلأت المساحة يُحذف الأقدم استماعاً أولاً — والمفضلة لا تُحذف.', 'When full, the least recently played go first — favourites are kept.')}</p>
                </div>
                {saved.size > 0 && <SettingsButton icon="trash" danger onClick={() => void clearDownloads()}>{t('حذف كل المحفوظ', 'Delete all saved tracks')}</SettingsButton>}
              </SettingsGroup>

              <SettingsGroup title={t('التشغيل', 'Playback')}>
                <SettingsToggle checked={resumeOn} onChange={v => { setResumeOn(v); write(RESUME, v); }}
                  label={t('أكمل القصص الطويلة من حيث توقفت', 'Resume long stories where I stopped')} />
                <SettingsToggle checked={repeat !== 'off'} onChange={v => setRepeat(v ? 'all' : 'off')}
                  label={t('عند انتهاء القائمة ابدأ من أولها', 'Start the list again when it ends')} />
                <div className="px-3 py-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold">{t('سرعة التشغيل', 'Playback speed')}</span>
                  <span className="flex gap-1" dir="ltr">{RATES.map(r => (
                    <button key={r} type="button" onClick={() => setRate(r)} aria-pressed={rate === r} className={`h-9 min-w-[44px] px-2 rounded-full text-xs font-black ${rate === r ? 'bg-[#F5C518] text-[#0b0b0f]' : 'bg-white/10 text-white/80'}`}>{r}×</button>
                  ))}</span>
                </div>
              </SettingsGroup>

              <SettingsGroup title={t('القوائم والسجل', 'Lists and history')}>
                {Object.keys(orders).length > 0 && <SettingsButton icon="undo" onClick={() => { resetOrder('all'); flash(t('رجعت كل القوائم لترتيبها الأصلي', 'All lists are back to their original order')); }}>{t('إعادة كل القوائم لترتيبها الأصلي', 'Restore every list’s original order')}</SettingsButton>}
                <SettingsButton icon="clock" onClick={() => { if (!confirm(t('مسح سجل الاستماع؟', 'Clear listening history?'))) return; setRecent([]); write(RECENT, []); setPlays({}); write(PLAYS, {}); setPositions({}); write(POS, {}); flash(t('تم مسح السجل', 'History cleared')); }}>{t('مسح سجل الاستماع', 'Clear listening history')}</SettingsButton>
              </SettingsGroup>

              <a href={isEn ? '/en' : '/'} className="w-full min-h-[48px] px-3 rounded-2xl bg-white/[0.05] font-bold flex items-center gap-3"><Icon name="external" size={18} />{t('موقع مسلم ليدر', 'Moslim Leader website')}</a>
            </div>
          </div>
        </div>
      )}

      <div className="fixed inset-x-0 z-40 flex justify-center pointer-events-none px-4" style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }} role="status" aria-live="polite">
        {toast && <span className="bg-white text-[#0b0b0f] text-sm font-bold px-4 py-2 rounded-2xl shadow-xl max-w-full text-center" dir="auto">{toast}</span>}
      </div>
    </div>
  );
}

// ── the video player ──────────────────────────────────────────────────────────────

function VideoLayer({ item, list, onPick, onClose, onShare, t, name, isEn, social, listens, onViewed, onComments }: {
  item: Item; list: Item[]; onPick: (v: Item) => void; onClose: () => void; onShare: (v: Item) => void;
  t: (ar: string, en: string) => string; name: (i: Item) => string; isEn: boolean;
  social: Record<number, Social>; listens: (i: Item) => number; onViewed: (id: number) => void; onComments: (id: number) => void;
}) {
  const at = list.findIndex(v => v.id === item.id);
  const next = at >= 0 && at < list.length - 1 ? list[at + 1] : null;
  const counted = useRef(new Set<number>());
  const onPlay = () => {
    if (counted.current.has(item.id) || !navigator.onLine) return;
    counted.current.add(item.id);
    onViewed(item.id);
    void fetch(`/api/media/${item.id}/view`, { method: 'POST', signal: AbortSignal.timeout(10_000) }).catch(() => {});
  };
  const poster = mediaThumbUrl(item.coverUrl ?? item.previewUrl, 640) ?? undefined;
  const desc = isEn ? item.descriptionEn || item.description : item.description;
  return (
    <div role="dialog" aria-modal="true" aria-label={name(item)} className="fixed inset-0 z-[30] bg-[#0b0b0f] flex flex-col">
      <div className="flex items-center gap-2 px-2 pt-[max(8px,env(safe-area-inset-top))] pb-1">
        <button type="button" onClick={onClose} aria-label={t('رجوع', 'Back')} className="w-11 h-11 flex items-center justify-center text-white/85"><Icon name="back" size={22} /></button>
        <p className="flex-1 min-w-0 text-sm font-bold truncate">{item.category ? (isEn && item.category.nameEn ? item.category.nameEn : item.category.name) : t('فيديوهات', 'Videos')}</p>
        <button type="button" onClick={() => onShare(item)} aria-label={t('مشاركة', 'Share')} className="w-11 h-11 flex items-center justify-center text-white/85"><Icon name="share" size={22} /></button>
      </div>
      <div className="flex-1 overflow-y-auto pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="max-w-3xl mx-auto">
          {/* The next video starts by itself at the end — a child watching a series expects it. */}
          <video key={item.id} data-zaeer-video src={item.url} poster={poster} controls autoPlay playsInline preload="metadata"
            onPlay={onPlay} onEnded={() => { if (next) onPick(next); }}
            className="w-full aspect-video bg-black" />
          <div className="px-4 pt-3">
            <div className="flex items-start gap-2">
              <h2 className="flex-1 min-w-0 text-lg font-black leading-snug">{name(item)}</h2>
              <button type="button" onClick={() => onShare(item)} className="shrink-0 h-11 px-4 rounded-full bg-white/10 text-sm font-bold inline-flex items-center gap-2"><Icon name="share" size={17} />{t('مشاركة', 'Share')}</button>
            </div>
            {desc && <p className="text-[13px] text-white/60 mt-1 leading-relaxed line-clamp-3">{desc}</p>}
            <div className="mt-3">
              <Engage id={item.id} s={social[item.id]} listens={listens(item)} kind="video" isEn={isEn} t={t} onComments={() => onComments(item.id)} />
            </div>
          </div>
          {list.length > 1 && (
            <div className="px-3 mt-5">
              <h3 className="text-sm font-black text-white/80 px-1 mb-2">{t('في نفس التصنيف', 'In this category')}</h3>
              <ul className="space-y-1">
                {list.map((v, n) => {
                  const on = v.id === item.id;
                  const th = mediaThumbUrl(v.coverUrl ?? v.previewUrl, 320);
                  return (
                    <li key={v.id}>
                      <button type="button" onClick={() => onPick(v)} aria-current={on ? 'true' : undefined} className={`w-full flex items-center gap-3 p-2 rounded-xl text-start ${on ? 'bg-white/10' : 'active:bg-white/10'}`}>
                        <span className={`w-5 text-center text-xs tabular-nums ${on ? 'text-[#F5C518]' : 'text-white/50'}`}>{on ? <Icon name="play" size={13} className="mx-auto" /> : n + 1}</span>
                        <span className="relative w-28 aspect-video rounded-lg overflow-hidden bg-[#1c1c24] shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {th ? <img src={th} alt="" loading="lazy" className="w-full h-full object-cover" /> : <span className="w-full h-full flex items-center justify-center text-white/40"><Icon name="video" size={22} /></span>}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className={`block text-sm font-bold line-clamp-2 ${on ? 'text-[#F5C518]' : 'text-white'}`}>{name(v)}</span>
                          {formatDuration(v.durationSec) && <span dir="ltr" className="block text-xs text-white/55 tabular-nums mt-0.5">{formatDuration(v.durationSec)}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── settings rows ─────────────────────────────────────────────────────────────────

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-xs font-black text-white/50 px-2 mb-1.5">{title}</h3>
      <div className="rounded-2xl bg-white/[0.05] divide-y divide-white/5 overflow-hidden">{children}</div>
    </section>
  );
}
function SettingsButton({ icon, onClick, children, accent = false, danger = false }: { icon: React.ComponentProps<typeof Icon>['name']; onClick: () => void; children: React.ReactNode; accent?: boolean; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`w-full min-h-[50px] px-3 flex items-center gap-3 text-start text-sm font-bold active:bg-white/10 ${danger ? 'text-red-400' : accent ? 'text-[#F5C518]' : 'text-white'}`}>
      <Icon name={icon} size={19} spin={icon === 'loader'} className={danger ? '' : 'text-[#F5C518]'} />{children}
    </button>
  );
}
function SettingsToggle({ checked, onChange, label, hint, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className={`flex items-center justify-between gap-3 px-3 py-3 min-h-[50px] ${disabled ? 'opacity-45' : ''}`}>
      <span className="min-w-0">
        <span className="block text-sm font-bold">{label}</span>
        {hint && <span className="block text-[11px] text-white/50 mt-0.5 leading-relaxed">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden dir="ltr" className={`relative shrink-0 w-11 h-6 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-[#F5C518] ${checked ? 'bg-[#F5C518]' : 'bg-white/20'}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </label>
  );
}

// ── clock-driven children ─────────────────────────────────────────────────────────

function useAudioClock(el: HTMLAudioElement | null, fallback: number) {
  const [s, setS] = useState({ t: 0, d: 0, b: 0 });
  useEffect(() => {
    if (!el) return;
    const u = () => {
      const d = Number.isFinite(el.duration) ? el.duration : 0;
      let b = 0;
      try { for (let i = 0; i < el.buffered.length; i++) if (el.buffered.start(i) <= el.currentTime + 0.5) b = Math.max(b, el.buffered.end(i)); } catch { /* none */ }
      setS({ t: el.currentTime || 0, d, b });
    };
    u();
    const evs = ['timeupdate', 'durationchange', 'loadedmetadata', 'emptied', 'seeked', 'progress'];
    evs.forEach(e => el.addEventListener(e, u));
    return () => evs.forEach(e => el.removeEventListener(e, u));
  }, [el]);
  return { time: s.t, duration: s.d || fallback, buffered: s.b };
}

/** The mini player's swipe: sideways (either way) or down, past a third of its width (or a
 *  quick flick), sends it off and calls `onDismiss`; less springs back. A tap stays a tap —
 *  the drag starts only after 10px, and the click that ends a drag is swallowed. The bar
 *  scrolls nothing, so `touch-action: none` costs nothing and keeps the page still. */
function SwipeAway({ onDismiss, className, children }: { onDismiss: () => void; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const g = useRef<{ x: number; y: number; id: number; dx: number; dy: number; on: boolean; at: number } | null>(null);
  const swallow = useRef(false);
  const settle = () => {
    const b = box.current; if (!b) return;
    b.style.transition = 'transform .2s ease-out, opacity .2s'; b.style.transform = ''; b.style.opacity = '';
  };
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    g.current = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, dy: 0, on: false, at: Date.now() };
  };
  const onMove = (e: React.PointerEvent) => {
    const s = g.current; const b = box.current;
    if (!s || !b || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dx) < 10 && dy < 10) return;
      s.on = true; s.at = Date.now();
      try { b.setPointerCapture(e.pointerId); } catch { /* already released */ }
    }
    s.dx = dx; s.dy = Math.max(0, dy);
    const sideways = Math.abs(dx) > s.dy;
    b.style.transition = 'none';
    b.style.transform = sideways ? `translateX(${dx}px)` : `translateY(${s.dy}px)`;
    b.style.opacity = String(1 - Math.min(0.75, sideways ? Math.abs(dx) / b.offsetWidth : s.dy / 90));
  };
  const onUp = () => {
    const s = g.current; g.current = null;
    const b = box.current;
    if (!s || !s.on || !b) return;
    swallow.current = true; setTimeout(() => { swallow.current = false; }, 350);
    const w = b.offsetWidth || 320;
    const quick = Date.now() - s.at < 250;
    const sideways = Math.abs(s.dx) > s.dy;
    const gone = sideways ? Math.abs(s.dx) > w * 0.33 || (quick && Math.abs(s.dx) > 45) : s.dy > 48 || (quick && s.dy > 24);
    if (!gone) { settle(); return; }
    b.style.transition = 'transform .18s ease-in, opacity .18s';
    b.style.transform = sideways ? `translateX(${Math.sign(s.dx) * w * 1.1}px)` : 'translateY(140%)';
    b.style.opacity = '0';
    setTimeout(onDismiss, 180);
  };
  return (
    <div ref={box} className={className} style={{ touchAction: 'none' }}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
      onPointerCancel={() => { g.current = null; settle(); }}
      onClickCapture={e => { if (swallow.current) { e.preventDefault(); e.stopPropagation(); } }}>
      {children}
    </div>
  );
}

function MiniProgress({ el, fallback }: { el: HTMLAudioElement | null; fallback: number }) {
  const { time, duration } = useAudioClock(el, fallback);
  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;
  return <div className="h-[3px] bg-white/10" dir="ltr" aria-hidden><div className="h-full bg-[#F5C518]" style={{ width: `${pct}%` }} /></div>;
}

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

/** Playing indicator: three bars that bounce (still under reduced motion). */
function Bars() {
  return <span className="zq inline-flex items-end gap-[2px] h-3.5" aria-hidden>{[0, 1, 2].map(i => <span key={i} className="w-[3px] h-full rounded-sm bg-[#F5C518]" />)}</span>;
}

/**
 * SoundCloud-style seek bar: dense thin bars standing on a baseline, a faint mirrored
 * reflection under it, the played part gold, what is buffered a shade lighter. The bar
 * count follows the width (2px bar + 1px gap). Left→right in both languages. Dragging
 * previews (gold time bubble) and seeks once, on release.
 */
function Wave({ el, item, fallback, onSeek, label }: { el: HTMLAudioElement | null; item: Item; fallback: number; onSeek: (s: number) => void; label: string }) {
  const { time, duration, buffered } = useAudioClock(el, fallback);
  const [drag, setDrag] = useState<number | null>(null);
  const [width, setWidth] = useState(320);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  const N = Math.max(40, Math.min(160, Math.floor(width / 3)));
  const bars = useMemo(() => {
    const w = item.waveform;
    if (w && w.length) {
      const out = Array.from({ length: N }, (_, i) => {
        const a = Math.floor((i / N) * w.length), b = Math.max(a + 1, Math.floor(((i + 1) / N) * w.length));
        return Math.max(...w.slice(a, b));
      });
      const max = Math.max(...out) || 1;
      return out.map(v => Math.max(0.08, v / max));
    }
    // No measured waveform: a gentle noise seeded by the track, not a visible repeat.
    let s = item.id * 9301 + 49297;
    return Array.from({ length: N }, (_, i) => { s = (s * 9301 + 49297) % 233280; return 0.35 + 0.45 * (s / 233280) * (0.6 + 0.4 * Math.sin(i / 5)); });
  }, [item.waveform, item.id, N]);
  const at = (x: number) => { const r = ref.current!.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)) * duration; };
  const shown = drag ?? time;
  const p = duration ? shown / duration : 0;
  const pb = duration ? buffered / duration : 0;
  const fmt = (s: number) => formatDuration(Math.floor(s)) || '0:00';
  const colour = (i: number) => {
    const x = (i + 0.5) / N;
    if (x <= p) return drag != null && x > (duration ? time / duration : 0) ? 'bg-[#F5C518]/70' : 'bg-[#F5C518]';
    return x <= pb ? 'bg-white/45' : 'bg-white/25';
  };
  const key = (e: React.KeyboardEvent) => {
    const step: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 };
    if (e.key in step) { e.preventDefault(); onSeek((el?.currentTime ?? time) + step[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); onSeek(0); }
    else if (e.key === 'End') { e.preventDefault(); onSeek(duration - 1); }
  };
  return (
    <div className="mt-5" dir="ltr">
      <div
        ref={ref}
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
        className="relative h-[72px] cursor-pointer touch-none select-none rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5C518]"
      >
        {drag != null && (
          <span className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-md bg-[#F5C518] text-[#0b0b0f] text-[11px] font-black tabular-nums pointer-events-none" style={{ left: `${p * 100}%` }}>{fmt(drag)}</span>
        )}
        <div className="absolute inset-x-0 top-0 h-[70%] flex items-end gap-px">
          {bars.map((h, i) => <span key={i} className={`flex-1 rounded-t-[1px] ${colour(i)}`} style={{ height: `${h * 100}%` }} />)}
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[28%] flex items-start gap-px opacity-35" aria-hidden>
          {bars.map((h, i) => <span key={i} className={`flex-1 rounded-b-[1px] ${colour(i)}`} style={{ height: `${h * 100}%` }} />)}
        </div>
      </div>
      <div className="flex justify-between text-xs text-white/60 tabular-nums mt-1" aria-hidden>
        <span className={drag != null ? 'text-[#F5C518]' : ''}>{fmt(shown)}</span><span>{duration ? fmt(duration) : ''}</span>
      </div>
    </div>
  );
}

/** Under the title of what is playing: react (طريق's five), the comments, and how many
 *  listened / watched. One row, so it sits between the title and the controls. */
function Engage({ id, s, listens, kind, isEn, t, onComments }: {
  id: number; s: Social | undefined; listens: number; kind: 'audio' | 'video'; isEn: boolean;
  t: (ar: string, en: string) => string; onComments: () => void;
}) {
  const label = kind === 'video'
    ? (isEn ? listenLabel(listens, true).replace(/plays?$/, listens === 1 ? 'view' : 'views') : listenLabel(listens, false).replace('استماع', 'مشاهدة'))
    : listenLabel(listens, isEn);
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <MediaReactions key={id} mediaId={id} initial={s?.r ?? NO_REACTIONS} isEn={isEn} layout="bar" tone="dark" />
      <button type="button" onClick={onComments}
        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-white/35 bg-black/25 text-white text-xs font-bold hover:bg-black/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F5C518]">
        <Icon name="comment" size={15} />{t('التعليقات', 'Comments')}
        {s && s.c > 0 && <span className="tabular-nums text-white/75">{s.c}</span>}
      </button>
      {listens > 0 && (
        <span className="ms-auto inline-flex items-center gap-1 text-xs text-white/55">
          <Icon name={kind === 'video' ? 'eye' : 'audio'} size={14} />{label}
        </span>
      )}
    </div>
  );
}

/** The comments of one item, in a sheet over the player (or a video). The writer is at the
 *  top, and the sheet rides the phone's keyboard instead of sitting under it. Reading is
 *  open; writing asks for an account (MediaComments handles that). */
function CommentsSheet({ id, title, count, isEn, t, onClose, onCount }: {
  id: number; title: string; count: number; isEn: boolean;
  t: (ar: string, en: string) => string; onClose: () => void; onCount: (d: number) => void;
}) {
  const kb = useKeyboardInset();
  return (
    <div className="fixed inset-0 z-[40] flex items-end justify-center bg-black/60" onClick={onClose} style={{ paddingBottom: kb.inset }}>
      <div role="dialog" aria-modal="true" aria-label={t('التعليقات', 'Comments')} onClick={e => e.stopPropagation()}
        className="w-full max-w-md h-[72dvh] bg-[#1c1c24] text-white rounded-t-3xl px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] flex flex-col"
        style={kb.inset && kb.visibleHeight ? { height: Math.min(kb.visibleHeight - 12, window.innerHeight * 0.72) } : undefined}>
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2" aria-hidden />
        <div className="flex items-center gap-2">
          <h3 className="flex-1 min-w-0 font-black flex items-center gap-2">
            <Icon name="comment" size={20} />{t('التعليقات', 'Comments')}
            {count > 0 && <span className="text-white/50 text-sm font-bold tabular-nums">{count}</span>}
          </h3>
          <button type="button" onClick={onClose} aria-label={t('إغلاق', 'Close')} className="w-10 h-10 rounded-full flex items-center justify-center text-white/70 hover:bg-white/10"><Icon name="close" size={20} /></button>
        </div>
        {title && <p className="text-xs text-white/50 truncate mb-3">{title}</p>}
        <div className="flex-1 min-h-0">
          <MediaComments key={id} mediaId={id} isEn={isEn} tone="dark" inSheet onCount={onCount} />
        </div>
      </div>
    </div>
  );
}

function BottomSheet({ label, onClose, tall = false, children }: { label: string; onClose: () => void; tall?: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => { before?.focus?.(); };
  }, []);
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

/** Media skip icons keep the LTR convention in Arabic apps too (their row is dir="ltr"). */
function Skip({ back = false, size = 30 }: { back?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden style={back ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 5.5v13a1 1 0 0 0 1.53.85l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 5 5.5Z" />
      <rect x="17.5" y="5" width="2.5" height="14" rx="1" />
    </svg>
  );
}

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

/** Repeat / repeat-one (lucide shapes): the «undo» arrow read as undo. */
function RepeatIcon({ one }: { one: boolean }) {
  return (
    <svg width={21} height={21} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m17 2 4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="m7 22-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" />
      {one && <path d="M11 10h1v4" />}
    </svg>
  );
}
