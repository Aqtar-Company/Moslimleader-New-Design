'use client';
import { useTareeqViewer } from '@/context/TareeqViewerContext';
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import TareeqVideo from '@/components/tareeq/TareeqVideo';
import TareeqVerifiedMark from '@/components/tareeq/TareeqVerifiedMark';
import TareeqImageViewer from '@/components/tareeq/TareeqImageViewer';
import { useRouter } from 'next/navigation';
import { useLang } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { useTareeqNotifications } from '@/context/TareeqNotificationsContext';
import { compressImage } from '@/lib/compress-image';
import { prewireOutRingPipeline } from '@/lib/tareeq-ring-pipeline';
import TareeqCallScreen from '@/components/tareeq/TareeqCallScreen';
import TareeqEmojiPicker from '@/components/tareeq/TareeqEmojiPicker';
import TareeqNotebookPopup from '@/components/tareeq/TareeqNotebookPopup';

interface Message {
  id: string;
  content: string;
  imageUrl?: string | null;
  videoUrl?: string | null;
  audioUrl?: string | null;
  read: boolean;
  createdAt: string;
  senderId: string;
  sender: { id: string; name: string; avatarUrl?: string | null; tareeqGender?: string | null };
  replyToId?: string | null;
  replyToContent?: string | null;
  sharedPostId?: string | null;
  sharedPostExcerpt?: string | null;
  sharedPostAuthor?: string | null;
  sharedPostTitle?: string | null;
  sharedPostImageUrl?: string | null;
  isDeletedForEveryone?: boolean;
}
interface OtherUser { id: string; name: string; avatarUrl?: string | null; tareeqGender?: string | null; tareeqLastSeen?: string | null }

interface CallEvent {
  id: string;
  type: 'audio' | 'video';
  status: 'ended' | 'missed' | 'rejected';
  callerId: string;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
}

interface MsgGroup {
  senderId: string;
  mine: boolean;
  msgs: Message[];
  senderInfo: { name: string; avatarUrl?: string | null; tareeqGender?: string | null };
}

type DayItem = MsgGroup | { __isCall: true; call: CallEvent };

// Build timeline by walking all events in time order, grouping consecutive same-sender
// messages, and inserting call events as group-breakers. This ensures call bubbles
// always appear at their correct chronological position.
function buildTimeline(messages: Message[], calls: CallEvent[], myId: string): { time: string; item: DayItem }[] {
  const allEvents: ({ type: 'msg'; msg: Message; t: string } | { type: 'call'; call: CallEvent; t: string })[] = [
    ...messages.map(m => ({ type: 'msg' as const, msg: m, t: m.createdAt })),
    ...calls.map(c => ({ type: 'call' as const, call: c, t: c.createdAt })),
  ];
  allEvents.sort((a, b) => a.t.localeCompare(b.t));

  const items: { time: string; item: DayItem }[] = [];
  let currentGroup: MsgGroup | null = null;

  for (const ev of allEvents) {
    if (ev.type === 'call') {
      if (currentGroup) {
        items.push({ time: currentGroup.msgs[currentGroup.msgs.length - 1].createdAt, item: currentGroup as DayItem });
        currentGroup = null;
      }
      items.push({ time: ev.call.createdAt, item: { __isCall: true, call: ev.call } as DayItem });
    } else {
      const msg = ev.msg;
      if (currentGroup && currentGroup.senderId === msg.senderId) {
        currentGroup.msgs.push(msg);
      } else {
        if (currentGroup) {
          items.push({ time: currentGroup.msgs[currentGroup.msgs.length - 1].createdAt, item: currentGroup as DayItem });
        }
        currentGroup = { senderId: msg.senderId, mine: msg.senderId === myId, msgs: [msg], senderInfo: msg.sender };
      }
    }
  }
  if (currentGroup) {
    items.push({ time: currentGroup.msgs[currentGroup.msgs.length - 1].createdAt, item: currentGroup as DayItem });
  }
  return items;
}

