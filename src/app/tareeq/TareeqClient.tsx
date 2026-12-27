'use client';
import TareeqGatePage from '@/components/tareeq/TareeqGatePage';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import TareeqGamesLink from '@/components/tareeq/TareeqGamesLink';
import { useLang } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import TareeqCard, { TareeqPostSummary } from '@/components/tareeq/TareeqCard';
import TareeqCardSkeleton from '@/components/tareeq/TareeqCardSkeleton';
import TareeqCreateModal from '@/components/tareeq/TareeqCreateModal';
import TareeqLoginGate from '@/components/tareeq/TareeqLoginGate';
import TareeqPostSheet from '@/components/tareeq/TareeqPostSheet';
import { TAREEQ_CATEGORIES, CATEGORY_ICONS, CATEGORY_ACCENT_HEX } from '@/lib/tareeq-constants';
import type { TareeqCategoryKey } from '@/lib/tareeq-constants';
import TareeqSidebar from '@/components/tareeq/TareeqSidebar';
import TareeqHeader from '@/components/tareeq/TareeqHeader';
import TareeqPWA, { TareeqInstallBanner } from '@/components/tareeq/TareeqPWA';
import InstallSheet from '@/components/apps/InstallSheet';
import { consumeCameraFile } from '@/lib/tareeq-camera-store';

/** The feed's orderings. `foryou` is ranked per reader on the server. */
type FeedSort = 'foryou' | 'newest' | 'following' | 'useful';
const CATEGORY_KEYS = Object.keys(TAREEQ_CATEGORIES) as TareeqCategoryKey[];

/** SVG icon per category */
function CategoryIcon({ catKey, color }: { catKey: string; color: string }) {
  const props = { className: 'w-6 h-6', fill: 'none', stroke: color, strokeWidth: 1.7, viewBox: '0 0 24 24' } as const;
  switch (catKey) {
    case 'experience': return (
      <svg {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" /></svg>
    );
    case 'story': return (
      <svg {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" /></svg>
    );
    case 'idea': return (
      <svg {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" /></svg>
    );
    case 'question': return (
      <svg {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" /></svg>
    );
    case 'project': return (
      <svg {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.631 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.581-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m-2.24 2.39a4.493 4.493 0 00-1.757 4.306 4.493 4.493 0 004.306-1.758M16.5 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" /></svg>
    );
    case 'reflection': return (
      <svg {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" /></svg>
    );
    default: return <span className="text-lg">{CATEGORY_ICONS[catKey as TareeqCategoryKey] ?? ''}</span>;
  }
}


interface MyGroup { id: string; name: string; imageUrl?: string | null; lastMessage?: string | null; memberCount: number; }
interface BookmarkFolder { id: string; name: string; _count: { bookmarks: number }; }

interface Props { initialPosts: TareeqPostSummary[]; initialCursor: string | null; }

export default function TareeqClient({ initialPosts, initialCursor }: Props) {
  const { isRtl } = useLang();
  const { user, isLoading: authLoading } = useAuth();
  const [posts, setPosts] = useState<TareeqPostSummary[]>(initialPosts);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);
  const [category, setCategory] = useState<string>('');
  /**
   * «لك» is the default: ranked per reader (src/lib/tareeq-feed-rank.ts). «جديد» keeps the
   * plain chronological list for whoever wants it.
   */
  const [sort, setSort] = useState<FeedSort>('foryou');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [createMode, setCreateMode] = useState<'text' | 'media'>('text');
  const [showGate, setShowGate] = useState(false);
  const [sharePrefill, setSharePrefill] = useState('');
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [reactedPosts, setReactedPosts] = useState<Record<string, string>>({});
  // Hydrates each card's save/bookmark icon — without this every post showed as
  // un-saved even when already bookmarked, and tapping it re-triggered the save flow.
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [newPostId, setNewPostId] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [pullY, setPullY] = useState(0);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedTopRef = useRef<HTMLDivElement>(null);
  const searchMountedRef = useRef(false);
  const [cameraFile, setCameraFile] = useState<File | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [sheetPostId, setSheetPostId] = useState<string | null>(null);
  const [sheetFocusComments, setSheetFocusComments] = useState(false);
  const [trendingPosts, setTrendingPosts] = useState<TareeqPostSummary[]>([]);
  const [myGroups, setMyGroups] = useState<MyGroup[]>([]);
  const [bookmarkFolders, setBookmarkFolders] = useState<BookmarkFolder[]>([]);
  const [totalSaved, setTotalSaved] = useState(0);
  // Drives the onboarding prompt. A member who follows nobody sees a feed with nothing
  // personal in it, and there was no path from that state to a single suggested account.
  const [followsNobody, setFollowsNobody] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState(true);

  // Read lazily from localStorage, and default to dismissed until we know: the prompt
  // flashing in for a moment on every load for someone who already dismissed it would be
  // worse than never showing it.
  useEffect(() => {
    try { setWelcomeDismissed(localStorage.getItem('tareeq-welcome-dismissed') === '1'); }
    catch { setWelcomeDismissed(false); }
  }, []);
  const touchStartY = useRef(0);
  const pullYRef = useRef(0);
  const pullRefreshingRef = useRef(false);
  // Monotonic id so a slow response for an abandoned filter can't overwrite a newer one.
  const feedRequestIdRef = useRef(0);
  // Identifies which (category, search, sort) an in-flight feed request belongs to.
  // Starts as the key of what the server rendered (no category, no search, «لك»), so the
  // first infinite-scroll append is accepted. It started as '' — which matched no key, so
  // the append path bailed and scrolling past the first page loaded nothing.
  const feedKeyRef = useRef('\u0000\u0000foryou');
  const categoryRef = useRef(category);
  const searchValRef = useRef(search);
  const sortRef = useRef<FeedSort>(sort);
  const PULL_THRESHOLD = 72;

  // Offline detection + reading cache
  useEffect(() => {
    const updateOnline = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    if (!navigator.onLine) {
      setIsOffline(true);
      try {
        const cached: TareeqPostSummary[] = JSON.parse(localStorage.getItem('tareeq-offline-posts') ?? '[]');
        if (cached.length > 0) setPosts(cached);
      } catch { /* ignore */ }
    }
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  // Fetch top-liked posts for the desktop right sidebar trending widget
  useEffect(() => {
    fetch('/api/tareeq?sort=liked&limit=5')
      .then(r => r.json())
      .then(d => setTrendingPosts(d.posts ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) { setMyGroups([]); setBookmarkFolders([]); setTotalSaved(0); return; }
    fetch('/api/tareeq/groups', { credentials: 'include' })
      .then(r => r.json()).then(d => setMyGroups(d.groups ?? [])).catch(() => {});
    fetch('/api/tareeq/bookmark-folders', { credentials: 'include' })
      .then(r => r.json()).then(d => setBookmarkFolders(d.folders ?? [])).catch(() => {});
    fetch('/api/tareeq/bookmarks', { credentials: 'include' })
      .then(r => r.json()).then(d => setTotalSaved((d.bookmarks ?? []).length)).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) { setLikedIds(new Set()); setReactedPosts({}); setBookmarkedIds(new Set()); return; }
    fetch('/api/tareeq/me', { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        setLikedIds(new Set(d.likedIds ?? []));
        setReactedPosts(d.reactedPosts ?? {});
        setBookmarkedIds(new Set(d.bookmarkedIds ?? []));
        setFollowsNobody(d.followingCount === 0);
      })
      .catch(() => {});
  }, [user]);

  const loadPosts = useCallback(async (cat: string, q: string, fromCursor?: string | null, sortBy: FeedSort = 'foryou') => {
    // The filter triple this request belongs to. A replace load claims it immediately, so
    // an infinite-scroll append that was already in flight for the previous filter is
    // dropped instead of being appended under the new one.
    const key = `${cat}\u0000${q}\u0000${sortBy}`;
    // Bail BEFORE touching feedRequestIdRef — bumping it here would orphan an in-flight
    // replace load, whose `finally` only resets the spinners while it is still the newest.
    if (fromCursor && feedKeyRef.current !== key) return;

    const reqId = ++feedRequestIdRef.current;
    if (fromCursor) {
      setLoading(true);
    } else {
      feedKeyRef.current = key;
      // Drop the old filter's cursor NOW, not when the response lands: the observer effect
      // re-runs on the category/sort change and would otherwise fire an append using a
      // cursor that belongs to the filter we just left.
      setCursor(null);
      setInitialLoading(true);
    }
    try {
      const params = new URLSearchParams({ limit: '12' });
      if (cat) params.set('category', cat);
      if (q) params.set('search', q);
      if (fromCursor) params.set('cursor', fromCursor);
      if (sortBy !== 'newest') params.set('sort', sortBy);
      const res = await fetch(`/api/tareeq?${params}`);
      // A newer filter/search superseded this, or the filter changed while it was in flight.
      if (reqId !== feedRequestIdRef.current || feedKeyRef.current !== key) return;
      if (res.ok) {
        const data = await res.json();
        setPosts(prev => {
          if (!fromCursor) {
            // Cache first page for offline reading
            try { localStorage.setItem('tareeq-offline-posts', JSON.stringify((data.posts as TareeqPostSummary[]).slice(0, 30))); } catch { /* ignore */ }
            return data.posts;
          }
          const seen = new Set(prev.map((p: TareeqPostSummary) => p.id));
          return [...prev, ...(data.posts as TareeqPostSummary[]).filter((p: TareeqPostSummary) => !seen.has(p.id))];
        });
        setCursor(data.nextCursor);
      }
    } catch {
      // Network failure — leave existing posts as-is; the caller's own try/finally
      // (see the pull-to-refresh handler) still resets its state either way.
    } finally {
      if (reqId === feedRequestIdRef.current) {
        setLoading(false);
        setInitialLoading(false);
      }
    }
  }, []);

  // Refresh feed after queued posts are successfully sent — preserve active filters
  useEffect(() => {
    const h = () => loadPosts(categoryRef.current, searchValRef.current, null, sortRef.current);
    window.addEventListener('tareeq-refresh-feed', h);
    return () => window.removeEventListener('tareeq-refresh-feed', h);
  }, [loadPosts]);

  useEffect(() => {
    if (!sentinelRef.current || !cursor) return;
    const obs = new IntersectionObserver(
      // `!initialLoading` matters as much as `!loading`: a filter change sets only
      // initialLoading, and without this the sentinel could fire an append mid-switch.
      (entries) => { if (entries[0].isIntersecting && !loading && !initialLoading) loadPosts(category, search, cursor, sort); },
      { rootMargin: '200px' },
    );
    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [cursor, loading, initialLoading, category, search, sort, loadPosts]);

  useEffect(() => {
    if (!searchMountedRef.current) { searchMountedRef.current = true; return; }
    if (searchRef.current) clearTimeout(searchRef.current);
    searchRef.current = setTimeout(() => {
      setSearch(searchInput);
      loadPosts(category, searchInput, null, sort);
    }, 400);
    return () => { if (searchRef.current) clearTimeout(searchRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  function handleCategoryChange(key: string) {
    setCategory(key);
    const effectiveSort: FeedSort = sort === 'following' ? 'foryou' : sort;
    if (sort === 'following') setSort('foryou');
    loadPosts(key, search, null, effectiveSort);
  }

  function handleSortChange(newSort: FeedSort) {
    setSort(newSort);
    loadPosts(category, search, null, newSort);
  }

  /** "Discover new marks" — clears the category as well, so it can't land on another
   *  empty screen. Note loadPosts takes the category explicitly: reading `category`
   *  state right after setCategory('') would still give the old value. */
  function handleDiscoverAll() {
    setCategory('');
    setSort('foryou');
    loadPosts('', search, null, 'foryou');
  }

  function handleFollowingCircleClick() {
    if (!user) { setShowGate(true); return; }
    if (sort === 'following') { handleSortChange('foryou'); } else { handleSortChange('following'); }
  }

  function handleResetFilters() {
    setCategory('');
    setSort('foryou');
    loadPosts('', search, null, 'foryou');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  useEffect(() => { categoryRef.current = category; }, [category]);
  useEffect(() => { searchValRef.current = search; }, [search]);
  useEffect(() => { sortRef.current = sort; }, [sort]);

  useEffect(() => {
    if (authLoading) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'create') {
      window.history.replaceState({}, '', '/tareeq');
      try {
        const prefill = sessionStorage.getItem('tareeq-share-prefill') ?? '';
        // Only consume it once the user is actually signed in and the composer can
        // receive it. Removing it up-front meant a signed-out share was gone for good
        // after the login round-trip.
        if (user) sessionStorage.removeItem('tareeq-share-prefill');
        if (prefill) setSharePrefill(prefill);
      } catch { /* private mode */ }
      if (user) setShowCreate(true); else setShowGate(true);
    }
  }, [authLoading, user]);

  useEffect(() => {
    if (authLoading || !user) return;
    if (!sharePrefill) {
      // Recover a share that arrived while signed out and survived the login round-trip.
      try {
        const pending = sessionStorage.getItem('tareeq-share-prefill');
        if (pending) {
          sessionStorage.removeItem('tareeq-share-prefill');
          setSharePrefill(pending);
          return;
        }
      } catch { /* private mode */ }
      return;
    }
    // We already hold the text in state and are about to open the composer with it, so the
    // stored copy has done its job. Leaving it behind (the signed-out path deliberately
    // does not remove it) meant the next visit to /tareeq in this tab popped the composer
    // open again, pre-filled with content the user had already published.
    try { sessionStorage.removeItem('tareeq-share-prefill'); } catch { /* private mode */ }
    if (showCreate) return;
    setShowCreate(true);
  }, [authLoading, user, sharePrefill, showCreate]);

  useEffect(() => {
    const onStart = (e: TouchEvent) => { touchStartY.current = e.touches[0].clientY; };
    const onMove = (e: TouchEvent) => {
      if (window.scrollY > 0 || pullRefreshingRef.current) return;
      const dy = e.touches[0].clientY - touchStartY.current;
      if (dy > 0) {
        const clamped = Math.min(dy, PULL_THRESHOLD + 24);
        pullYRef.current = clamped;
        setPullY(clamped);
      }
    };
    const onEnd = async () => {
      const snap = pullYRef.current;
      if (snap >= PULL_THRESHOLD && !pullRefreshingRef.current) {
        if ('vibrate' in navigator) navigator.vibrate(30);
        pullRefreshingRef.current = true;
        setPullRefreshing(true);
        try {
          await loadPosts(categoryRef.current, searchValRef.current, null, sortRef.current);
        } finally {
          // Without this, one failed refresh (offline / network drop) left
          // pullRefreshingRef stuck true forever — the onMove guard above checks it,
          // so pull-to-refresh silently stopped working until a full page reload.
          pullRefreshingRef.current = false;
          setPullRefreshing(false);
        }
      }
      pullYRef.current = 0;
      setPullY(0);
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [loadPosts]);

  function handleCreateClick(mode: 'text' | 'media' = 'text') {
    if (!user) { setShowGate(true); return; }
    setCreateMode(mode);
    setShowCreate(true);
  }

  useEffect(() => {
    const h = () => { if (!user) { setShowGate(true); return; } setCreateMode('text'); setShowCreate(true); };
    window.addEventListener('tareeq-open-create', h);
    return () => window.removeEventListener('tareeq-open-create', h);
  }, [user]);

  useEffect(() => {
    const h = () => {
      setCategory('');
      setSort('foryou');
      loadPosts('', search, null, 'foryou');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('tareeq-reset-filters', h);
    return () => window.removeEventListener('tareeq-reset-filters', h);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, loadPosts]);

  useEffect(() => {
    function openCameraModal() {
      const file = consumeCameraFile();
      if (!file) return;
      if (!user) { setShowGate(true); return; }
      setCameraFile(file);
      setCreateMode('media');
      setShowCreate(true);
    }
    window.addEventListener('tareeq-camera-ready', openCameraModal);
    openCameraModal();
    return () => window.removeEventListener('tareeq-camera-ready', openCameraModal);
  }, [user]);

  const skeletons = Array.from({ length: 6 });

  // ── Feed content (shared between mobile and desktop center col) ──
  const feedContent = (
    <>
      {isOffline && posts.length > 0 && (
        <div className="flex items-center gap-2 px-4 py-2.5 mb-2 rounded-xl text-xs font-semibold"
          style={{ background: 'rgba(212,168,83,0.1)', color: 'var(--tr-gold)', border: '1px solid rgba(212,168,83,0.2)' }}>
          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8.688c0-.864.933-1.405 1.683-.977l7.108 4.062a1.125 1.125 0 010 1.953l-7.108 4.062A1.125 1.125 0 013 16.81V8.688zM12.75 8.688c0-.864.933-1.405 1.683-.977l7.108 4.062a1.125 1.125 0 010 1.953l-7.108 4.062a1.125 1.125 0 01-1.683-.977V8.688z" />
          </svg>
          {isRtl ? 'عرض آخر منشورات محفوظة — أنت غير متصل' : 'Showing cached posts — you are offline'}
        </div>
      )}
      {initialLoading ? (
        <div className="flex flex-col gap-4">
          {skeletons.map((_, i) => <div key={i}><TareeqCardSkeleton /></div>)}
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-20">
          <div className="flex justify-center mb-4">
            {search ? (
              <svg className="w-14 h-14" fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24" style={{ color: 'var(--tr-text-muted)' }}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
            ) : (
              <svg className="w-14 h-14" fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24" style={{ color: 'var(--tr-gold)' }}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
              </svg>
            )}
          </div>
          <p className="font-semibold mb-2" style={{ color: 'var(--tr-text-secondary)' }}>
            {search
              ? (isRtl ? 'لا نتائج للبحث' : 'No results found')
              : sort === 'following'
                // An empty "following" feed has two very different causes, and asserting
                // the wrong one is worse than saying nothing: the user may follow fifty
                // people whose posts are simply all filtered out by the active category.
                ? category
                  ? (isRtl ? 'لا علامات في هذا القسم ممن تتابعهم' : 'Nothing in this category from people you follow')
                  : (isRtl ? 'لا شيء جديد ممن تتابعهم' : 'Nothing new from people you follow')
                : (isRtl ? 'لا توجد علامات بعد' : 'No marks yet')}
          </p>
          {!search && sort === 'following' ? (
            <>
              <p className="text-sm mb-6" style={{ color: 'var(--tr-text-muted)' }}>
                {category
                  ? (isRtl ? 'جرّب إزالة الفلتر أو تابع أشخاصاً جدد' : 'Try clearing the filter, or follow more people')
                  : (isRtl ? 'تابع أشخاصاً ليظهر ما يكتبونه هنا' : 'Follow people to see what they write here')}
              </p>
              <button
                onClick={handleDiscoverAll}
                className="font-black px-8 py-3 rounded-xl text-sm"
                style={{ background: 'linear-gradient(135deg, var(--tr-gold-dim), var(--tr-gold-bright))', color: '#fff' }}
              >
                {isRtl ? 'اكتشف علامات جديدة' : 'Discover new marks'}
              </button>
            </>
          ) : !search && (
            <>
              <p className="text-sm mb-6" style={{ color: 'var(--tr-text-muted)' }}>{isRtl ? 'كن أول من يترك علامة' : 'Be the first to leave a mark'}</p>
              <button
                onClick={() => handleCreateClick('text')}
                className="font-black px-8 py-3 rounded-xl text-sm"
                style={{ background: 'linear-gradient(135deg, var(--tr-gold-dim), var(--tr-gold-bright))', color: '#fff' }}
              >
                {isRtl ? '★ اترك علامتك' : '★ Leave Your Mark'}
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Onboarding prompt.
              Shown only to a signed-in member who follows nobody — which is exactly the
              state in which the feed has nothing personal in it and the platform used to
              offer no way out. Dismissible, and dismissed permanently per device: a prompt
              that returns after being answered is nagging, not help. */}
          {user && followsNobody && !welcomeDismissed && (
            <div
              className="flex items-start gap-3 px-4 py-4 rounded-2xl mb-4"
              style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-gold-dim)' }}
            >
              <span className="text-lg leading-none mt-0.5">★</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold mb-1" style={{ color: 'var(--tr-text-primary)' }}>
                  {isRtl ? 'صفحتك فارغة لأنك لا تتابع أحداً بعد' : 'Your feed is empty because you follow nobody yet'}
                </p>
                <p className="text-xs mb-3" style={{ color: 'var(--tr-text-secondary)' }}>
                  {isRtl ? 'اختر ما يهمّك، ونقترح عليك من يكتب فيه.' : "Pick what matters to you and we'll suggest who writes about it."}
                </p>
                <Link
                  href="/tareeq/welcome"
                  className="inline-block px-3.5 py-1.5 rounded-xl text-xs font-black"
                  style={{ background: 'var(--tr-gold)', color: '#080E1C', textDecoration: 'none' }}
                >
                  {isRtl ? 'ابدأ' : 'Start'}
                </Link>
              </div>
              <button
                onClick={() => {
                  setWelcomeDismissed(true);
                  try { localStorage.setItem('tareeq-welcome-dismissed', '1'); } catch { /* blocked */ }
                }}
                aria-label={isRtl ? 'إخفاء' : 'Dismiss'}
                className="shrink-0 p-1 -m-1"
                style={{ color: 'var(--tr-text-muted)' }}
              >
                <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          <div className="flex flex-col gap-4">
            {posts.map((post) => (
              <div
                key={post.id}
                className="transition-all duration-700"
                style={newPostId === post.id ? { outline: '2px solid var(--tr-gold)', borderRadius: 16, boxShadow: '0 0 24px var(--tr-gold-glow)' } : undefined}
              >
                <TareeqCard
                  post={post}
                  initialLiked={likedIds.has(post.id)}
                  initialReaction={reactedPosts[post.id] ?? null}
                  initialBookmarked={bookmarkedIds.has(post.id)}
                  onMobileOpen={(postId, focusComments) => { setSheetPostId(postId); setSheetFocusComments(!!focusComments); }}
                  onDeleted={(id) => setPosts(prev => prev.filter(p => p.id !== id))}
                  onFeedRemove={sel => setPosts(prev => prev.filter(p => {
                    if (sel.postId && p.id === sel.postId) return false;
                    // A mute takes the author out of every feed; an unfollow only out of
                    // «أتابع», where following is the reason the post is there at all.
                    if (sel.authorId && p.userId === sel.authorId) {
                      if (sel.reason === 'mute') return false;
                      if (sel.reason === 'unfollow' && sortRef.current === 'following') return false;
                    }
                    return true;
                  }))}
                />
              </div>
            ))}
          </div>
          {cursor && <div ref={sentinelRef} className="h-4 mt-8" />}
          {loading && (
            <div className="flex justify-center mt-8">
              <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--tr-border-soft)', borderTopColor: 'var(--tr-gold)' }} />
            </div>
          )}
        </>
      )}
    </>
  );

  // Signed out while on the feed: the same page a guest gets from the server.
  if (!authLoading && !user) return <TareeqGatePage />;

  return (
    <div className="min-h-screen">
      <TareeqHeader
        onCreateClick={handleCreateClick}
        searchInput={searchInput}
        onSearch={setSearchInput}
        onToggleSidebar={() => setShowSidebar(v => !v)}
      />
      <TareeqPWA />

      {/* Pull to refresh indicator — mobile only */}
      {pullY > 12 && (
        <div
          className="fixed sm:hidden z-50 pointer-events-none flex items-center justify-center rounded-full"
          style={{
            top: `calc(56px + ${Math.min((pullY - 12) * 0.7, 48)}px)`,
            left: '50%', transform: 'translateX(-50%)',
            width: 36, height: 36,
            background: 'var(--tr-surface)',
            border: '1px solid var(--tr-border-soft)',
            boxShadow: '0 2px 10px rgba(0,0,0,0.10)',
            opacity: Math.min(pullY / PULL_THRESHOLD, 1),
          }}
        >
          <svg
            className={`w-5 h-5 ${pullRefreshing || pullY >= PULL_THRESHOLD ? 'animate-spin' : ''}`}
            style={{ color: 'var(--tr-gold)', transform: pullRefreshing ? undefined : `rotate(${pullY * 2.5}deg)` }}
            fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
        </div>
      )}

      {/* Notebook FAB — fixed right side */}
      {user && (
        <Link
          href="/tareeq/notebook"
          className="fixed z-40 flex items-center justify-center rounded-2xl shadow-lg transition-all active:scale-95 hover:scale-105"
          style={{
            right: 16,
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 80px)',
            width: 48,
            height: 48,
            background: 'var(--tr-surface)',
            border: '1px solid var(--tr-gold-dim)',
            boxShadow: '0 4px 20px rgba(0,0,0,0.18), 0 0 0 1px var(--tr-gold-dim)',
            color: 'var(--tr-gold)',
          }}
          title={isRtl ? 'دفتري' : 'My Notebook'}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 3.75H7.5A2.25 2.25 0 005.25 6v12A2.25 2.25 0 007.5 20.25h9a2.25 2.25 0 002.25-2.25V6A2.25 2.25 0 0016.5 3.75z"/>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 7.5h7.5M8.25 10.5h7.5M8.25 13.5h4.5"/>
            <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 3.75v3.75a.75.75 0 01-.75.75h-3a.75.75 0 01-.75-.75V3.75"/>
          </svg>
        </Link>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          DESKTOP: 3-column layout — left nav + center feed + right sidebar (lg+)
          Nav is in TareeqHeader (Facebook-style top nav)
          MOBILE:  single column with bottom nav (handled by TareeqShell)
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="pt-16 lg:max-w-[1280px] lg:mx-auto lg:px-4 lg:pt-4 lg:grid lg:grid-cols-[260px_minmax(0,1fr)_280px] lg:gap-5 lg:items-start">

        {/* ━━ LEFT SIDEBAR — desktop only ━━ */}
        <aside className="hidden lg:flex lg:flex-col sticky top-[72px] max-h-[calc(100vh-80px)] overflow-y-auto pb-4 gap-2" style={{ scrollbarWidth: 'none' }}>

          {/* Unified card: profile + nav + categories */}
          <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-subtle)' }}>

          {/* User profile card */}
          {user && (
            <div className="px-4 pt-4 pb-3" style={{ borderBottom: '1px solid var(--tr-border-subtle)' }}>
              <Link href={`/tareeq/u/${user.id}`} className="flex items-center gap-3 group">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name ?? ''} className="w-10 h-10 rounded-full object-cover shrink-0" style={{ border: '2px solid var(--tr-gold-dim)' }} />
                ) : (
                  <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-base shrink-0" style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)', border: '2px solid var(--tr-gold-dim)' }}>
                    {user.name?.charAt(0) ?? '?'}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate group-hover:underline" style={{ color: 'var(--tr-text-primary)' }}>{user.name}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--tr-text-muted)' }}>{isRtl ? 'عرض الملف الشخصي' : 'View profile'}</p>
                </div>
              </Link>
            </div>
          )}

          {/* Category shortcuts */}
          <div className="py-2 px-2">
            <p className="text-[10px] font-black mb-1 px-3" style={{ color: 'var(--tr-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {isRtl ? 'تصفح حسب' : 'Browse'}
            </p>
            {/* All */}
            <button
              onClick={() => handleCategoryChange('')}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors"
              style={{
                background: !category ? 'var(--tr-gold-glow)' : 'transparent',
                color: !category ? 'var(--tr-gold)' : 'var(--tr-text-secondary)',
                fontWeight: !category ? 700 : 600,
              }}
              onMouseEnter={e => { if (category) (e.currentTarget as HTMLElement).style.background = 'var(--tr-overlay)'; }}
              onMouseLeave={e => { if (category) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
            >
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" style={{ color: !category ? 'var(--tr-gold)' : 'var(--tr-text-muted)' }}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
              </svg>
              <span className="text-sm">{isRtl ? 'الكل' : 'All'}</span>
            </button>
            {/* Categories */}
            {CATEGORY_KEYS.map((key) => {
              const accent = CATEGORY_ACCENT_HEX[key] ?? 'var(--tr-gold)';
              const active = category === key;
              return (
                <button
                  key={key}
                  onClick={() => handleCategoryChange(active ? '' : key)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors"
                  style={{
                    background: active ? `${accent}18` : 'transparent',
                    color: active ? accent : 'var(--tr-text-secondary)',
                    fontWeight: active ? 700 : 600,
                  }}
                  onMouseEnter={e => { if (!active) (e.currentTarget as HTMLElement).style.background = 'var(--tr-overlay)'; }}
                  onMouseLeave={e => { if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                >
                  <CategoryIcon catKey={key} color={active ? accent : 'var(--tr-text-muted)'} />
                  <span className="text-sm">{isRtl ? TAREEQ_CATEGORIES[key].ar : TAREEQ_CATEGORIES[key].en}</span>
                </button>
              );
            })}
          </div>

          </div>{/* end unified sidebar card */}

          {/* My Groups widget */}
          {user && myGroups.length > 0 && (
            <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-subtle)' }}>
              <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid var(--tr-border-subtle)' }}>
                <p className="text-[10px] font-black" style={{ color: 'var(--tr-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {isRtl ? 'مجموعاتي' : 'My Groups'}
                </p>
                <Link href="/tareeq/groups" className="text-xs font-semibold" style={{ color: 'var(--tr-gold)' }}>
                  {isRtl ? 'الكل' : 'All'}
                </Link>
              </div>
              <div className="py-1">
                {myGroups.slice(0, 5).map(g => (
                  <Link key={g.id} href={`/tareeq/groups/${g.id}`}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors rounded-xl mx-1"
                    style={{ color: 'inherit', textDecoration: 'none' }}
                    onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--tr-overlay)'}
                    onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                  >
                    {g.imageUrl ? (
                      <img src={g.imageUrl} alt={g.name} className="w-9 h-9 rounded-2xl object-cover shrink-0" style={{ border: '1px solid var(--tr-border-soft)' }} />
                    ) : (
                      <div className="w-9 h-9 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0" style={{ background: 'rgba(45,212,191,0.12)', color: 'var(--tr-teal)', border: '1px solid rgba(45,212,191,0.2)' }}>
                        {g.name.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--tr-text-primary)' }}>{g.name}</p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--tr-text-muted)' }}>
                        {g.lastMessage ?? `${g.memberCount} ${isRtl ? 'عضو' : 'members'}`}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Saved Posts widget */}
          {user && (totalSaved > 0 || bookmarkFolders.length > 0) && (
            <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-subtle)' }}>
              <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid var(--tr-border-subtle)' }}>
                <p className="text-[10px] font-black" style={{ color: 'var(--tr-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {isRtl ? 'المحفوظات' : 'Saved'}
                </p>
                <Link href="/tareeq/saved" className="text-xs font-semibold" style={{ color: 'var(--tr-gold)' }}>
                  {isRtl ? 'عرض الكل' : 'See all'}
                </Link>
              </div>
              <div className="py-1">
                {/* All saved */}
                <Link href="/tareeq/saved"
                  className="flex items-center gap-3 px-4 py-2.5 transition-colors rounded-xl mx-1"
                  style={{ color: 'inherit', textDecoration: 'none' }}
                  onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--tr-overlay)'}
                  onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                >
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--tr-gold-glow)' }}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" style={{ color: 'var(--tr-gold)' }}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold" style={{ color: 'var(--tr-text-primary)' }}>{isRtl ? 'كل المحفوظات' : 'All Saved'}</p>
                    {totalSaved > 0 && <p className="text-[11px]" style={{ color: 'var(--tr-text-muted)' }}>{totalSaved} {isRtl ? 'علامة' : 'marks'}</p>}
                  </div>
                </Link>
                {/* Folders */}
                {bookmarkFolders.map(f => (
                  <Link key={f.id} href={`/tareeq/saved?folder=${f.id}`}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors rounded-xl mx-1"
                    style={{ color: 'inherit', textDecoration: 'none' }}
                    onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--tr-overlay)'}
                    onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                  >
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--tr-overlay)', border: '1px solid var(--tr-border-soft)' }}>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" style={{ color: 'var(--tr-text-muted)' }}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                      </svg>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--tr-text-primary)' }}>{f.name}</p>
                      <p className="text-[11px]" style={{ color: 'var(--tr-text-muted)' }}>{f._count.bookmarks} {isRtl ? 'علامة' : 'marks'}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <TareeqGamesLink />

          {/* Notebook widget */}
          {user && (
            <Link href="/tareeq/notebook"
              className="flex items-center gap-3 px-4 py-3.5 rounded-2xl transition"
              style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-subtle)', color: 'inherit', textDecoration: 'none' }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = 'var(--tr-gold-dim)'}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = 'var(--tr-border-subtle)'}
            >
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--tr-gold-glow)' }}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" style={{ color: 'var(--tr-gold)' }}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 3.75H7.5A2.25 2.25 0 005.25 6v12A2.25 2.25 0 007.5 20.25h9a2.25 2.25 0 002.25-2.25V6A2.25 2.25 0 0016.5 3.75z"/>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 7.5h7.5M8.25 10.5h7.5M8.25 13.5h4.5"/>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 3.75v3.75a.75.75 0 01-.75.75h-3a.75.75 0 01-.75-.75V3.75"/>
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold" style={{ color: 'var(--tr-text-primary)' }}>{isRtl ? 'دفتري' : 'My Notebook'}</p>
                <p className="text-[11px]" style={{ color: 'var(--tr-text-muted)' }}>{isRtl ? 'مساحة خاصة لأفكارك' : 'Private space for your thoughts'}</p>
              </div>
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" style={{ color: 'var(--tr-text-muted)' }}>
                <path strokeLinecap="round" strokeLinejoin="round" d={isRtl ? 'M15 19l-7-7 7-7' : 'M9 5l7 7-7 7'} />
              </svg>
            </Link>
          )}

        </aside>

        {/* ━━ CENTER — feed ━━ */}
        <div className="min-w-0" ref={feedTopRef}>

          {/* Sort tabs row — scrolls with content */}
          <div
            className="max-w-2xl lg:max-w-none mx-auto px-4 lg:pe-0 py-2 flex items-center gap-2"
            style={{ borderBottom: '1px solid var(--tr-border-subtle)', overflowX: 'auto', scrollbarWidth: 'none' }}
          >
            <h1 className="font-black text-xl shrink-0 me-1" style={{ color: 'var(--tr-text-primary)' }}>
              {isRtl ? 'اكتشف' : 'Discover'}
            </h1>
            {(['foryou', 'newest', 'useful', ...(user ? ['following'] : [])] as FeedSort[]).map(s => {
              const labels: Record<string, { full: string; short: string }> = {
                foryou:    { full: isRtl ? 'لك' : 'For you',     short: isRtl ? 'لك' : 'For you' },
                newest:    { full: isRtl ? 'جديد' : 'New',        short: isRtl ? 'جديد' : 'New' },
                useful:    { full: isRtl ? 'الأكثر نفعًا' : 'Most Useful', short: isRtl ? 'الأنفع ✦' : 'Top ✦' },
                following: { full: isRtl ? 'أتابع' : 'Feed',      short: isRtl ? 'أتابع' : 'Feed' },
              };
              const active = sort === s;
              return (
                <button
                  key={s}
                  onClick={() => handleSortChange(s)}
                  className="text-xs font-bold px-3 py-1.5 rounded-full transition-all shrink-0"
                  style={active
                    ? { background: 'var(--tr-gold)', color: '#fff', boxShadow: '0 2px 8px var(--tr-gold-glow)' }
                    : { background: 'var(--tr-overlay)', color: 'var(--tr-text-secondary)', border: '1px solid var(--tr-border-soft)' }
                  }
                >
                  <span className="hidden sm:inline">{labels[s].full}</span>
                  <span className="sm:hidden">{labels[s].short}</span>
                </button>
              );
            })}
          </div>

          {/* Category story circles — mobile only (desktop uses left nav) */}
          <div className="lg:hidden max-w-2xl mx-auto px-4 pb-5 flex gap-4 overflow-x-auto" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            <button onClick={() => handleCreateClick('text')} className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform" aria-label={isRtl ? 'إضافة علامة' : 'Add mark'}>
              <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: 'var(--tr-raised)', border: '2px dashed var(--tr-border-strong)' }}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" style={{ color: 'var(--tr-text-secondary)' }}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
              </div>
              <span className="text-[10px] font-semibold w-14 text-center truncate" style={{ color: 'var(--tr-text-muted)' }}>{isRtl ? 'إضافة' : 'Add'}</span>
            </button>

            <Link href="/tareeq/games" className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform" aria-label={isRtl ? 'ألعاب مسلم ليدر' : 'Moslim Leader games'}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/games/rahima-icon.webp" alt="" width={56} height={56} className="w-14 h-14 rounded-full object-cover" style={{ border: '2px solid var(--tr-gold)' }} />
              <span className="text-[10px] font-semibold w-14 text-center truncate" style={{ color: 'var(--tr-text-muted)' }}>{isRtl ? 'ألعاب' : 'Games'}</span>
            </Link>

            {user && (
              <button onClick={handleFollowingCircleClick} className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform">
                <div className="w-14 h-14 rounded-full flex items-center justify-center transition-all" style={{ background: sort === 'following' ? 'var(--tr-gold-glow)' : 'var(--tr-surface)', border: `2px solid ${sort === 'following' ? 'var(--tr-gold)' : 'var(--tr-border-soft)'}`, boxShadow: sort === 'following' ? '0 0 0 3px var(--tr-gold-glow)' : 'none' }}>
                  <svg className="w-6 h-6" fill="none" stroke={sort === 'following' ? 'var(--tr-gold)' : 'var(--tr-text-muted)'} strokeWidth={1.7} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                  </svg>
                </div>
                <span className="text-[10px] font-semibold w-14 text-center truncate" style={{ color: sort === 'following' ? 'var(--tr-gold)' : 'var(--tr-text-muted)' }}>{isRtl ? 'متابَعون' : 'Following'}</span>
              </button>
            )}

            <button onClick={() => { setSort(s => s === 'following' ? 'foryou' : s); handleCategoryChange(''); }} className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform">
              {(() => {
                const allActive = !category && sort !== 'following';
                return (
                  <>
                    <div className="w-14 h-14 rounded-full flex items-center justify-center transition-all" style={{ background: allActive ? 'var(--tr-gold-glow)' : 'var(--tr-surface)', border: `2px solid ${allActive ? 'var(--tr-gold)' : 'var(--tr-border-soft)'}`, boxShadow: allActive ? '0 0 0 3px var(--tr-gold-glow)' : 'none' }}>
                      <svg className="w-6 h-6" fill="none" stroke={allActive ? 'var(--tr-gold)' : 'var(--tr-text-muted)'} strokeWidth={1.7} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                      </svg>
                    </div>
                    <span className="text-[10px] font-semibold w-14 text-center truncate" style={{ color: allActive ? 'var(--tr-gold)' : 'var(--tr-text-muted)' }}>{isRtl ? 'الكل' : 'All'}</span>
                  </>
                );
              })()}
            </button>

            {CATEGORY_KEYS.map((key) => {
              const accent = CATEGORY_ACCENT_HEX[key] ?? 'var(--tr-gold)';
              const active = category === key;
              return (
                <button key={key} onClick={() => handleCategoryChange(active ? '' : key)} className="flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition-transform">
                  <div className="w-14 h-14 rounded-full flex items-center justify-center transition-all" style={{ background: active ? `${accent}22` : 'var(--tr-surface)', border: `2px solid ${active ? accent : 'var(--tr-border-soft)'}`, boxShadow: active ? `0 0 0 3px ${accent}22` : 'none' }}>
                    <CategoryIcon catKey={key} color={active ? accent : 'var(--tr-text-muted)'} />
                  </div>
                  <span className="text-[10px] font-semibold w-14 text-center truncate" style={{ color: active ? accent : 'var(--tr-text-muted)' }}>
                    {isRtl ? TAREEQ_CATEGORIES[key].ar : TAREEQ_CATEGORIES[key].en}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Feed */}
          <div className="max-w-2xl lg:max-w-none mx-auto px-4 py-2 pb-8">
            {feedContent}
          </div>
        </div>

        {/* ━━ RIGHT SIDEBAR — desktop only ━━ */}
        <aside className="hidden lg:flex lg:flex-col sticky top-[72px] max-h-[calc(100vh-80px)] overflow-y-auto pb-4 gap-3" style={{ scrollbarWidth: 'none' }}>

          {/* Trending posts widget */}
          {trendingPosts.length > 0 && (
            <div className="rounded-2xl p-4" style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-subtle)' }}>
              <p className="text-[10px] font-black mb-3" style={{ color: 'var(--tr-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {isRtl ? '⭐ الأكثر نفعًا' : '⭐ Trending'}
              </p>
              <div className="space-y-0.5">
                {trendingPosts.map((p, i) => (
                  <Link
                    key={p.id}
                    href={`/tareeq/${p.id}`}
                    className="flex items-start gap-2.5 p-2 rounded-xl transition-colors"
                    style={{ color: 'inherit', textDecoration: 'none' }}
                    onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--tr-overlay)'}
                    onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                  >
                    <span className="text-xs font-black w-5 shrink-0 mt-0.5 text-center" style={{ color: i === 0 ? 'var(--tr-gold)' : 'var(--tr-text-muted)' }}>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold leading-snug line-clamp-2" style={{ color: 'var(--tr-text-primary)' }}>
                        {p.title || p.content.slice(0, 70)}
                      </p>
                      <p className="text-[10px] mt-1 flex items-center gap-1.5" style={{ color: 'var(--tr-text-muted)' }}>
                        <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" /></svg>
                        {p.likeCount}
                        <span className="truncate">· {p.authorName}</span>
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Suggested users widget — quick discover */}
          <div className="rounded-2xl p-4" style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-subtle)' }}>
            <p className="text-[10px] font-black mb-3" style={{ color: 'var(--tr-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {isRtl ? 'اكتشف طريق' : 'Discover Tareeq'}
            </p>
            <div className="space-y-2">
              {([
                { label: isRtl ? 'استكشف التجارب' : 'Explore Experiences', cat: 'experience', accent: CATEGORY_ACCENT_HEX.experience },
                { label: isRtl ? 'اقرأ القصص' : 'Read Stories', cat: 'story', accent: CATEGORY_ACCENT_HEX.story },
                { label: isRtl ? 'شارك فكرة' : 'Share an Idea', cat: 'idea', accent: CATEGORY_ACCENT_HEX.idea },
                { label: isRtl ? 'تصفح الأسئلة' : 'Browse Questions', cat: 'question', accent: CATEGORY_ACCENT_HEX.question },
              ] as { label: string; cat: string; accent: string }[]).map(({ label, cat, accent }) => (
                <Link
                  key={cat}
                  href={`/tareeq/category/${cat}`}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start transition-colors"
                  style={{ background: 'var(--tr-overlay)', border: `1px solid ${accent}22`, textDecoration: 'none', display: 'flex' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = `${accent}14`; (e.currentTarget as HTMLElement).style.borderColor = `${accent}44`; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'var(--tr-overlay)'; (e.currentTarget as HTMLElement).style.borderColor = `${accent}22`; }}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: accent }} />
                  <span className="text-xs font-semibold" style={{ color: 'var(--tr-text-secondary)' }}>{label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Utility widgets (share, notifications, install, store, about) */}
          <TareeqSidebar />
        </aside>
      </div>

      {/* Mobile sidebar drawer */}
      {showSidebar && (
        <>
          <div className="fixed inset-0 z-40 lg:hidden" style={{ background: 'rgba(7,13,20,0.6)' }} onClick={() => setShowSidebar(false)} />
          <div
            className="fixed inset-y-0 end-0 w-72 max-w-[90vw] z-50 lg:hidden overflow-y-auto p-4"
            style={{ background: 'var(--tr-surface)', boxShadow: isRtl ? '8px 0 40px rgba(0,0,0,0.5)' : '-8px 0 40px rgba(0,0,0,0.5)' }}
          >
            <button onClick={() => setShowSidebar(false)} className="mb-4 transition" style={{ color: 'var(--tr-text-muted)' }} aria-label={isRtl ? 'إغلاق' : 'Close'}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <TareeqSidebar />
          </div>
        </>
      )}

      <TareeqInstallBanner />
      <InstallSheet name="طريق" nameEn="Tareeq" icon="/Tareeq-small.png" color="#1f3a5f" />
      {showCreate && (
        <TareeqCreateModal
          initialContent={sharePrefill}
          initialFile={cameraFile ?? undefined}
          mode={createMode}
          onClose={() => { setShowCreate(false); setSharePrefill(''); setCameraFile(null); setCreateMode('text'); }}
          onCreated={(id?: string) => {
            setSharePrefill('');
            loadPosts(category, search, null, sort);
            if (id) { setNewPostId(id); setTimeout(() => setNewPostId(null), 3000); }
            setTimeout(() => feedTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
          }}
        />
      )}
      {showGate && <TareeqLoginGate onClose={() => setShowGate(false)} />}
      {sheetPostId && (
        <TareeqPostSheet
          postId={sheetPostId}
          focusComments={sheetFocusComments}
          onClose={() => { setSheetPostId(null); setSheetFocusComments(false); }}
          onDeleted={(id) => { setPosts(prev => prev.filter(p => p.id !== id)); setSheetPostId(null); setSheetFocusComments(false); }}
          onReacted={(id, reaction) => setReactedPosts(prev => { const next = { ...prev }; if (reaction) next[id] = reaction; else delete next[id]; return next; })}
          onCommented={(id) => setPosts(prev => prev.map(p => p.id === id ? { ...p, commentCount: p.commentCount + 1 } : p))}
          onCommentDeleted={(id) => setPosts(prev => prev.map(p => p.id === id ? { ...p, commentCount: Math.max(0, p.commentCount - 1) } : p))}
        />
      )}
    </div>
  );
}