function formatTime(dateStr: string) {
  try {
    return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch { return ''; }
}

function fmtDur(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatDay(dateStr: string, isRtl: boolean) {
  try {
    const d = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return isRtl ? 'اليوم' : 'Today';
    if (d.toDateString() === yesterday.toDateString()) return isRtl ? 'أمس' : 'Yesterday';
    return d.toLocaleDateString(isRtl ? 'ar' : 'en', { day: 'numeric', month: 'short' });
  } catch { return ''; }
}

function isOnline(lastSeen: string | null | undefined) {
  if (!lastSeen) return false;
  return Date.now() - new Date(lastSeen).getTime() < 3 * 60 * 1000;
}

// WhatsApp-style double tick SVG
function ReadTick({ read }: { read: boolean }) {
  return (
    <svg width="16" height="11" viewBox="0 0 16 11" fill="none" style={{ display: 'inline', verticalAlign: 'middle', marginInlineStart: 3 }}>
      {/* First tick */}
      <path d="M1 5.5L4.5 9L10 3" stroke={read ? '#34d399' : 'rgba(255,255,255,0.55)'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      {/* Second tick (only visible when delivered/read) */}
      <path d="M5 5.5L8.5 9L14 3" stroke={read ? '#34d399' : 'rgba(255,255,255,0.55)'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function fmtDuration(s: number) {
  if (!isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
}

const MSG_BLUE      = '#1a6ed4';
const MSG_BLUE_SOFT = 'rgba(26,110,212,0.10)';

let activeAudioEl: HTMLAudioElement | null = null;

function VoiceMessage({ url, mine }: { url: string; mine: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [curTime, setCurTime] = useState(0);
  const [hasError, setHasError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Only show error state after the user has explicitly tapped play.
  // onerror can fire from preload='metadata' failing (R2 CORS / network) before
  // the user tries to play — we don't want to flash the error bubble immediately.
  const triedRef = useRef(false);

  // Seeded pseudo-random waveform — 24 bars for a cleaner, less dense look
  const bars = useMemo(() => {
    let h = url.split('').reduce((a, c) => ((a * 31 + c.charCodeAt(0)) | 0), 0x811c9dc5);
    return Array.from({ length: 24 }, () => {
      h ^= h << 13; h ^= h >> 7; h ^= h << 17;
      return 0.15 + (Math.abs(h) % 85) / 100;
    });
  }, [url]);

  useEffect(() => {
    const a = new Audio();
    a.src = url;
    a.preload = 'metadata';
    audioRef.current = a;
    a.onloadedmetadata = () => {
      if (isFinite(a.duration) && a.duration > 0) {
        setDuration(a.duration);
      } else {
        // WebM from MediaRecorder has no duration header — seek to end to discover length
        a.currentTime = 1e10;
      }
    };
    let durationDiscovered = false;
    a.onseeked = () => {
      if (durationDiscovered) return; // prevent loop when we reset currentTime to 0
      if (!isFinite(a.duration) || a.duration <= 0) {
        durationDiscovered = true;
        const discovered = a.currentTime;
        if (discovered > 0) setDuration(discovered);
        a.currentTime = 0;
      }
    };
    a.ontimeupdate = () => {
      setCurTime(a.currentTime);
      setProgress(a.duration > 0 ? a.currentTime / a.duration : 0);
    };
    // Note: onplay is intentionally NOT used — the 'play' event can silently not
    // fire on mobile browsers (esp. Chrome Android). setPlaying(true) is set
    // optimistically in toggle() at the moment play() is called instead.
    a.onpause = () => { if (activeAudioEl === a) activeAudioEl = null; setPlaying(false); };
    a.onended = () => {
      if (activeAudioEl === a) activeAudioEl = null;
      setPlaying(false); setProgress(0); setCurTime(0);
      a.currentTime = 0;
    };
    a.onerror = () => {
      if (activeAudioEl === a) activeAudioEl = null;
      setPlaying(false);
      if (triedRef.current) setHasError(true); // only show error bubble if user already tapped play
    };
    return () => { a.pause(); a.src = ''; if (activeAudioEl === a) activeAudioEl = null; };
  }, [url]);

  function toggle() {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      a.pause();
    } else {
      if (activeAudioEl && activeAudioEl !== a) activeAudioEl.pause();
      activeAudioEl = a;
      triedRef.current = true;
      setPlaying(true); // optimistic — don't wait for 'play' event which may not fire on mobile
      a.play().catch(() => {
        setPlaying(false);
        if (activeAudioEl === a) activeAudioEl = null;
        setHasError(true);
      });
    }
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    const a = audioRef.current;
    if (!a || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    a.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
  }

  const fg = mine ? 'rgba(255,255,255,0.92)' : 'var(--tr-text-primary)';
  const fgDim = mine ? 'rgba(255,255,255,0.35)' : 'var(--tr-text-muted)';

  if (hasError) {
    return (
      <div className="flex items-center gap-2 py-1 px-0.5" style={{ minWidth: 190, maxWidth: 250 }}>
        <div className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center" style={{ background: mine ? 'rgba(255,255,255,0.12)' : 'var(--tr-overlay)' }}>
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" stroke={mine ? 'rgba(255,255,255,0.55)' : 'var(--tr-text-muted)'} strokeWidth="1.8" strokeLinecap="round"/></svg>
        </div>
        <span style={{ fontSize: 11, color: mine ? 'rgba(255,255,255,0.55)' : 'var(--tr-text-muted)' }}>
          تعذّر تشغيل الصوت
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 py-2 px-1" style={{ minWidth: 180, maxWidth: 240 }}>
      {/* Play / Pause */}
      <button
        onClick={toggle}
        className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition active:scale-90"
        style={{ background: mine ? 'rgba(255,255,255,0.20)' : MSG_BLUE_SOFT }}
      >
        {playing
          ? <svg width="13" height="13" fill={mine ? '#fff' : MSG_BLUE} viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
          : <svg width="13" height="13" fill={mine ? '#fff' : MSG_BLUE} viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
        }
      </button>

      {/* Waveform + seek */}
      <div className="flex-1 flex items-center gap-[2.5px] cursor-pointer relative" onClick={seek} style={{ height: 24 }}>
        {/* Track */}
        <div className="absolute inset-0 rounded-full" style={{ background: mine ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.04)' }} />
        {bars.map((h, i) => {
          const played = (i / bars.length) < progress;
          return (
            <div key={i} style={{
              width: 2, height: Math.max(3, h * 22), borderRadius: 2,
              background: played ? (mine ? '#fff' : MSG_BLUE) : (mine ? 'rgba(255,255,255,0.30)' : 'var(--tr-border-soft)'),
              transition: 'background 80ms', flexShrink: 0, position: 'relative',
            }} />
          );
        })}
      </div>

      {/* Duration */}
      <span style={{ fontSize: 10, color: fgDim, flexShrink: 0, fontVariantNumeric: 'tabular-nums', minWidth: 28 }}>
        {playing ? fmtDuration(curTime) : fmtDuration(duration)}
      </span>
    </div>
  );
}

function Inner({ conversationId }: { conversationId: string }) {
  const { veilStyle } = useTareeqViewer();
  const { isRtl } = useLang();
  const { user, isLoading: authLoading } = useAuth();
  const { refresh } = useTareeqNotifications();
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  // The API caps a page at 30 messages and returns nextCursor for going further back —
  // without wiring it up, any conversation past its first 30 messages permanently hid
  // its earlier history with no way to reach it.
  const [olderCursor, setOlderCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [calls, setCalls] = useState<CallEvent[]>([]);
  const [otherUser, setOtherUser] = useState<OtherUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'audio' | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showEmoji, setShowEmoji] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [micSeconds, setMicSeconds] = useState(0);
  const [micError, setMicError] = useState('');
  const [waveformBars, setWaveformBars] = useState<number[]>(Array(24).fill(0.15));
  const [showNotebook, setShowNotebook] = useState(false);
  const [replyingTo, setReplyingTo] = useState<{ id: string; content: string; senderName: string } | null>(null);
  const [msgActionSheet, setMsgActionSheet] = useState<{ id: string; mine: boolean; content: string; senderName: string } | null>(null);
  /** An image opened full screen from a bubble. */
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [copiedNote, setCopiedNote] = useState(false);

  /**
   * Copy a message's text to the clipboard.
   *
   * `navigator.clipboard` needs a secure context and is refused by some in-app browsers, so
   * the `execCommand` fallback stays — otherwise "copy" silently does nothing on exactly the
   * devices most members use.
   */
  const copyMessageText = useCallback(async (text: string) => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch { ok = false; }
    }
    if (ok) { setCopiedNote(true); setTimeout(() => setCopiedNote(false), 1800); }
    return ok;
  }, []);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deleteType, setDeleteType] = useState<'me' | 'everyone'>('me');
  const [deleteError, setDeleteError] = useState('');
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const micTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const micIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cancelledMicRef = useRef(false);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const animAudioCtxRef = useRef<AudioContext | null>(null);
  const conversationIdRef = useRef(conversationId);
  // Keep in sync when the component is reused across chats (desktop sidebar navigation
  // doesn't remount this page) — without this, a voice note recorded after switching
  // conversations was posted to the previously-open conversation's id.
  useEffect(() => { conversationIdRef.current = conversationId; }, [conversationId]);
  const attachInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const presenceRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const latestIdRef = useRef<string>('');
  const callCountRef = useRef<number>(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inputBarRef = useRef<HTMLDivElement>(null);
  const shouldScrollRef = useRef(true);
  // Tracks whether the reader is currently near the bottom of the scroll — an incoming
  // message used to force-scroll unconditionally, yanking anyone who'd scrolled up to
  // read history back down to the newest message.
  const isNearBottomRef = useRef(true);
  const knownIdsRef = useRef<Set<string>>(new Set());
  const scrollRestoreRef = useRef<{ height: number; top: number } | null>(null);

  // Call state
  const [activeCall, setActiveCall] = useState<{
    callId: string; role: 'caller' | 'callee'; callType: 'audio' | 'video'; offer?: string;
  } | null>(null);

  // Desktop sidebar — conversations list
  interface SidebarConv { id: string; lastMessage?: string | null; lastMessageAt?: string | null; unreadCount: number; otherUser: { id: string; name: string; avatarUrl?: string | null; tareeqGender?: string | null } }
  const [sidebarConvs, setSidebarConvs] = useState<SidebarConv[]>([]);
  const [sidebarLoading, setSidebarLoading] = useState(true);

  useEffect(() => {
    fetch('/api/tareeq/conversations', { credentials: 'include' })
      .then(r => r.json()).then(d => setSidebarConvs(d.conversations ?? [])).catch(() => {})
      .finally(() => setSidebarLoading(false));
  }, []);

  function playMsgChime() {
    try {
      const ACtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!ACtx) return;
      const ctx = new ACtx();
      const resume = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
      resume.then(() => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.28, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.35);
        osc.onended = () => ctx.close().catch(() => {});
      }).catch(() => {});
    } catch { /* ignore */ }
  }

  const loadMessages = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/tareeq/conversations/${conversationId}`, { credentials: 'include' });
      if (res.status === 403 || res.status === 404) { router.push('/tareeq/inbox'); return; }
      if (res.ok) {
        const d = await res.json();
        const msgs: Message[] = d.messages ?? [];
        const callEvents: CallEvent[] = d.calls ?? [];
        setMessages(msgs);
        setCalls(callEvents);
        setOtherUser(d.otherUser ?? null);
        setOlderCursor(d.nextCursor ?? null);
        latestIdRef.current = msgs.length ? msgs[msgs.length - 1].id : '';
        callCountRef.current = callEvents.length;
        refresh();
      }
    } catch { /* ignore */ } finally {
      if (!silent) setLoading(false);
    }
  }, [conversationId, router, refresh]);

  // Prepends an older page above the currently-loaded messages, preserving the reader's
  // visual scroll position (otherwise the container jumps to the top after content is
  // added above what's on screen).
  async function loadOlderMessages() {
    if (!olderCursor || loadingOlder) return;
    setLoadingOlder(true);
    const el = messagesContainerRef.current;
    const prevScrollHeight = el?.scrollHeight ?? 0;
    const prevScrollTop = el?.scrollTop ?? 0;
    try {
      const res = await fetch(`/api/tareeq/conversations/${conversationId}?cursor=${olderCursor}`, { credentials: 'include' });
      if (res.ok) {
        const d = await res.json();
        const older: Message[] = d.messages ?? [];
        scrollRestoreRef.current = { height: prevScrollHeight, top: prevScrollTop };
        setMessages(prev => [...older, ...prev]);
        setOlderCursor(d.nextCursor ?? null);
      }
    } catch { /* offline */ } finally {
      setLoadingOlder(false);
    }
  }

  // Ping own presence every 30s while conversation is open
  useEffect(() => {
    if (!user) return;
    const ping = () => fetch('/api/tareeq/presence', { method: 'POST', credentials: 'include' }).catch(() => {});
    ping();
    presenceRef.current = setInterval(ping, 30_000);
    return () => { if (presenceRef.current) clearInterval(presenceRef.current); };
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push('/tareeq/login'); return; }
    loadMessages();
    pollingRef.current = setInterval(async () => {
      const res = await fetch(`/api/tareeq/conversations/${conversationId}`, { credentials: 'include' }).catch(() => null);
      if (!res || !res.ok) return;
      const d = await res.json();
      const msgs: Message[] = d.messages ?? [];
      const callEvents: CallEvent[] = d.calls ?? [];
      const newLatest = msgs.length ? msgs[msgs.length - 1].id : '';
      const newCallCount = callEvents.length;

      // The poll only ever returns the newest page. It must MERGE into local state, never
      // replace it: a wholesale setMessages(msgs) both wiped any earlier history the
      // reader had loaded via "load earlier messages" (within ~3s of loading it) and, if
      // the response predated a just-sent message, briefly erased that message too.
      // Merging by id fixes both, and also picks up read-receipt changes on known rows.
      const mergeIn = (incoming: Message[]) => setMessages(prev => {
        if (prev.length === 0) return incoming;
        const byId = new Map(prev.map(m => [m.id, m]));
        for (const m of incoming) byId.set(m.id, m);
        return [...byId.values()].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        );
      });

      const isNewer = newLatest !== '' && newLatest !== latestIdRef.current;

      if (isNewer) {
        const latestMsg = msgs[msgs.length - 1];
        const knownIds = knownIdsRef.current;
        const isGenuinelyNew = latestMsg ? !knownIds.has(latestMsg.id) : false;
        if (isGenuinelyNew && latestMsg && latestMsg.senderId !== user?.id) playMsgChime();
        // Only auto-scroll if the reader was already near the bottom, or the new message
        // is their own (e.g. sent from another tab/device) — otherwise leave them where
        // they are while reading earlier messages.
        if (isGenuinelyNew && (isNearBottomRef.current || latestMsg?.senderId === user?.id)) {
          shouldScrollRef.current = true;
        }
        mergeIn(msgs);
        latestIdRef.current = newLatest;
        refresh();
        // Keep sidebar in sync with active conversation's latest message
        if (latestMsg) {
          const preview = latestMsg.content || (latestMsg.imageUrl ? '📷' : latestMsg.audioUrl ? '🎙️' : '');
          setSidebarConvs(prev => prev.map(c =>
            c.id === conversationId
              ? { ...c, lastMessage: preview, lastMessageAt: latestMsg.createdAt, unreadCount: 0 }
              : c
          ));
        }
      } else {
        // Same newest message — still merge so read-status (seen ticks) changes land,
        // without discarding earlier history the reader loaded.
        mergeIn(msgs);
      }

      if (newCallCount !== callCountRef.current) {
        setCalls(callEvents);
        callCountRef.current = newCallCount;
      }

      // Update other user's presence from poll response
      if (d.otherUser) setOtherUser(d.otherUser);
    }, 3_000);
    return () => { if (pollingRef.current) clearInterval(pollingRef.current); };
  }, [authLoading, user, router, loadMessages, conversationId, refresh]);

  useEffect(() => {
    knownIdsRef.current = new Set(messages.map(m => m.id));
    // Re-anchor to what is actually on screen. Deleting the newest message (delete-for-me
    // removes it from the server's response entirely) used to leave latestIdRef pointing
    // at an id the poll could never return again.
    if (messages.length) latestIdRef.current = messages[messages.length - 1].id;
  }, [messages]);

  function scrollToBottom(smooth = false) {
    const el = messagesContainerRef.current;
    if (!el) return;
    if (smooth) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }

  // Scroll to bottom on new messages — useLayoutEffect fires before paint, no visible flash
  useLayoutEffect(() => {
    // Prepended history: keep the reader's viewport anchored to the same message rather
    // than letting the taller container shift it.
    const restore = scrollRestoreRef.current;
    if (restore) {
      const el = messagesContainerRef.current;
      if (el) el.scrollTop = el.scrollHeight - restore.height + restore.top;
      scrollRestoreRef.current = null;
      return;
    }
    if (shouldScrollRef.current) {
      scrollToBottom(false);
      shouldScrollRef.current = false;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // Initial scroll
  useEffect(() => {
    if (!loading) {
      shouldScrollRef.current = true;
      setTimeout(() => scrollToBottom(false), 80);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // Push input bar above iOS keyboard using visualViewport
  useEffect(() => {
    const bar = inputBarRef.current;
    if (!bar || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const onResize = () => {
      const offset = window.innerHeight - (vv.height + vv.offsetTop);
      bar.style.bottom = offset > 0 ? `${offset}px` : '0px';
    };
    vv.addEventListener('resize', onResize);
    vv.addEventListener('scroll', onResize);
    return () => { vv.removeEventListener('resize', onResize); vv.removeEventListener('scroll', onResize); };
  }, []);

  // Cleanup mic on unmount
  useEffect(() => {
    return () => {
      cancelledMicRef.current = true;
      if (micTimerRef.current) clearTimeout(micTimerRef.current);
      if (micIntervalRef.current) clearInterval(micIntervalRef.current);
      try { mediaRecorderRef.current?.stop(); } catch { /* already stopped */ }
    };
  }, []);

  async function handleMedia(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalPreview(null); setMediaUrl(null); setMediaType(null); setUploadProgress(0);
    if (file.type.startsWith('image/')) {
      setLocalPreview(URL.createObjectURL(file));
    }
    setUploading(true);
    try {
      const isImage = file.type.startsWith('image/');
      const uploadFile = isImage ? await compressImage(file, { maxWidth: 1920, maxHeight: 1920, quality: 0.82 }) : file;
      const form = new FormData(); form.append('file', uploadFile);
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/tareeq/upload'); xhr.withCredentials = true;
        xhr.upload.onprogress = ev => { if (ev.lengthComputable) setUploadProgress(Math.round((ev.loaded / ev.total) * 100)); };
        xhr.onload = () => {
          try {
            const data = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300) { setMediaUrl(data.url); setMediaType(data.type); setUploadProgress(100); resolve(); }
            else { setSendError(data.error || 'فشل رفع الملف'); reject(); }
          } catch { setSendError('فشل رفع الملف'); reject(); }
        };
        xhr.onerror = () => { setSendError('فشل رفع الملف'); reject(); };
        xhr.send(form);
      });
    } catch { /* error set above */ }
    finally { setUploading(false); e.target.value = ''; }
  }

  async function startCall(callType: 'audio' | 'video') {
    if (!otherUser || !user) return;
    prewireOutRingPipeline(); // sync, within gesture frame — locks loudspeaker route
    try {
      const res = await fetch('/api/tareeq/calls', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ calleeId: otherUser.id, type: callType }),
      });
      if (res.ok) {
        const { callId } = await res.json();
        setActiveCall({ callId, role: 'caller', callType });
      }
    } catch { /* network error — ignore */ }
  }

  async function handleDeleteMessage(msgId: string, type: 'me' | 'everyone') {
    setDeletingMsgId(msgId);
    setDeleteError('');
    try {
      const res = await fetch(`/api/tareeq/conversations/${conversationId}/messages/${msgId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteType: type }),
      });
      if (res.ok) {
        if (type === 'everyone') {
          // Tombstone — replace with deleted marker for both sides
          setMessages(prev => prev.map(m =>
            m.id === msgId
              ? { ...m, content: '', imageUrl: null, videoUrl: null, audioUrl: null, replyToContent: null, isDeletedForEveryone: true }
              : m
          ));
        } else {
          // Hidden only for me — remove from local list
          setMessages(prev => prev.filter(m => m.id !== msgId));
        }
        setMsgActionSheet(null);
        setDeleteConfirmId(null);
      } else {
        const data = await res.json().catch(() => ({}));
        setDeleteError(data.error || (isRtl ? 'فشل الحذف، حاول مرة أخرى' : 'Delete failed, try again'));
      }
    } catch {
      setDeleteError(isRtl ? 'خطأ في الاتصال' : 'Connection error');
    } finally {
      setDeletingMsgId(null);
    }
  }

  async function handleSend() {
    if ((!input.trim() && !mediaUrl) || sending || uploading) return;
    setSending(true);
    setSendError('');
    try {
      const res = await fetch(`/api/tareeq/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          content: input.trim(),
          imageUrl: mediaType === 'image' ? mediaUrl : null,
          videoUrl: mediaType === 'video' ? mediaUrl : null,
          audioUrl: mediaType === 'audio' ? mediaUrl : null,
          ...(replyingTo ? { replyToId: replyingTo.id } : {}),
        }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.message) {
          shouldScrollRef.current = true;
          setMessages(prev => { const updated = [...prev, d.message as Message]; latestIdRef.current = d.message.id; return updated; });
        }
        setInput('');
        setShowEmoji(false);
        setMediaUrl(null); setMediaType(null); setLocalPreview(null); setUploadProgress(0);
        setReplyingTo(null);
        refresh();
        // Refocus textarea to keep keyboard visible on mobile
        setTimeout(() => textareaRef.current?.focus(), 0);
      } else {
        const d = await res.json().catch(() => ({}));
        setSendError(d.error || (isRtl ? 'فشل الإرسال' : 'Send failed'));
      }
    } catch {
      // Mobile networks briefly drop — the server may have processed the request
      // even though the client got a network error. Wait 1.5s then poll to confirm.
      let confirmed = false;
      try {
        await new Promise(r => setTimeout(r, 1500));
        const check = await fetch(`/api/tareeq/conversations/${conversationId}`, { credentials: 'include' });
        if (check.ok) {
          const d = await check.json();
          const msgs: Message[] = d.messages ?? [];
          const newLatest = msgs.length ? msgs[msgs.length - 1].id : '';
          if (newLatest && newLatest !== latestIdRef.current) {
            confirmed = true;
            shouldScrollRef.current = true;
            setMessages(msgs);
            latestIdRef.current = newLatest;
            setInput('');
            setShowEmoji(false);
            setMediaUrl(null); setMediaType(null); setLocalPreview(null); setUploadProgress(0);
            setReplyingTo(null);
            refresh();
            setTimeout(() => textareaRef.current?.focus(), 0);
          }
        }
      } catch { /* ignore secondary check failure */ }
      if (!confirmed) setSendError(isRtl ? 'خطأ في الشبكة' : 'Network error');
    } finally {
      setSending(false);
    }
  }

  function stopMicCleanup() {
    if (micIntervalRef.current) { clearInterval(micIntervalRef.current); micIntervalRef.current = null; }
    if (micTimerRef.current) { clearTimeout(micTimerRef.current); micTimerRef.current = null; }
    if (animFrameRef.current) { cancelAnimationFrame(animFrameRef.current); animFrameRef.current = null; }
    analyserRef.current = null;
    animAudioCtxRef.current?.close().catch(() => {});
    animAudioCtxRef.current = null;
    setWaveformBars(Array(24).fill(0.15));
  }

  function cancelMic() {
    // Stop recorder in cancel mode — onstop will see cancelledRef and skip upload
    cancelledMicRef.current = true;
    mediaRecorderRef.current?.stop();
    stopMicCleanup();
    setMicActive(false);
    setMicSeconds(0);
  }

  async function handleMic() {
    // Tapping mic while recording → send (stop triggers upload)
    if (micActive) {
      cancelledMicRef.current = false;
      mediaRecorderRef.current?.stop();
      return;
    }

    setMicError('');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setMicError(isRtl ? 'يرجى السماح بالوصول للميكروفون' : 'Microphone access denied');
      setTimeout(() => setMicError(''), 3000);
      return;
    }

    audioChunksRef.current = [];
    cancelledMicRef.current = false;

    // Real-time waveform from mic stream
    try {
      const ACtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (ACtx) {
        const actx = new ACtx();
        animAudioCtxRef.current = actx;
        const analyser = actx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.6;
        actx.createMediaStreamSource(stream).connect(analyser);
        analyserRef.current = analyser;
        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const drawFrame = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(freqData);
          setWaveformBars(Array.from({ length: 24 }, (_, i) => {
            const idx = Math.floor((i / 24) * freqData.length);
            return Math.max(0.1, freqData[idx] / 255);
          }));
          animFrameRef.current = requestAnimationFrame(drawFrame);
        };
        drawFrame();
      }
    } catch { /* AudioContext not supported */ }

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm'
      : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus') ? 'audio/ogg;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/ogg') ? 'audio/ogg'
      : ''; // Safari fallback: uses its default (mp4/aac)
    const mr = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    mediaRecorderRef.current = mr;
    // Bound at record time, not at send time — a voice note belongs to the conversation
    // it was recorded in, even if the user navigates to another chat before releasing.
    const recordingConvId = conversationIdRef.current;

    mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };

    mr.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      stopMicCleanup();
      setMicActive(false);
      setMicSeconds(0);

      if (cancelledMicRef.current) return; // user cancelled — discard

      // Use the actual mimeType the recorder chose (important for Safari mp4 fallback)
      const actualMime = mr.mimeType || mimeType || 'audio/webm';
      const blob = new Blob(audioChunksRef.current, { type: actualMime });
      if (blob.size < 100) return; // too short — discard

      const baseActual = actualMime.split(';')[0];
      const ext = baseActual.includes('ogg') ? 'ogg' : baseActual.includes('mp4') || baseActual.includes('aac') ? 'm4a' : 'webm';

      setUploading(true);
      setUploadProgress(30);
      try {
        const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: actualMime });
        const form = new FormData(); form.append('file', file);
        const upRes = await fetch('/api/tareeq/upload', { method: 'POST', body: form, credentials: 'include' });
        setUploadProgress(70);
        if (!upRes.ok) {
          const err = await upRes.json().catch(() => ({}));
          setMicError(err.error ?? (isRtl ? 'فشل رفع الصوت' : 'Upload failed'));
          setTimeout(() => setMicError(''), 3000);
          return;
        }
        const { url: audioUrl } = await upRes.json();
        setUploadProgress(90);
        // Auto-send immediately — no intermediate preview step
        setSending(true);
        const sendRes = await fetch(`/api/tareeq/conversations/${recordingConvId}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ content: '', audioUrl }),
        });
        if (sendRes.ok) {
          const d = await sendRes.json();
          if (d.message && recordingConvId === conversationIdRef.current) {
            shouldScrollRef.current = true;
            setMessages(prev => { const updated = [...prev, d.message as Message]; latestIdRef.current = d.message.id; return updated; });
          }
          refresh();
        } else {
          setMicError(isRtl ? 'فشل إرسال الصوت' : 'Send failed');
          setTimeout(() => setMicError(''), 3000);
        }
      } catch {
        setMicError(isRtl ? 'خطأ في الشبكة' : 'Network error');
        setTimeout(() => setMicError(''), 3000);
      } finally {
        setUploading(false);
        setUploadProgress(0);
        setSending(false);
      }
    };

    mr.start(250); // timeslice ensures chunks arrive even if onstop fires late (iOS Safari)
    setMicActive(true);
    setMicSeconds(0);
    micIntervalRef.current = setInterval(() => setMicSeconds(s => s + 1), 1000);

    // Auto-stop after 3 minutes
    micTimerRef.current = setTimeout(() => { cancelledMicRef.current = false; mediaRecorderRef.current?.stop(); }, 3 * 60 * 1000);
  }

  const myId = user?.id ?? '';
  const canSend = !sending && !uploading && !micActive && !!(input.trim() || mediaUrl);

  const flatItems = buildTimeline(messages, calls, myId);

  const dayBuckets: { day: string; items: DayItem[] }[] = [];
  for (const { time, item } of flatItems) {
    const day = time.slice(0, 10);
    const last = dayBuckets[dayBuckets.length - 1];
    if (last && last.day === day) {
      last.items.push(item);
    } else {
      dayBuckets.push({ day, items: [item] });
    }
  }

  const online = isOnline(otherUser?.tareeqLastSeen);

  function sidebarTimeAgo(iso: string) {
    const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (diff < 60)    return isRtl ? 'الآن' : 'now';
    if (diff < 3600)  return isRtl ? `${Math.floor(diff/60)} د` : `${Math.floor(diff/60)}m`;
    if (diff < 86400) return isRtl ? `${Math.floor(diff/3600)} س` : `${Math.floor(diff/3600)}h`;
    if (diff < 86400*2) return isRtl ? 'أمس' : 'Yest.';
    return isRtl ? `${Math.floor(diff/86400)} ي` : `${Math.floor(diff/86400)}d`;
  }

  return (
    <div className="flex overflow-hidden" style={{ background: 'var(--tr-base)', height: '100dvh' }}>

      {/* ── Desktop sidebar ── */}
      <aside className="hidden lg:flex flex-col shrink-0 overflow-hidden" style={{ width: 320, borderInlineEnd: '1px solid var(--tr-border-subtle)', background: 'var(--tr-surface)' }}>
        {/* Sidebar header */}
        <div className="flex items-center justify-between px-4 py-3.5 shrink-0" style={{ borderBottom: '1px solid var(--tr-border-subtle)' }}>
          <span className="font-black text-sm" style={{ color: 'var(--tr-text-primary)' }}>{isRtl ? 'الرسائل' : 'Messages'}</span>
        </div>

        {/* Sidebar conversations */}
        <div className="flex-1 overflow-y-auto">
          {sidebarLoading ? (
            <div className="flex justify-center py-8">
              <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--tr-border-soft)', borderTopColor: MSG_BLUE }} />
            </div>
          ) : sidebarConvs.length === 0 ? (
            <p className="text-center py-10 text-sm" style={{ color: 'var(--tr-text-muted)' }}>{isRtl ? 'لا رسائل بعد' : 'No messages yet'}</p>
          ) : sidebarConvs.map(c => (
            <button
              key={c.id}
              onClick={() => router.push(`/tareeq/inbox/${c.id}`)}
              className="w-full flex items-center gap-3 px-4 py-3 text-start transition"
              style={{
                background: c.id === conversationId
                  ? 'rgba(26,110,212,0.07)'
                  : c.unreadCount > 0 ? 'rgba(212,168,83,0.04)' : 'transparent',
                borderBottom: '1px solid var(--tr-border-subtle)',
                borderInlineStart: c.id === conversationId ? `3px solid ${MSG_BLUE}` : '3px solid transparent',
              }}
            >
              <div className="w-10 h-10 rounded-full shrink-0 overflow-hidden flex items-center justify-center font-bold text-sm relative"
                style={{ background: 'var(--tr-overlay)', color: 'var(--tr-gold)', border: '1.5px solid var(--tr-border-soft)' }}>
                {c.otherUser.avatarUrl
                  ? <img src={c.otherUser.avatarUrl} alt={c.otherUser.name} className="w-full h-full object-cover" style={{ ...veilStyle(c.otherUser.tareeqGender, c.otherUser.id) }} />
                  : c.otherUser.name.charAt(0)}
                {c.unreadCount > 0 && (
                  <span className="absolute bottom-0 end-0 w-3 h-3 rounded-full border-2" style={{ background: 'var(--tr-gold)', borderColor: 'var(--tr-surface)' }} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm truncate" style={{ color: 'var(--tr-text-primary)' }}>{c.otherUser.name}</p>
                {c.lastMessage && (
                  <p className="text-xs truncate mt-0.5" style={{ color: c.unreadCount > 0 ? 'var(--tr-text-primary)' : 'var(--tr-text-muted)', fontWeight: c.unreadCount > 0 ? 600 : 400 }}>
                    {c.lastMessage}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                {c.lastMessageAt && <span className="text-[10px]" style={{ color: 'var(--tr-text-muted)' }}>{sidebarTimeAgo(c.lastMessageAt)}</span>}
                {c.unreadCount > 0 && (
                  <span className="text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center" style={{ background: 'var(--tr-gold)', color: '#0a0d06' }}>
                    {c.unreadCount}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* ── Chat area ── */}
      <div className="flex flex-col flex-1 overflow-hidden relative">
      {/* Spacer for sub-header (~60px) */}
      <div className="h-[60px] shrink-0" />

      {/* Chat sub-header */}
      <div
        className="fixed top-0 left-0 right-0 lg:right-[320px] px-4 py-3 flex items-center gap-3 z-40"
        style={{
          background: 'var(--tr-surface)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--tr-border-subtle)',
        }}
      >
        <button
          onClick={() => router.push('/tareeq/inbox')}
          className="w-10 h-10 flex items-center justify-center rounded-full transition shrink-0"
          style={{ color: 'var(--tr-text-muted)' }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--tr-gold)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--tr-text-muted)'; }}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        {otherUser && (
          <>
            {/* Avatar + online dot */}
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center text-sm font-bold"
                style={{ background: 'var(--tr-overlay)', color: 'var(--tr-gold)', border: '2px solid var(--tr-gold-dim)' }}>
                {otherUser.avatarUrl
                  ? <img src={otherUser.avatarUrl} alt={otherUser.name} className="w-full h-full object-cover" style={{ ...veilStyle(otherUser.tareeqGender, otherUser.id) }} />
                  : otherUser.name.charAt(0)
                }
              </div>
              {online && (
                <span
                  className="absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full"
                  style={{ background: '#22c55e', border: '2px solid var(--tr-surface)' }}
                />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="flex items-center gap-1 font-bold text-sm leading-tight min-w-0" style={{ color: 'var(--tr-text-primary)' }}><span className="truncate">{otherUser.name}</span><TareeqVerifiedMark userId={otherUser.id} size={13} /></p>
              {online && (
                <p className="text-[10px] leading-none mt-0.5" style={{ color: '#22c55e' }}>
                  {isRtl ? 'متصل الآن' : 'Online'}
                </p>
              )}
            </div>
            {/* Call buttons — glass blue */}
            <div className="flex items-center gap-2 ms-auto">
              <button
                onClick={() => startCall('video')}
                className="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-90"
                style={{ background: MSG_BLUE_SOFT, color: MSG_BLUE }}
                aria-label={isRtl ? 'مكالمة فيديو' : 'Video call'}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </button>
              <button
                onClick={() => startCall('audio')}
                className="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-90"
                style={{ background: MSG_BLUE_SOFT, color: MSG_BLUE }}
                aria-label={isRtl ? 'مكالمة صوتية' : 'Voice call'}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                </svg>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Messages */}
      <div
        ref={messagesContainerRef}
        onScroll={e => {
          const el = e.currentTarget;
          isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        }}
        className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 pb-24 w-full" dir="ltr">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--tr-border-soft)', borderTopColor: MSG_BLUE }} />
          </div>
        ) : messages.length === 0 && calls.length === 0 ? (
          <div className="flex flex-col items-center" style={{ paddingTop: '20dvh' }}>
            <div className="w-12 h-12 mb-3 rounded-2xl flex items-center justify-center text-xl"
              style={{ background: MSG_BLUE_SOFT }}>💬</div>
            <p className="text-[14px] font-semibold" style={{ color: 'var(--tr-text-primary)' }}>
              {isRtl ? 'ابدأ المحادثة' : 'Start the conversation'}
            </p>
          </div>
        ) : (
          <>
            {olderCursor && (
              <div className="flex justify-center pb-3">
                <button
                  onClick={loadOlderMessages}
                  disabled={loadingOlder}
                  className="px-4 py-1.5 rounded-full text-[12px] font-bold transition"
                  style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-secondary)', border: '1px solid var(--tr-border-soft)' }}
                >
                  {loadingOlder ? '...' : (isRtl ? 'تحميل رسائل أقدم' : 'Load earlier messages')}
                </button>
              </div>
            )}
            {dayBuckets.map(bucket => (
            <div key={bucket.day}>
              {/* Day separator */}
              <div className="flex items-center gap-2 my-4">
                <div className="flex-1 h-px" style={{ background: 'var(--tr-border-subtle)' }} />
                <span className="text-[10px] font-semibold px-2" style={{ color: 'var(--tr-text-muted)' }}>
                  {formatDay(bucket.day + 'T12:00:00', isRtl)}
                </span>
                <div className="flex-1 h-px" style={{ background: 'var(--tr-border-subtle)' }} />
              </div>

              {bucket.items.map((item) => {
                // ── Call event bubble ──────────────────────────────────
                if ('__isCall' in item) {
                  const { call } = item;
                  const isMissed = call.status === 'missed' || call.status === 'rejected';
                  const iCalled = call.callerId === myId;
                  const icon = call.type === 'video' ? '📹' : '🎙️';
                  let dur = 0;
                  if (call.startedAt && call.endedAt) {
                    dur = Math.round((new Date(call.endedAt).getTime() - new Date(call.startedAt).getTime()) / 1000);
                  }
                  let label = '';
                  if (isRtl) {
                    if (isMissed) label = iCalled ? 'مكالمة فائتة (لم يرد)' : 'مكالمة فائتة';
                    else label = dur > 0 ? `${call.type === 'video' ? 'مكالمة فيديو' : 'مكالمة صوتية'} · ${fmtDur(dur)}` : 'مكالمة منتهية';
                  } else {
                    if (isMissed) label = iCalled ? 'Missed call (no answer)' : 'Missed call';
                    else label = dur > 0 ? `${call.type === 'video' ? 'Video' : 'Voice'} call · ${fmtDur(dur)}` : 'Call ended';
                  }
                  return (
                    <div key={call.id} className="flex justify-center my-3">
                      <div className="px-4 py-2 rounded-full flex items-center gap-2 text-xs font-semibold"
                        style={{
                          background: isMissed ? 'rgba(244,63,94,0.10)' : 'rgba(45,212,191,0.08)',
                          border: `1px solid ${isMissed ? 'rgba(244,63,94,0.22)' : 'rgba(45,212,191,0.18)'}`,
                          color: isMissed ? '#f43f5e' : 'var(--tr-teal)',
                        }}>
                        <span>{icon}</span>
                        <span>{label}</span>
                        <span className="ms-1" style={{ color: 'var(--tr-text-muted)', fontWeight: 400 }}>{formatTime(call.createdAt)}</span>
                      </div>
                    </div>
                  );
                }

                // ── Message group ──────────────────────────────────────
                const group = item;
                return (
                <div key={group.msgs[0].id} className="flex flex-col mb-1 w-full">
                  {group.msgs.map((m, mi) => {
                    const isLast = mi === group.msgs.length - 1;
                    const mineRadius = isLast ? '18px 18px 4px 18px' : '18px';
                    const otherRadius = isLast ? '18px 18px 18px 4px' : '18px';
                    return (
                      <div key={m.id} className={`flex items-end gap-1.5 mb-0.5 group/msg ${group.mine ? 'justify-end' : 'justify-start'}`}>
                        {/* Receiver avatar — only on last message in group */}
                        {!group.mine && (
                          <div
                            className="w-6 h-6 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-[10px] font-bold"
                            style={{
                              background: 'var(--tr-overlay)',
                              color: 'var(--tr-gold)',
                              border: '1px solid var(--tr-gold-dim)',
                              visibility: isLast ? 'visible' : 'hidden',
                            }}
                          >
                            {isLast && (group.senderInfo.avatarUrl
                              ? <img src={group.senderInfo.avatarUrl} alt="" className="w-full h-full object-cover" style={{ ...veilStyle(group.senderInfo.tareeqGender, group.senderId) }} />
                              : group.senderInfo.name.charAt(0)
                            )}
                          </div>
                        )}
                        {/* Reply button — appears on hover (desktop) or tap (mobile) */}
                        {group.mine && (
                          <button
                            className="opacity-0 group-hover/msg:opacity-100 transition-opacity shrink-0 w-7 h-7 flex items-center justify-center rounded-full"
                            style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-muted)', border: 'none', cursor: 'pointer' }}
                            onClick={() => { setReplyingTo({ id: m.id, content: m.content || (m.imageUrl ? '📷' : m.audioUrl ? '🎙️' : '...'), senderName: group.senderInfo.name }); setTimeout(() => textareaRef.current?.focus(), 50); }}
                            title={isRtl ? 'رد' : 'Reply'}
                          >
                            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" /></svg>
                          </button>
                        )}
                        <div
                          className="max-w-[72%] relative"
                          style={{
                            background: group.mine ? `linear-gradient(160deg, #1356bd, #1c72e8)` : 'var(--tr-raised)',
                            color: group.mine ? '#fff' : 'var(--tr-text-primary)',
                            ...(group.mine ? {} : { border: '1px solid var(--tr-border-soft)' }),
                            borderRadius: group.mine ? mineRadius : otherRadius,
                          }}
                          // Text stays selectable. The long press opens the action sheet
                          // (which carries «نسخ النص»), but a selection the reader already
                          // made wins — hijacking it was why copying a message was impossible.
                          onContextMenu={e => {
                            if (m.isDeletedForEveryone) return;
                            if ((window.getSelection()?.toString() ?? '').length > 0) return;
                            e.preventDefault();
                            setMsgActionSheet({ id: m.id, mine: group.mine, content: m.content || (m.imageUrl ? '📷' : m.audioUrl ? '🎙️' : '...'), senderName: group.senderInfo.name });
                          }}
                          onTouchStart={() => { if (m.isDeletedForEveryone) return; longPressRef.current = setTimeout(() => { if ((window.getSelection()?.toString() ?? '').length > 0) return; try { navigator.vibrate?.(30); } catch {} setMsgActionSheet({ id: m.id, mine: group.mine, content: m.content || (m.imageUrl ? '📷' : m.audioUrl ? '🎙️' : '...'), senderName: group.senderInfo.name }); }, 500); }}
                          onTouchEnd={() => { if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null; } }}
                          onTouchMove={() => { if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null; } }}
                        >
                          {/* Tombstone — deleted for everyone */}
                          {m.isDeletedForEveryone ? (
                            <p className="px-3.5 py-2 text-sm italic" style={{ opacity: 0.55 }}>
                              🚫 {isRtl ? 'تم حذف هذه الرسالة' : 'This message was deleted'}
                            </p>
                          ) : (<>
                          {/* Reply quote */}
                          {m.replyToId && (
                            <div className="mx-2 mt-2 mb-0 px-2 py-1.5 rounded-lg text-xs" style={{
                              borderInlineStart: `3px solid ${group.mine ? 'rgba(255,255,255,0.50)' : MSG_BLUE}`,
                              background: group.mine ? 'rgba(0,0,0,0.18)' : 'rgba(26,110,212,0.07)',
                              color: group.mine ? 'rgba(255,255,255,0.75)' : 'var(--tr-text-muted)',
                              maxWidth: '100%',
                            }}>
                              <p className="font-semibold mb-0.5" style={{ fontSize: 10 }}>{group.mine ? (isRtl ? 'أنت رددت على' : 'You replied to') : group.senderInfo.name}</p>
                              <p className="truncate italic" style={{ maxWidth: 200 }}>
                                {m.replyToContent
                                  ? m.replyToContent
                                  : (isRtl ? '🚫 تم حذف هذه الرسالة' : '🚫 This message was deleted')}
                              </p>
                            </div>
                          )}
                          {/* Shared post card */}
                          {m.sharedPostId && (
                            <a
                              href={`/tareeq/${m.sharedPostId}`}
                              // Client-side navigation, and the pending long-press timer is
                              // cancelled first: without that, a tap that lingered opened the
                              // action sheet on top of the post it had just opened.
                              onClick={e => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null; }
                                router.push(`/tareeq/${m.sharedPostId}`);
                              }}
                              className="block mx-2 mt-2 mb-0 rounded-2xl overflow-hidden"
                              style={{
                                // Cards inside a coloured bubble need their own surface, or
                                // they read as part of the bubble instead of as an object
                                // you can open.
                                background: group.mine ? 'rgba(255,255,255,0.14)' : 'var(--tr-raised)',
                                border: `1px solid ${group.mine ? 'rgba(255,255,255,0.22)' : 'var(--tr-border-soft)'}`,
                                textDecoration: 'none',
                                minWidth: 210,
                              }}
                            >
                              {m.sharedPostImageUrl && (
                                <img src={m.sharedPostImageUrl} alt="" className="w-full object-cover" style={{ maxHeight: 150 }} />
                              )}
                              <div className="px-2.5 py-2">
                                {/* Source line — says what this attachment IS before anything else. */}
                                <p
                                  className="text-[10px] font-black mb-1 flex items-center gap-1"
                                  style={{ color: group.mine ? 'rgba(255,255,255,0.7)' : 'var(--tr-gold)', letterSpacing: '0.04em' }}
                                >
                                  <span>★</span>
                                  {isRtl ? 'منشور من طريق' : 'A mark on Tareeq'}
                                </p>
                                {m.sharedPostAuthor && (
                                  <p className="text-[11.5px] font-bold truncate" style={{ color: group.mine ? '#fff' : 'var(--tr-text-primary)' }}>
                                    {m.sharedPostAuthor}
                                  </p>
                                )}
                                {(m.sharedPostTitle || m.sharedPostExcerpt) && (
                                  <p
                                    className="text-[11.5px] leading-relaxed mt-0.5"
                                    style={{
                                      color: group.mine ? 'rgba(255,255,255,0.82)' : 'var(--tr-text-secondary)',
                                      display: '-webkit-box',
                                      WebkitBoxOrient: 'vertical' as const,
                                      WebkitLineClamp: 3,
                                      overflow: 'hidden',
                                    }}
                                  >
                                    {m.sharedPostTitle || m.sharedPostExcerpt}
                                  </p>
                                )}
                                {/* Older messages carry neither author nor excerpt — say so
                                    plainly rather than showing an empty card. */}
                                {!m.sharedPostAuthor && !m.sharedPostTitle && !m.sharedPostExcerpt && (
                                  <p className="text-[11.5px]" style={{ color: group.mine ? 'rgba(255,255,255,0.82)' : 'var(--tr-text-secondary)' }}>
                                    {isRtl ? 'اضغط لفتح المنشور' : 'Tap to open the post'}
                                  </p>
                                )}
                              </div>
                            </a>
                          )}
                          {/* Tap opens it full screen — a photo cropped to 220px inside a
                              bubble is the one state in which it cannot be read. */}
                          {m.imageUrl && (
                            <img
                              src={m.imageUrl}
                              alt={isRtl ? 'صورة في الرسالة — اضغط للتكبير' : 'Image in message — tap to enlarge'}
                              className="w-full max-w-xs rounded-xl object-cover cursor-zoom-in"
                              style={{ maxHeight: 220 }}
                              onClick={e => {
                                e.stopPropagation();
                                if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null; }
                                setZoomedImage(m.imageUrl!);
                              }}
                            />
                          )}
                          {m.videoUrl && <TareeqVideo src={m.videoUrl} className="w-full max-w-xs rounded-xl" style={{ maxHeight: 220 }} controls playsInline />}
                          {m.audioUrl && (
                            <VoiceMessage url={m.audioUrl} mine={group.mine} />
                          )}
                          {m.content && (
                            <p className="px-3.5 pt-2 pb-1.5 text-sm leading-relaxed" style={{ wordBreak: 'break-word' }} dir="auto">
                              {m.content}
                            </p>
                          )}
                          {/* Time + read tick inside bubble (WhatsApp style) */}
                          <div
                            className={`flex items-center gap-0.5 px-3 pb-1.5 ${group.mine ? 'justify-end' : 'justify-start'}`}
                            style={{ marginTop: m.content ? -4 : 2 }}
                          >
                            <span className="text-[10px]" style={{ color: group.mine ? 'rgba(255,255,255,0.6)' : 'var(--tr-text-muted)' }}>
                              {formatTime(m.createdAt)}
                            </span>
                            {group.mine && <ReadTick read={m.read} />}
                          </div>
                          </>)}
                        </div>
                        {/* Reply button for other person's messages */}
                        {!group.mine && (
                          <button
                            className="opacity-0 group-hover/msg:opacity-100 transition-opacity shrink-0 w-7 h-7 flex items-center justify-center rounded-full"
                            style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-muted)', border: 'none', cursor: 'pointer' }}
                            onClick={() => { setReplyingTo({ id: m.id, content: m.content || (m.imageUrl ? '📷' : m.audioUrl ? '🎙️' : '...'), senderName: group.senderInfo.name }); setTimeout(() => textareaRef.current?.focus(), 50); }}
                            title={isRtl ? 'رد' : 'Reply'}
                          >
                            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" /></svg>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
              })}
            </div>
            ))}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input bar — pushed above keyboard via visualViewport */}
      <div
        ref={inputBarRef}
        className="fixed left-0 right-0 lg:right-[320px] z-30"
        style={{
          bottom: 0,
          background: 'var(--tr-surface)',
          borderTop: '1px solid var(--tr-border-subtle)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Hidden file inputs */}
        <input ref={attachInputRef} type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          className="hidden" disabled={uploading} onChange={handleMedia} />
        <input ref={cameraInputRef} type="file"
          accept="image/*,image/heic,image/heif" capture="environment"
          className="hidden" disabled={uploading} onChange={handleMedia} />

        <div className="w-full px-3 py-2 flex flex-col gap-2 relative">
          {/* Reply preview bar */}
          {replyingTo && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl" style={{ background: 'rgba(26,110,212,0.08)', border: '1px solid rgba(26,110,212,0.18)' }}>
              <div className="w-0.5 self-stretch rounded-full" style={{ background: MSG_BLUE }} />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold" style={{ color: MSG_BLUE }}>{isRtl ? `رداً على ${replyingTo.senderName}` : `Replying to ${replyingTo.senderName}`}</p>
                <p className="text-xs truncate" style={{ color: 'var(--tr-text-muted)' }}>{replyingTo.content}</p>
              </div>
              <button onClick={() => setReplyingTo(null)} className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs font-bold" style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-muted)' }}>×</button>
            </div>
          )}
          {sendError && <p className="text-xs text-center font-semibold" style={{ color: '#f43f5e' }}>{sendError}</p>}

          {/* Mic error */}
          {micError && (
            <div className="text-xs text-center font-semibold py-1" style={{ color: '#f43f5e' }}>{micError}</div>
          )}

          {/* Recording indicator */}
          {micActive && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
              style={{ background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.22)' }}>
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
              <span className="text-xs font-black tabular-nums" style={{ color: '#f43f5e' }}>
                {Math.floor(micSeconds / 60)}:{String(micSeconds % 60).padStart(2, '0')}
              </span>
              <span className="flex-1 text-xs font-semibold" style={{ color: 'var(--tr-text-muted)' }}>
                {isRtl ? 'جاري التسجيل...' : 'Recording...'}
              </span>
              <button onClick={cancelMic} className="text-xs font-bold px-2 py-0.5 rounded-full shrink-0"
                style={{ color: 'var(--tr-text-muted)', background: 'var(--tr-overlay)' }}>
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          )}

          {/* Media preview strip */}
          {(localPreview || mediaUrl || uploading) && (
            <div className="relative rounded-xl overflow-hidden"
              style={{ border: '1px solid var(--tr-border-soft)', ...(mediaType === 'audio' ? { padding: '8px 12px', background: 'var(--tr-raised)' } : { width: 64, height: 64 }) }}>
              {mediaType === 'audio' ? (
                <div className="flex items-center gap-2">
                  <span className="text-lg">🎙️</span>
                  {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                  <audio src={localPreview ?? mediaUrl ?? undefined} controls className="h-8 flex-1" style={{ minWidth: 0 }} />
                  {!uploading && (
                    <button onClick={() => { setMediaUrl(null); setMediaType(null); setLocalPreview(null); setUploadProgress(0); }}
                      className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                      style={{ background: 'rgba(0,0,0,0.3)', color: '#fff' }}>×</button>
                  )}
                </div>
              ) : (
                <>
                  {localPreview && mediaType !== 'video'
                    ? <img src={localPreview} alt="" className="w-full h-full object-cover" />
                    : mediaUrl ? (mediaType === 'image'
                        ? <img src={mediaUrl} alt="" className="w-full h-full object-cover" />
                        : <TareeqVideo src={mediaUrl} className="w-full h-full object-cover" />)
                      : <div className="w-full h-full" style={{ background: 'var(--tr-overlay)' }} />
                  }
                  {uploading && <div className="absolute inset-0 flex items-center justify-center text-xs font-black" style={{ background: 'rgba(0,0,0,0.6)', color: 'var(--tr-gold-bright)' }}>{uploadProgress}%</div>}
                  {!uploading && <button onClick={() => { setMediaUrl(null); setMediaType(null); setLocalPreview(null); setUploadProgress(0); }} className="absolute top-0.5 end-0.5 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: 'rgba(0,0,0,0.75)', color: '#fff' }}>×</button>}
                </>
              )}
              {uploading && mediaType === 'audio' && (
                <div className="text-xs font-bold text-center mt-1" style={{ color: 'var(--tr-gold)' }}>
                  {isRtl ? 'جاري الرفع...' : 'Uploading...'} {uploadProgress}%
                </div>
              )}
            </div>
          )}

          {/* Emoji picker */}
          {showEmoji && (
            <TareeqEmojiPicker
              onSelect={em => { setInput(prev => prev + em); textareaRef.current?.focus(); }}
              onClose={() => setShowEmoji(false)}
            />
          )}

          {/* Input row */}
          <div className="flex items-center gap-2" dir={isRtl ? 'rtl' : 'ltr'}>

            {/* ── RECORDING BAR (replaces pill when mic is active) ── */}
            {micActive && (
              <>
                {/* Cancel */}
                <button
                  onMouseDown={e => e.preventDefault()}
                  onClick={cancelMic}
                  className="shrink-0 w-10 h-10 flex items-center justify-center rounded-full transition active:scale-90"
                  style={{ background: 'rgba(239,68,68,0.10)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.22)', flexShrink: 0 }}
                  aria-label={isRtl ? 'إلغاء' : 'Cancel'}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>

                {/* Waveform pill */}
                <div
                  className="flex flex-1 items-center gap-1 px-3 rounded-full overflow-hidden"
                  style={{ background: 'var(--tr-surface)', border: '1.5px solid rgba(239,68,68,0.18)', minHeight: 44 }}
                >
                  {/* Pulsing dot */}
                  <div className="w-2.5 h-2.5 rounded-full shrink-0 animate-pulse" style={{ background: '#ef4444' }} />
                  {/* Live waveform bars */}
                  <div className="flex-1 flex items-center justify-center gap-[2.5px]" style={{ height: 32 }}>
                    {waveformBars.map((h, i) => (
                      <div key={i} style={{
                        width: 2.5,
                        height: Math.max(4, h * 28),
                        background: `rgba(239,68,68,${0.35 + h * 0.65})`,
                        borderRadius: 2,
                        transition: 'height 80ms ease',
                        flexShrink: 0,
                      }} />
                    ))}
                  </div>
                  {/* Timer */}
                  <span className="text-xs font-bold shrink-0 tabular-nums" style={{ color: '#ef4444', minWidth: '2.8rem', textAlign: 'end' }}>
                    {fmtDuration(micSeconds)}
                  </span>
                </div>

                {/* Send button */}
                <button
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => { cancelledMicRef.current = false; mediaRecorderRef.current?.stop(); }}
                  className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full transition active:scale-90"
                  style={{ background: 'linear-gradient(135deg,#22c55e,#16a34a)', color: '#fff', boxShadow: '0 4px 16px rgba(34,197,94,0.30)', flexShrink: 0 }}
                  aria-label={isRtl ? 'إرسال' : 'Send'}
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                  </svg>
                </button>
              </>
            )}

            {/* Pill: emoji + textarea + attach + camera */}
            <div
              className="flex flex-1 items-center rounded-full px-2 gap-1"
              style={{
                background: 'var(--tr-surface)',
                border: '1.5px solid var(--tr-border-soft)',
                boxShadow: '0 1px 6px var(--tr-shadow-sm)',
                minHeight: 44,
                display: micActive ? 'none' : undefined,
              }}
            >
              {/* Emoji */}
              <button
                type="button"
                onMouseDown={e => e.preventDefault()}
                onClick={() => setShowEmoji(v => !v)}
                className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full transition active:scale-90"
                style={{ color: showEmoji ? 'var(--tr-gold)' : 'var(--tr-text-muted)', background: showEmoji ? 'var(--tr-gold-glow)' : 'transparent' }}
                aria-label="Emoji"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="9" />
                  <path strokeLinecap="round" d="M8.5 14s1 1.5 3.5 1.5 3.5-1.5 3.5-1.5" />
                  <circle cx="9.5" cy="10.5" r="0.5" fill="currentColor" />
                  <circle cx="14.5" cy="10.5" r="0.5" fill="currentColor" />
                </svg>
              </button>

              {/* Textarea */}
              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => { setInput(e.target.value); if (sendError) setSendError(''); }}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                placeholder={isRtl ? 'رسالة...' : 'Message...'}
                rows={1}
                className="flex-1 bg-transparent border-none focus:outline-none text-sm resize-none py-2.5 px-1"
                style={{ color: 'var(--tr-text-primary)', maxHeight: '100px', overflowY: 'auto' }}
              />

              {/* Attach */}
              <button
                type="button"
                onClick={() => attachInputRef.current?.click()}
                disabled={uploading}
                className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full transition active:scale-90"
                style={{ color: 'var(--tr-text-muted)', background: 'transparent' }}
                aria-label={isRtl ? 'إرفاق ملف' : 'Attach file'}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                </svg>
              </button>

              {/* Camera */}
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={uploading}
                className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full transition active:scale-90"
                style={{ color: 'var(--tr-text-muted)', background: 'transparent' }}
                aria-label={isRtl ? 'كاميرا' : 'Camera'}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
                </svg>
              </button>
            </div>

            {/* Mic / Send button — hidden while recording bar is showing */}
            <button
              onMouseDown={e => e.preventDefault()}
              onClick={canSend ? handleSend : handleMic}
              className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full transition-all active:scale-90"
              style={{
                display: micActive ? 'none' : undefined,
                ...(canSend ? {
                  background: 'linear-gradient(135deg, var(--tr-gold-dim), var(--tr-gold-bright))',
                  color: '#fff',
                  boxShadow: '0 4px 16px var(--tr-gold-glow)',
                } : {
                  background: 'var(--tr-raised)',
                  color: 'var(--tr-text-secondary)',
                  border: '1px solid var(--tr-border-soft)',
                }),
              }}
              aria-label={canSend ? (isRtl ? 'إرسال' : 'Send') : (isRtl ? 'تسجيل صوت' : 'Voice')}
            >
              {sending ? (
                <div className="w-4 h-4 border-2 border-current/40 border-t-current rounded-full animate-spin" />
              ) : canSend ? (
                /* Origami bird — reflected so it flies toward the recipient */
                <svg width="20" height="20" viewBox="0 0 327.638 327.638" fill="currentColor">
                  <g transform="scale(-1,1) translate(-327.638,0)">
                    <path d="M327.294,61.106c-0.835-2.324-3.042-3.883-5.512-3.883H175.641c-1.475,0-2.893,0.555-3.974,1.553l-49.009,45.261L61.705,43.083c-0.066-0.062-0.152-0.1-0.217-0.163c-0.211-0.194-0.452-0.352-0.689-0.518c-0.255-0.168-0.495-0.331-0.764-0.454c-0.08-0.037-0.14-0.101-0.223-0.135c-0.169-0.071-0.343-0.077-0.515-0.128c-0.298-0.094-0.586-0.183-0.895-0.223c-0.28-0.043-0.552-0.043-0.832-0.043s-0.549,0-0.832,0.043c-0.309,0.046-0.603,0.135-0.9,0.229c-0.163,0.052-0.34,0.058-0.503,0.129c-0.083,0.034-0.14,0.092-0.217,0.135c-0.274,0.128-0.526,0.297-0.778,0.469c-0.234,0.157-0.469,0.314-0.68,0.503c-0.071,0.063-0.151,0.1-0.223,0.163L1.717,94.809c-1.675,1.675-2.179,4.191-1.27,6.381c0.906,2.19,3.045,3.614,5.409,3.614h45.864v67.335c0,0.017,0.006,0.028,0.006,0.04s-0.006,0.023-0.006,0.034c0,0.046,0.029,0.092,0.035,0.144c0.031,0.691,0.194,1.344,0.446,1.955c0.077,0.178,0.157,0.349,0.246,0.521c0.3,0.56,0.669,1.075,1.129,1.509c0.06,0.058,0.083,0.138,0.143,0.195l63.427,55.625c0.049,0.039,0.112,0.057,0.166,0.103c0.274,0.897,0.698,1.749,1.381,2.436l49.798,49.804c1.121,1.115,2.622,1.716,4.144,1.716c0.755,0,1.515-0.144,2.241-0.446c2.189-0.903,3.613-3.042,3.613-5.409v-92.174L325.504,67.61C327.409,66.041,328.129,63.437,327.294,61.106z M63.42,157.998V98.942V61.358l48.323,48.323L63.42,157.998z M19.98,93.087l31.729-31.729v31.729H19.98z M166.764,266.229l-35.4-35.406l35.4-31.306V266.229z M121.118,220.084l-54.805-48.065L177.934,68.935h127.472L121.118,220.084z"/>
                  </g>
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 1a4 4 0 014 4v7a4 4 0 01-8 0V5a4 4 0 014-4zm-1 17.93V21h-2v2h6v-2h-2v-2.07A8 8 0 0020 12h-2a6 6 0 01-12 0H4a8 8 0 007 7.93z"/>
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Active call screen */}
      {activeCall && otherUser && (
        <TareeqCallScreen
          callId={activeCall.callId}
          role={activeCall.role}
          callType={activeCall.callType}
          remoteUser={otherUser}
          offer={activeCall.offer}
          onEnd={() => setActiveCall(null)}
        />
      )}

      {/* Notebook FAB */}
      {user && (
        <>
          <button
            onClick={() => setShowNotebook(true)}
            className="fixed z-40 flex items-center justify-center rounded-2xl shadow-lg transition-all active:scale-95 hover:scale-105"
            style={{
              right: 16,
              bottom: 'calc(env(safe-area-inset-bottom, 0px) + 80px)',
              width: 48, height: 48,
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
          </button>
          {showNotebook && <TareeqNotebookPopup onClose={() => setShowNotebook(false)} />}
        </>
      )}

      {/* Message action sheet */}
      {/* Full-screen image, above every sheet — see TareeqImageViewer. */}
      {zoomedImage && (
        <TareeqImageViewer src={zoomedImage} isRtl={isRtl} onClose={() => setZoomedImage(null)} />
      )}

      {/* "Copied" — the only confirmation a copy can give, and without it the member cannot
          tell whether the tap did anything. */}
      {copiedNote && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 px-4 py-2 rounded-full text-sm font-bold"
          style={{ bottom: 90, zIndex: 100001, background: 'var(--tr-text-primary)', color: 'var(--tr-base)', boxShadow: 'var(--tr-shadow-popup)' }}
        >
          {isRtl ? 'تم نسخ النص ✓' : 'Text copied ✓'}
        </div>
      )}

      {msgActionSheet && (
        <div
          className="fixed inset-0 z-[200] flex items-end justify-center"
          style={{ background: 'rgba(0,0,0,0.45)' }}
          onClick={() => { setMsgActionSheet(null); setDeleteConfirmId(null); setDeleteError(''); }}
        >
          <div
            className="w-full max-w-md rounded-t-2xl pb-safe"
            style={{ background: 'var(--tr-surface)', padding: '20px 0 32px' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 w-10 h-1 rounded-full" style={{ background: 'var(--tr-border-soft)' }} />

            {deleteConfirmId === msgActionSheet.id ? (
              /* Confirmation step */
              <div className="px-6">
                <p className="text-sm font-bold mb-1" style={{ color: 'var(--tr-text-primary)' }}>
                  {deleteType === 'everyone'
                    ? (isRtl ? 'حذف للجميع؟' : 'Delete for everyone?')
                    : (isRtl ? 'حذف لديّ فقط؟' : 'Delete for me only?')}
                </p>
                <p className="text-xs mb-4" style={{ color: 'var(--tr-text-muted)' }}>
                  {deleteType === 'everyone'
                    ? (isRtl ? 'ستظهر للطرف الآخر كـ "تم حذف هذه الرسالة"' : 'The other party will see "Message deleted"')
                    : (isRtl ? 'لن تظهر لك فقط، ستبقى مرئية للطرف الآخر' : 'Only hidden from you, still visible to the other party')}
                </p>
                {deleteError && (
                  <p className="text-xs mb-3 font-semibold" style={{ color: '#e74c3c' }}>{deleteError}</p>
                )}
                <div className="flex gap-2">
                  <button
                    className="flex-1 py-2.5 rounded-xl text-sm font-black transition active:scale-95"
                    style={{ background: '#e74c3c', color: '#fff', opacity: deletingMsgId === msgActionSheet.id ? 0.6 : 1 }}
                    disabled={!!deletingMsgId}
                    onClick={() => handleDeleteMessage(msgActionSheet.id, deleteType)}
                  >
                    {deletingMsgId === msgActionSheet.id ? (isRtl ? 'جاري الحذف...' : 'Deleting...') : (isRtl ? 'نعم، احذف' : 'Yes, delete')}
                  </button>
                  <button
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold transition active:scale-95"
                    style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-primary)' }}
                    onClick={() => { setDeleteConfirmId(null); setDeleteError(''); }}
                  >
                    {isRtl ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </div>
            ) : (
              /* Main actions */
              <>
                {/* Copy — first, because it is what people reach for most and exactly what
                    the long-press menu used to take away. Hidden for a message with no text
                    (a photo or a voice note has nothing to copy). */}
                {!!messages.find(x => x.id === msgActionSheet.id)?.content && (
                  <button
                    className="w-full flex items-center gap-3 px-6 py-3.5 text-sm font-semibold"
                    style={{ color: 'var(--tr-text-primary)' }}
                    onClick={async () => {
                      await copyMessageText(messages.find(x => x.id === msgActionSheet.id)?.content ?? '');
                      setMsgActionSheet(null);
                    }}
                  >
                    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                    {isRtl ? 'نسخ النص' : 'Copy text'}
                  </button>
                )}
                <button
                  className="w-full flex items-center gap-3 px-6 py-3.5 text-sm font-semibold"
                  style={{ color: 'var(--tr-text-primary)' }}
                  onClick={() => {
                    setReplyingTo({ id: msgActionSheet.id, content: msgActionSheet.content, senderName: msgActionSheet.senderName });
                    setMsgActionSheet(null);
                    setTimeout(() => textareaRef.current?.focus(), 50);
                  }}
                >
                  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" /></svg>
                  {isRtl ? 'رد على الرسالة' : 'Reply'}
                </button>
                {/* Delete for me — available for all participants */}
                <button
                  className="w-full flex items-center gap-3 px-6 py-3.5 text-sm font-semibold"
                  style={{ color: 'var(--tr-text-primary)' }}
                  onClick={() => { setDeleteType('me'); setDeleteConfirmId(msgActionSheet.id); }}
                >
                  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                  {isRtl ? 'حذف لديّ فقط' : 'Delete for me'}
                </button>
                {/* Delete for everyone — only sender */}
                {msgActionSheet.mine && (
                  <button
                    className="w-full flex items-center gap-3 px-6 py-3.5 text-sm font-semibold"
                    style={{ color: '#e74c3c' }}
                    onClick={() => { setDeleteType('everyone'); setDeleteConfirmId(msgActionSheet.id); }}
                  >
                    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    {isRtl ? 'حذف للجميع' : 'Delete for everyone'}
                  </button>
                )}
                <button
                  className="w-full flex items-center gap-3 px-6 py-3.5 text-sm"
                  style={{ color: 'var(--tr-text-muted)' }}
                  onClick={() => { setMsgActionSheet(null); setDeleteConfirmId(null); }}
                >
                  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  {isRtl ? 'إلغاء' : 'Cancel'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
      </div> {/* end chat area */}
    </div>
  );
}

// TareeqShell already provides a TareeqNotificationsProvider for every /tareeq page —
// nesting a second one here doubled the 30s polling and badge effects, and this page's
// own refresh() calls only updated this inner provider, not the header's bell/inbox
// badges (bound to the outer one).
export default function TareeqConversationClient({ conversationId }: { conversationId: string }) {
  return <Inner conversationId={conversationId} />;
}
