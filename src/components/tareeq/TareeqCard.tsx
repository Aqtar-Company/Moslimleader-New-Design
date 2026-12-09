'use client';
import { useState, useRef, useEffect } from 'react';
import TareeqImageViewer from './TareeqImageViewer';
import TareeqVideo from './TareeqVideo';
import TareeqVerifiedMark from '@/components/tareeq/TareeqVerifiedMark';
import TareeqAvatarImg from './TareeqAvatarImg';
import TareeqMediaCard from './TareeqMediaCard';
import type { PostMedia } from '@/lib/post-media';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import TareeqTip from '@/components/tareeq/TareeqTip';
import TareeqShareSheet from '@/components/tareeq/TareeqShareSheet';
import { useLang } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import TareeqReactionPicker from '@/components/tareeq/TareeqReactionPicker';
import { renderRichText } from '@/lib/tareeq-rich-text';
import { classifyLinkMedia } from '@/lib/tareeq-link-media';
import { TAREEQ_CATEGORIES, CATEGORY_ICONS, CATEGORY_ACCENT_HEX, TAREEQ_REACTIONS, reactionEmojiFor } from '@/lib/tareeq-constants';
import { savePostOffline, removePostOffline, isPostSavedOffline } from '@/lib/tareeq-idb';
import type { TareeqCategoryKey, TareeqReactionType } from '@/lib/tareeq-constants';
import { timeAgo } from '@/lib/tareeq-utils';
import TareeqLoginGate from './TareeqLoginGate';
import TareeqMentionInput from './TareeqMentionInput';

function extractYouTubeId(text: string): string | null {
  const m = text.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function extractTikTokId(text: string): string | null {
  const m = text.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/);
  return m ? m[1] : null;
}

function extractVimeoId(text: string): string | null {
  const m = text.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m ? m[1] : null;
}

function extractFacebookVideoUrl(text: string): string | null {
  // `share/v/`, `share/r/` and `reel/` are what the Facebook app produces today when you
  // tap Share → Copy link. Without them a pasted video link rendered as a bare URL.
  const m = text.match(/https?:\/\/(?:www\.|m\.|web\.)?(?:facebook\.com\/(?:[^/]+\/videos\/|watch\/?\?v=|video\.php\?v=|reel\/|share\/(?:v|r)\/)|fb\.watch\/)[^\s<>"'؀-ۿ]+/);
  if (!m) return null;
  return m[0].split('?')[0] + (m[0].includes('?v=') ? '?' + m[0].split('?')[1] : '');
}

/** A `/share/` or `fb.watch` link is a REDIRECT — the embed plugin needs where it lands. */
function isFacebookShortLink(url: string): boolean {
  return /facebook\.com\/share\/|fb\.watch\//.test(url);
}

// Keeps a video link out of the generic link-preview card, which would otherwise render
// a second, redundant box under the player.
const VIDEO_PLATFORMS_RE = /youtu\.?be|tiktok\.com|vimeo\.com|facebook\.com\/(?:.*video|reel\/|share\/(?:v|r)\/)|fb\.watch/;

/** How much of a post body the card shows before "read more". Shared by the snippet and
 *  the `isLong` test — they must not diverge. */
const SNIPPET_LEN = 200;

function extractFirstNonVideoUrl(text: string): string | null {
  const matches = text.match(/https?:\/\/[^\s<>"'؀-ۿ]{8,}/g);
  if (!matches) return null;
  return matches.find(u => !VIDEO_PLATFORMS_RE.test(u)) ?? null;
}


/**
 * Facebook video embed.
 *
 * The plugin needs a canonical video URL. What the Facebook app hands you today is
 * `facebook.com/share/v/<id>` — a redirect — and feeding that to the plugin gets you
 * Facebook's own "unavailable" panel. So a short link is resolved first, through
 * /api/tareeq/link-preview, which already follows redirects behind SSRF protection and now
 * returns where the chain ended.
 */
function FacebookVideoEmbed({ url, isRtl }: { url: string; isRtl: boolean }) {
  const needsResolving = isFacebookShortLink(url);
  const [resolved, setResolved] = useState<string | null>(needsResolving ? null : url);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!needsResolving) { setResolved(url); return; }
    let cancelled = false;
    setResolved(null);
    setFailed(false);
    fetch(`/api/tareeq/link-preview?url=${encodeURIComponent(url)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (cancelled) return;
        const final: string | null = d?.finalUrl ?? null;
        // Only embed if we actually got a CANONICAL url out of it. Facebook can answer a
        // server-side fetch with a login wall, and handing the plugin an unresolved short
        // link gets Facebook's own "content unavailable" panel — worse than a clean link,
        // because it looks like our bug. So: resolved → embed, not resolved → link out.
        if (final && !isFacebookShortLink(final)) setResolved(final);
        else setFailed(true);
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [url, needsResolving]);

  // Not resolved YET, or resolution failed: show the LINK, not a placeholder. A 16/9 grey
  // box is indistinguishable from a broken player while it waits, and for a share link
  // that Facebook won't resolve it never becomes anything else. The link is the honest
  // resting state; the player replaces it only once there is a canonical URL to embed.
  if (failed || !resolved) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={e => e.stopPropagation()}
        className="flex items-center justify-center gap-2 mt-3 px-3 py-3 rounded-2xl text-xs font-semibold"
        style={{ background: 'var(--tr-overlay)', border: '1px solid var(--tr-border-soft)', color: 'var(--tr-teal)', textDecoration: 'none' }}
      >
        <span
          className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
          style={{ background: '#1877f2', color: '#fff', fontWeight: 900, fontSize: 13, fontFamily: 'Georgia, serif' }}
        >
          f
        </span>
        {isRtl ? 'فتح الفيديو على فيسبوك ↗' : 'Open the video on Facebook ↗'}
      </a>
    );
  }

  // A reel is vertical: in a 16/9 frame it shrinks to a strip between black bars.
  const isReel = /\/reel\/|\/share\/r\//.test(resolved) || /\/reel\/|\/share\/r\//.test(url);
  return (
    <div
      className="mt-3 rounded-2xl overflow-hidden mx-auto"
      style={{ aspectRatio: isReel ? '9/16' : '16/9', maxWidth: isReel ? 340 : undefined, background: '#000', border: '1px solid var(--tr-border-subtle)' }}
      onClick={e => e.stopPropagation()}
    >
      <iframe
        src={isReel
          ? `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(resolved)}&width=340&height=604&show_text=false`
          : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(resolved)}&width=640&show_text=false&height=360`}
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
        allowFullScreen
        loading="lazy"
        style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
        title={isRtl ? 'فيديو فيسبوك' : 'Facebook video'}
      />
    </div>
  );
}

/**
 * A link straight to an audio file, as a player.
 *
 * It cannot start on its own — browsers refuse sound before the reader has interacted with
 * the page, and that refusal is the rule working, not a bug to route around. One tap in
 * place, with no navigation, is what was missing.
 */
function AudioLinkCard({ url, isRtl }: { url: string; isRtl: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;   // a wrong extension falls back to the plain link in the text
  return (
    <div
      className="mt-3 rounded-2xl px-3 py-3"
      style={{ background: 'var(--tr-raised)', border: '1px solid var(--tr-border-soft)' }}
      onClick={e => e.stopPropagation()}
    >
      <p className="text-[11px] font-bold mb-2" style={{ color: 'var(--tr-text-muted)' }}>
        {isRtl ? '🎧 تسجيل صوتي' : '🎧 Audio'}
      </p>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio src={url} controls preload="none" onError={() => setFailed(true)} style={{ width: '100%' }} />
    </div>
  );
}

/**
 * A link straight to an image, as the image.
 *
 * The generic preview card fetches such a URL expecting a page, finds no og: tags in a
 * JPEG, and renders nothing — so the post showed a bare address where a picture was meant.
 */
function ImageLinkCard({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={e => e.stopPropagation()}
      className="mt-3 block rounded-2xl overflow-hidden"
      style={{ border: '1px solid var(--tr-border-soft)' }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} style={{ display: 'block', width: '100%', maxHeight: 420, objectFit: 'cover' }} />
    </a>
  );
}

interface LinkPreviewData { title: string | null; description: string | null; image: string | null; domain: string; url: string }

function LinkPreviewCard({ url, isRtl }: { url: string; isRtl: boolean }) {
  const [preview, setPreview] = useState<LinkPreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch(`/api/tareeq/link-preview?url=${encodeURIComponent(url)}`)
      .then(r => r.json())
      .then(d => { if (d.domain) setPreview(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [url]);

  if (loading) return (
    <div style={{ height: 60, borderRadius: 10, background: 'var(--tr-raised)', border: '1px solid var(--tr-border-subtle)', marginTop: 8, opacity: 0.5 }} />
  );
  if (!preview?.title) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
      style={{ display: 'flex', gap: 10, padding: '8px 10px', borderRadius: 10, marginTop: 8, border: '1px solid var(--tr-border-soft)', background: 'var(--tr-raised)', textDecoration: 'none' }}>
      {preview.image && (
        <img src={preview.image} alt="" style={{ width: 56, height: 56, borderRadius: 7, objectFit: 'cover', flexShrink: 0 }}
          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
      )}
      <div style={{ flex: 1, minWidth: 0, textAlign: isRtl ? 'right' : 'left' }}>
        <p style={{ fontSize: 11, color: 'var(--tr-text-muted)', marginBottom: 2 }}>{preview.domain}</p>
        <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--tr-text-primary)', lineHeight: 1.3, display: '-webkit-box', WebkitBoxOrient: 'vertical' as const, WebkitLineClamp: 2, overflow: 'hidden' }}>{preview.title}</p>
        {preview.description && (
          <p style={{ fontSize: 11, color: 'var(--tr-text-secondary)', marginTop: 2, display: '-webkit-box', WebkitBoxOrient: 'vertical' as const, WebkitLineClamp: 1, overflow: 'hidden' }}>{preview.description}</p>
        )}
      </div>
    </a>
  );
}

import { useSatisfactionCounter } from './TareeqSatisfactionMode';
import { displayMentions } from '@/lib/tareeq-mentions';

export interface TareeqPostSummary {
  id: string;
  title?: string | null;
  summary?: string | null;
  content: string;
  category?: string | null;
  tags?: string[] | null;
  /** Author-written description of the image, read by screen readers. */
  imageAlt?: string | null;
  imageUrl?: string | null;
  imageUrls?: string[] | null;
  videoUrl?: string | null;
  /** Poster frame for a video post — also what a DM share uses as its thumbnail. */
  thumbnailUrl?: string | null;
  authorName: string;
  likeCount: number;
  commentCount: number;
  savedCount?: number;
  createdAt: string;
  userId?: string | null;
  user?: { id: string; name: string; avatarUrl?: string | null; role?: string | null; tareeqGender?: string | null } | null;
  postUpdate?: string | null;
  postUpdateAt?: string | null;
  seriesId?: string | null;
  seriesTitle?: string | null;
  seriesOrder?: number | null;
  pinnedCommentId?: string | null;
  topReactions?: string[] | null;
  /** Set when this post is a share of another. `sharedFrom` is null when the original was
   *  deleted or hidden — the card then shows an "unavailable" placeholder rather than
   *  pretending the share is original writing. */
  sharedFromId?: string | null;
  sharedFrom?: SharedOriginal | null;
  shareCount?: number;
  /** A media-library item carried by the post — played in place by TareeqMediaCard. */
  mediaId?: number | null;
  media?: PostMedia | null;
}

export interface SharedOriginal {
  id: string;
  title?: string | null;
  content: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
  videoUrl?: string | null;
  thumbnailUrl?: string | null;
  authorName: string;
  userId?: string | null;
  createdAt: string;
  user?: { id: string; name: string; avatarUrl?: string | null; tareeqGender?: string | null } | null;
  media?: PostMedia | null;
}

/**
 * The original post, embedded inside a share.
 *
 * This is the whole point of the feature: a share must carry its author's name, avatar and
 * timestamp. The first implementation copied the text into a new post, so it read as if the
 * sharer had written it — which is what this replaces.
 */
export function SharedOriginalCard({ original, isRtl }: { original: SharedOriginal | null; isRtl: boolean }) {
  if (!original) {
    return (
      <div
        className="mt-2 px-3 py-4 rounded-xl text-center text-xs"
        style={{ background: 'var(--tr-overlay)', border: '1px solid var(--tr-border-soft)', color: 'var(--tr-text-muted)' }}
      >
        {isRtl ? 'المنشور الأصلي لم يعد متاحاً' : 'The original post is no longer available'}
      </div>
    );
  }
  const authorName = original.user?.name ?? original.authorName;
  return (
    <div
      className="mt-2 rounded-xl overflow-hidden"
      style={{ border: '1px solid var(--tr-border-soft)', background: 'var(--tr-raised)' }}
    >
      {/* Text and author open the original. The video is deliberately OUTSIDE this link:
          a <video controls> inside an <a> is both invalid nesting and unusable — every
          press on play or the scrubber navigates away instead. */}
      <Link
        href={`/tareeq/${original.id}`}
        onClick={e => e.stopPropagation()}
        className="block"
        style={{ textDecoration: 'none' }}
      >
        <div className="flex items-center gap-2 px-3 pt-2.5">
          {original.user?.avatarUrl
            ? <TareeqAvatarImg src={original.user.avatarUrl} ownerGender={original.user.tareeqGender} ownerId={original.user.id} name={original.user?.name ?? ""} className="w-7 h-7 rounded-full object-cover shrink-0" />
            : (
              <span
                className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[11px] font-black"
                style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)' }}
              >
                {authorName.charAt(0)}
              </span>
            )}
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[12px] font-bold min-w-0" style={{ color: 'var(--tr-text-primary)' }}><span className="truncate">{authorName}</span><TareeqVerifiedMark userId={original.userId} size={12} /></p>
            <p className="text-[10px]" style={{ color: 'var(--tr-text-muted)' }}>{timeAgo(original.createdAt, isRtl)}</p>
          </div>
        </div>
        {original.title && (
          <p className="px-3 pt-1.5 text-[13px] font-bold" style={{ color: 'var(--tr-text-primary)' }}>{original.title}</p>
        )}
        {original.content && (
          <p
            className="px-3 pt-1 pb-2.5 text-[12.5px] leading-relaxed"
            style={{ color: 'var(--tr-text-secondary)', display: '-webkit-box', WebkitBoxOrient: 'vertical' as const, WebkitLineClamp: 4, overflow: 'hidden', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
          >
            {displayMentions(original.content.replace(/\n{2,}/g, '\n'))}
          </p>
        )}
        {!original.content && !original.title && !original.imageUrl && !original.videoUrl && !original.media && (
          <p className="px-3 pt-1 pb-2.5 text-[12.5px]" style={{ color: 'var(--tr-text-muted)' }}>
            {isRtl ? 'اضغط لفتح المنشور' : 'Open the post'}
          </p>
        )}
        {original.imageUrl && (
          <img src={original.imageUrl} alt={original.imageAlt ?? ''} className="w-full object-cover" style={{ maxHeight: 220 }} />
        )}
      </Link>
      {/* A shared video used to render nothing at all — only imageUrl was drawn. */}
      {original.videoUrl && !original.imageUrl && (
        <div onClick={e => { e.preventDefault(); e.stopPropagation(); }}>
          <TareeqVideo
            src={original.videoUrl}
            poster={original.thumbnailUrl ?? undefined}
            controls
            playsInline
            preload="metadata"
            className="w-full"
            style={{ maxHeight: 240, display: 'block', background: '#000' }}
          />
        </div>
      )}
      {original.media && !original.imageUrl && !original.videoUrl && (
        <div className="px-2 pb-2"><TareeqMediaCard media={original.media} isRtl={isRtl} compact /></div>
      )}
    </div>
  );
}

interface Props {
  post: TareeqPostSummary;
  initialLiked?: boolean;
  initialReaction?: string | null;
  initialBookmarked?: boolean;
  onMobileOpen?: (postId: string, focusComments?: boolean) => void;
  onDeleted?: (postId: string) => void;
  /**
   * The viewer asked for this post — or everything by its author — to leave their feed.
   * The feed removes the cards at once; the server already excludes them from the next
   * load. Without this the card stayed on screen after «كتم», which is why muting looked
   * like it did nothing.
   */
  onFeedRemove?: (sel: { reason: 'hide' | 'mute' | 'unfollow'; postId?: string; authorId?: string }) => void;
}

export type FeedRemoveSelector = Parameters<NonNullable<Props['onFeedRemove']>>[0];

// One list for the whole platform — posts AND comments. See TAREEQ_REACTIONS.
const REACTIONS = TAREEQ_REACTIONS;
type ReactionType = TareeqReactionType;
const reactionEmoji = reactionEmojiFor;

function fmt(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(n);
}

/* ── Shared icon atoms ─────────────────────────────────────────────── */
function IconStar({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
    </svg>
  );
}
function IconComment({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
    </svg>
  );
}
function IconShare({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d={'M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z'} />
    </svg>
  );
}
function IconBookmark({ filled = false, size = 18 }: { filled?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
    </svg>
  );
}

/* ── Reaction picker popup ─────────────────────────────────────────── */

export default function TareeqCard({ post, initialLiked = false, initialReaction = null, initialBookmarked = false, onMobileOpen, onDeleted, onFeedRemove }: Props) {
  const { isRtl } = useLang();
  const { user } = useAuth();
  const { trackPost } = useSatisfactionCounter();

  function handlePostLinkClick(e: React.MouseEvent, focusComments = false) {
    if (onMobileOpen) {
      e.preventDefault();
      onMobileOpen(post.id, focusComments);
    }
  }

  // Track this post for the daily satisfaction counter
  useEffect(() => { trackPost(post.id); }, [post.id, trackPost]);

  const isOfficial = post.user?.role === 'admin' || post.user?.role === 'staff';
  const startReaction: string | null = initialReaction ?? (initialLiked ? 'inspired' : null);

  const [currentReaction, setCurrentReaction] = useState<string | null>(startReaction);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const [savedCount, setSavedCount] = useState(post.savedCount ?? 0);
  const [showGate, setShowGate] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [showCommentInput, setShowCommentInput] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  // Seeded from the payload, then kept live by the react endpoint. Reading the prop
  // directly meant the stacked emoji were whatever the server said when the page loaded:
  // removing a reaction dropped the count but left its face in the strip.
  const [topReactions, setTopReactions] = useState<string[]>(post.topReactions ?? []);
  const [showReactors, setShowReactors] = useState(false);
  const [textExpanded, setTextExpanded] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(initialBookmarked);
  // These four are seeded from props but the parent updates them AFTER first paint —
  // /api/tareeq/me resolves later (bookmark + reaction hydration), and the feed bumps
  // commentCount when a comment is posted from the sheet. Without syncing, the card kept
  // showing its first-render values unless something else happened to remount it.
  useEffect(() => { setIsBookmarked(initialBookmarked); }, [initialBookmarked]);
  useEffect(() => { setCommentCount(post.commentCount); }, [post.commentCount]);
  useEffect(() => { setLikeCount(post.likeCount); }, [post.likeCount]);
  useEffect(() => { setCurrentReaction(initialReaction ?? (initialLiked ? 'inspired' : null)); }, [initialReaction, initialLiked]);
  const [showBookmarkPicker, setShowBookmarkPicker] = useState(false);
  const [bmFolders, setBmFolders] = useState<{ id: string; name: string; _count: { bookmarks: number } }[]>([]);
  const [bmFoldersLoaded, setBmFoldersLoaded] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [isSavedOffline, setIsSavedOffline] = useState(false);
  // Inline comments in the feed card had neither a picture nor a reaction — the feed is
  // where most comments are actually read, and it was the one comment surface left out
  // when the rest were unified.
  const [inlineCommentReacts, setInlineCommentReacts] = useState<Record<string, { reaction: string | null; counts: Record<string, number> }>>({});
  const [inlineCommentPicker, setInlineCommentPicker] = useState<string | null>(null);
  /** Gallery picture opened full screen from the card, or null. */
  const [galleryZoom, setGalleryZoom] = useState<number | null>(null);
  /** Inline comment showing its «حذف؟» confirmation, and one being deleted. */
  const [inlineConfirmDelete, setInlineConfirmDelete] = useState<string | null>(null);
  const [inlineDeleting, setInlineDeleting] = useState<string | null>(null);

  async function reactInlineComment(commentId: string, type: ReactionType) {
    setInlineCommentPicker(null);
    const prev = inlineCommentReacts[commentId] ?? { reaction: null, counts: {} };
    const same = prev.reaction === type;
    const counts = { ...prev.counts };
    if (prev.reaction) counts[prev.reaction] = Math.max(0, (counts[prev.reaction] ?? 1) - 1);
    if (!same) counts[type] = (counts[type] ?? 0) + 1;
    setInlineCommentReacts(s2 => ({ ...s2, [commentId]: { reaction: same ? null : type, counts } }));
    try {
      const res = await fetch(`/api/tareeq/comments/${commentId}/react`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        credentials: 'include', body: JSON.stringify({ type }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const d = await res.json();
      setInlineCommentReacts(s2 => ({ ...s2, [commentId]: { reaction: d.reaction ?? null, counts: d.counts ?? {} } }));
    } catch {
      setInlineCommentReacts(s2 => ({ ...s2, [commentId]: prev }));
    }
  }

  const [inlineComments, setInlineComments] = useState<Array<{ id: string; content: string; createdAt: string; userId: string | null; user: { id: string; name: string; avatarUrl?: string | null; tareeqGender?: string | null } | null; replyCount?: number; parentId?: string | null }>>([]);
  const [inlineCommentsLoading, setInlineCommentsLoading] = useState(false);
  const [inlineLoaded, setInlineLoaded] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<{ id: string; name: string } | null>(null);
  const [showRepliesFor, setShowRepliesFor] = useState<Set<string>>(new Set());
  const [repliesMap, setRepliesMap] = useState<Record<string, Array<{ id: string; content: string; createdAt: string; userId: string | null; user: { id: string; name: string } | null }>>>({});
  const [repliesLoading, setRepliesLoading] = useState<Record<string, boolean>>({});
  const commentInputRef = useRef<HTMLInputElement>(null);

  // Check if post is pinned offline on mount
  useEffect(() => {
    isPostSavedOffline(post.id).then(setIsSavedOffline).catch(() => {});
  }, [post.id]);

  async function handleOfflineToggle(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (isSavedOffline) {
      setIsSavedOffline(false);
      await removePostOffline(post.id).catch(() => {});
    } else {
      setIsSavedOffline(true);
      await savePostOffline({
        id: post.id,
        title: post.title ?? null,
        content: post.content,
        imageUrl: post.imageUrl ?? null,
        imageUrls: Array.isArray(post.imageUrls) ? (post.imageUrls as string[]) : null,
        authorName: post.authorName,
        category: post.category ?? null,
        createdAt: post.createdAt,
      }).catch(() => setIsSavedOffline(false));
    }
  }

  const catKey    = post.category as TareeqCategoryKey | null;
  const catLabel  = catKey && TAREEQ_CATEGORIES[catKey] ? (isRtl ? TAREEQ_CATEGORIES[catKey].ar : TAREEQ_CATEGORIES[catKey].en) : post.category;
  const catIcon   = catKey ? (CATEGORY_ICONS[catKey] ?? '') : '';
  const accentHex = catKey ? (CATEGORY_ACCENT_HEX[catKey] ?? '#ff5c38') : '#ff5c38';
  // SNIPPET_LEN must equal the `isLong` threshold below, or content lands in the gap
  // between them: a 219-character body was rendered cut to 200 characters while `isLong`
  // (>220) said it was short enough to need no "read more" — so the tail, which for a
  // shared post is the permalink itself, was simply unreachable.
  /**
   * The card's excerpt, with the author's line breaks kept.
   *
   * The three places that render it had no `white-space: pre-wrap`, so a post written as a
   * list — «تحديث موقع القرآن» then a line per feature — collapsed into one running
   * paragraph in the feed while the post page showed it correctly. The author's structure
   * IS part of the text, and losing it is what makes a list read as a run-on sentence.
   *
   * Runs of blank lines are collapsed to one: the excerpt is clamped to two or three lines,
   * and an empty line would spend one of them saying nothing.
   */
  const snippet   = (post.summary || post.content.slice(0, SNIPPET_LEN)).replace(/\n{2,}/g, '\n');
  // Safe cast from Prisma JsonValue (string[] at runtime, but typed loosely)
  const parsedImageUrls: string[] | null = Array.isArray(post.imageUrls)
    ? (post.imageUrls as unknown[]).filter((u): u is string => typeof u === 'string')
    : null;
  // allImages: prefer parsedImageUrls when present, fallback to imageUrl
  const allImages: string[] = (parsedImageUrls && parsedImageUrls.length >= 1)
    ? parsedImageUrls
    : post.imageUrl ? [post.imageUrl] : [];
  const hasImage  = allImages.length > 0;
  const isGallery = allImages.length >= 2;

  const reactionConfig = REACTIONS.find(r => r.type === currentReaction);

  async function handleReact(type: ReactionType, e?: React.MouseEvent) {
    e?.preventDefault(); e?.stopPropagation();
    if (!user) { setShowGate(true); return; }
    if ('vibrate' in navigator) navigator.vibrate(40);
    const prev = currentReaction;
    const prevTop = topReactions;
    if (prev === type) {
      setCurrentReaction(null);
      setLikeCount(c => Math.max(0, c - 1));
      // Drop it from the strip at once IF nobody else is holding it up. The client cannot
      // know that, so it only removes the face when this was the only reaction on the
      // post; otherwise it waits for the server rather than showing a wrong strip.
      if (likeCount <= 1) setTopReactions(t => t.filter(x => x !== type));
    } else if (prev) {
      setCurrentReaction(type);
    } else {
      setCurrentReaction(type);
      setLikeCount(c => c + 1);
    }
    const res = await fetch(`/api/tareeq/${post.id}/react`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ type }),
    });
    if (res.ok) {
      const data = await res.json();
      setCurrentReaction(data.reaction);
      // Trust the server's count over the optimistic guess. The client can't predict it:
      // a legacy TareeqLike being converted into a reaction changes nothing, and a stale
      // like being repaid changes it by more than one.
      if (typeof data.likeCount === 'number') setLikeCount(data.likeCount);
      // The authoritative summary — this is what makes removing a reaction take the face
      // with it even when others still hold different ones.
      if (Array.isArray(data.topReactions)) setTopReactions(data.topReactions);
    }
    else {
      setCurrentReaction(prev);
      setTopReactions(prevTop);
      if (prev === type) setLikeCount(c => c + 1);
      else if (!prev) setLikeCount(c => Math.max(0, c - 1));
    }
  }

  function handleReactionAreaClick(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (!user) { setShowGate(true); return; }
    setShowPicker(v => !v);
  }

  function handleShare(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    setShowShareMenu(true);
  }

  // NOTE: copy-link, native share and the DM picker used to live here. They are all in
  // TareeqShareSheet now — one implementation instead of a menu item per action. Do not
  // re-add a second copy here: a divergent duplicate of a shared feature is exactly the
  // failure mode CLAUDE.md flags for the membership UI.

  function handleCommentToggle(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (!user) { setShowGate(true); return; }
    const next = !showCommentInput;
    setShowCommentInput(next);
    if (next) {
      setTimeout(() => commentInputRef.current?.focus(), 30);
      if (!inlineLoaded) {
        setInlineLoaded(true);
        setInlineCommentsLoading(true);
        fetch(`/api/tareeq/${post.id}/comments`)
          .then(r => r.json())
          .then(d => {
            const list = d.comments ?? [];
            setInlineComments(list);
            // One request per comment, same as the post page — the counts are needed to
            // render the row at all, and the list is short (inline shows a handful).
            for (const c of list) {
              fetch(`/api/tareeq/comments/${c.id}/react`, { credentials: 'include' })
                .then(r => (r.ok ? r.json() : null))
                .then(d2 => { if (d2) setInlineCommentReacts(s2 => ({ ...s2, [c.id]: { reaction: d2.reaction ?? null, counts: d2.counts ?? {} } })); })
                .catch(() => {});
            }
          })
          .catch(() => {})
          .finally(() => setInlineCommentsLoading(false));
      }
    }
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault(); e.stopPropagation();
    if (!user || commentText.trim().length < 2) return;
    setCommentError(null);
    setSubmitting(true);
    const parentId = replyingTo?.id ?? null;
    try {
      const res = await fetch(`/api/tareeq/${post.id}/comments`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ content: commentText.trim(), ...(parentId ? { parentId } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCommentText('');
        if (parentId) {
          // Add reply to repliesMap and increment parent replyCount
          if (data.comment) {
            setRepliesMap(prev => ({ ...prev, [parentId]: [...(prev[parentId] ?? []), data.comment] }));
            setShowRepliesFor(prev => new Set([...prev, parentId]));
          }
          setInlineComments(prev => prev.map(c => c.id === parentId ? { ...c, replyCount: (c.replyCount ?? 0) + 1 } : c));
          setReplyingTo(null);
        } else {
          setCommentCount(c => c + 1);
          if (data.comment) setInlineComments(prev => [...prev, data.comment]);
        }
      } else {
        setCommentError(data.error ?? (isRtl ? 'حدث خطأ، حاول مرة أخرى' : 'Error, please try again'));
      }
    } catch { setCommentError(isRtl ? 'تحقق من اتصالك بالإنترنت' : 'Check your internet connection'); } finally {
      setSubmitting(false);
    }
  }

  /** The writer's own comment, or any comment on the viewer's own post — same rule as the API. */
  async function deleteInlineComment(commentId: string, parentId: string | null) {
    if (inlineDeleting) return;
    setInlineDeleting(commentId);
    try {
      const res = await fetch(`/api/tareeq/comments/${commentId}`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setCommentError(d.error || (isRtl ? 'تعذّر حذف التعليق' : 'Could not delete the comment'));
        return;
      }
      if (parentId) {
        setRepliesMap(prev => ({ ...prev, [parentId]: (prev[parentId] ?? []).filter(r => r.id !== commentId) }));
        setInlineComments(prev => prev.map(c => c.id === parentId ? { ...c, replyCount: Math.max(0, (c.replyCount ?? 1) - 1) } : c));
      } else {
        setInlineComments(prev => prev.filter(c => c.id !== commentId));
        // The API counts top-level comments only, so only those move the card's number.
        setCommentCount(c => Math.max(0, c - 1));
      }
      setInlineConfirmDelete(null);
    } catch {
      setCommentError(isRtl ? 'لا يوجد اتصال' : 'No connection');
    } finally {
      setInlineDeleting(null);
    }
  }

  /** «حذف» beside «رد», then an inline confirmation in its place. */
  function inlineDeleteControl(commentId: string, commentUserId: string | null | undefined, parentId: string | null) {
    if (!user || !(user.id === commentUserId || user.id === post.userId)) return null;
    const btn: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px', margin: '-4px -8px', fontSize: 11, fontWeight: 600 };
    if (inlineConfirmDelete !== commentId) {
      return (
        <button type="button" style={{ ...btn, color: 'var(--tr-text-muted)' }} onClick={() => setInlineConfirmDelete(commentId)}>
          {isRtl ? 'حذف' : 'Delete'}
        </button>
      );
    }
    return (
      <span className="flex items-center gap-3">
        <button type="button" disabled={inlineDeleting === commentId} style={{ ...btn, color: '#f43f5e', fontWeight: 700 }} onClick={() => deleteInlineComment(commentId, parentId)}>
          {inlineDeleting === commentId ? '...' : (isRtl ? 'تأكيد الحذف' : 'Confirm delete')}
        </button>
        <button type="button" style={{ ...btn, color: 'var(--tr-text-muted)' }} onClick={() => setInlineConfirmDelete(null)}>
          {isRtl ? 'إلغاء' : 'Cancel'}
        </button>
      </span>
    );
  }

  async function loadReplies(commentId: string) {
    if (repliesLoading[commentId]) return;
    setRepliesLoading(prev => ({ ...prev, [commentId]: true }));
    try {
      const res = await fetch(`/api/tareeq/${post.id}/comments?parentId=${commentId}`);
      if (res.ok) {
        const d = await res.json();
        setRepliesMap(prev => ({ ...prev, [commentId]: d.comments ?? [] }));
      }
    } catch { /* ignore */ }
    finally { setRepliesLoading(prev => ({ ...prev, [commentId]: false })); }
  }

  async function handleBookmarkClick(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (!user) { setShowGate(true); return; }
    if (isBookmarked) {
      setIsBookmarked(false);
      setSavedCount(c => Math.max(0, c - 1));
      const res = await fetch(`/api/tareeq/bookmarks?postId=${post.id}`, { method: 'DELETE', credentials: 'include' }).catch(() => null);
      if (!res?.ok) { setIsBookmarked(true); setSavedCount(c => c + 1); }
      return;
    }
    if (!bmFoldersLoaded) {
      const res = await fetch('/api/tareeq/bookmark-folders', { credentials: 'include' }).catch(() => null);
      if (res?.ok) { const d = await res.json(); setBmFolders(d.folders ?? []); }
      setBmFoldersLoaded(true);
    }
    setShowBookmarkPicker(true);
  }

  async function handleBookmarkSave(folderId: string | null) {
    setShowBookmarkPicker(false);
    setIsBookmarked(true);
    setSavedCount(c => c + 1);
    const res = await fetch('/api/tareeq/bookmarks', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ postId: post.id, folderId }),
    });
    if (!res.ok) { setIsBookmarked(false); setSavedCount(c => Math.max(0, c - 1)); }
  }

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim() || creatingFolder) return;
    setCreatingFolder(true);
    const res = await fetch('/api/tareeq/bookmark-folders', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
      body: JSON.stringify({ name: newFolderName.trim() }),
    });
    if (res.ok) { const d = await res.json(); setBmFolders(prev => [...prev, { ...d.folder, _count: { bookmarks: 0 } }]); setNewFolderName(''); }
    setCreatingFolder(false);
  }

  /* ── Shared inline comments + form ──────────────────────────────── */
  const commentForm = showCommentInput ? (
    <div onClick={e => e.stopPropagation()}>
      {/* Inline comments list */}
      {inlineCommentsLoading ? (
        <div className="px-4 pt-3 pb-1 text-center text-xs" style={{ color: 'var(--tr-text-muted)' }}>...</div>
      ) : inlineComments.length > 0 ? (
        <div className="px-4 pt-2 pb-0 flex flex-col gap-0" style={{ borderTop: '1px solid var(--tr-border-subtle)' }}>
          {inlineComments.map(c => (
            <div key={c.id}>
              <div className="flex gap-2.5 py-2" style={{ borderBottom: (c.replyCount ?? 0) > 0 || showRepliesFor.has(c.id) ? 'none' : '1px solid var(--tr-border-subtle)' }}>
                <Link href={c.user?.id ? `/tareeq/u/${c.user.id}` : '#'} onClick={e => { if (!c.user?.id) e.preventDefault(); }} className="shrink-0">
                  <TareeqAvatarImg
                    src={c.user?.avatarUrl}
                    name={c.user?.name ?? '?'}
                    ownerGender={c.user?.tareeqGender}
                    ownerId={c.user?.id}
                    sizePx={28}
                    className="w-7 h-7 rounded-full object-cover overflow-hidden text-[10px] font-black shrink-0"
                    style={{ border: '1.5px solid var(--tr-gold-dim, rgba(212,168,83,0.3))' }}
                    fallbackStyle={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)' }}
                  />
                </Link>
                <div className="flex-1 min-w-0">
                  {c.user?.id ? (
                    <Link href={`/tareeq/u/${c.user.id}`} className="text-xs font-semibold mb-0.5 block" style={{ color: 'var(--tr-text-primary)', textDecoration: 'none' }}>{c.user.name}</Link>
                  ) : (
                    <p className="text-xs font-semibold mb-0.5" style={{ color: 'var(--tr-text-primary)' }}>—</p>
                  )}
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--tr-text-secondary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{renderRichText(displayMentions(c.content))}</p>
                  <div className="flex items-center gap-3 mt-1 relative">
                    {(() => {
                      const mine = inlineCommentReacts[c.id]?.reaction ?? null;
                      const counts = inlineCommentReacts[c.id]?.counts ?? {};
                      const total = Object.values(counts).reduce((a, b) => a + b, 0);
                      const chosen = mine ? REACTIONS.find(r => r.type === mine) : null;
                      const top = Object.entries(counts).filter(([, n]) => n > 0)
                        .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
                      return (
                        <>
                          <button
                            type="button"
                            className="text-[11px] font-bold"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: chosen ? chosen.color : 'var(--tr-text-muted)' }}
                            onClick={() => setInlineCommentPicker(inlineCommentPicker === c.id ? null : c.id)}
                          >
                            {chosen
                              ? <span style={{ fontSize: 13, lineHeight: 1 }}>{reactionEmoji(mine)} {isRtl ? chosen.labelAr : chosen.labelEn}</span>
                              : (isRtl ? 'تفاعل' : 'React')}
                          </button>
                          {total > 0 && (
                            <span className="flex items-center gap-1" style={{ fontSize: 11, color: 'var(--tr-text-muted)' }}>
                              <span style={{ letterSpacing: -2 }}>{top.map(t => reactionEmoji(t)).join('')}</span>
                              <span className="font-semibold">{total}</span>
                            </span>
                          )}
                          {inlineCommentPicker === c.id && (
                            <TareeqReactionPicker
                              currentReaction={mine}
                              onReact={t => reactInlineComment(c.id, t)}
                              onClose={() => setInlineCommentPicker(null)}
                              isRtl={isRtl}
                              compact
                            />
                          )}
                        </>
                      );
                    })()}
                    <button
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--tr-text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px', margin: '-4px -8px' }}
                      onClick={() => { setReplyingTo({ id: c.id, name: c.user?.name ?? '' }); setTimeout(() => commentInputRef.current?.focus(), 30); }}
                    >
                      {isRtl ? 'رد' : 'Reply'}
                    </button>
                    {inlineDeleteControl(c.id, c.userId, null)}
                  </div>
                </div>
              </div>
              {/* Replies */}
              {(c.replyCount ?? 0) > 0 && (
                <div className="ps-9 pb-1" style={{ borderBottom: '1px solid var(--tr-border-subtle)' }}>
                  {!showRepliesFor.has(c.id) ? (
                    <button
                      className="text-[11px] font-semibold mb-1"
                      style={{ color: '#3b82f6', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                      onClick={() => {
                        setShowRepliesFor(prev => new Set([...prev, c.id]));
                        if (!repliesMap[c.id]) loadReplies(c.id);
                      }}
                    >
                      {repliesLoading[c.id] ? '...' : (isRtl ? `الردود (${c.replyCount})` : `Replies (${c.replyCount})`)}
                    </button>
                  ) : (
                    <>
                      {repliesLoading[c.id] ? (
                        <div className="text-[11px] py-1" style={{ color: 'var(--tr-text-muted)' }}>...</div>
                      ) : (repliesMap[c.id] ?? []).map(r => (
                        <div key={r.id} className="flex gap-2 py-1.5">
                          <div className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-black shrink-0" style={{ background: 'var(--tr-overlay)', color: 'var(--tr-gold)' }}>
                            {(r.user?.name ?? '?').charAt(0)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-semibold mb-0.5" style={{ color: 'var(--tr-text-primary)' }}>{r.user?.name ?? '—'}</p>
                            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--tr-text-secondary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{renderRichText(displayMentions(r.content))}</p>
                            <div className="mt-0.5">{inlineDeleteControl(r.id, r.userId, c.id)}</div>
                          </div>
                        </div>
                      ))}
                      <button
                        className="text-[11px] font-semibold mb-1"
                        style={{ color: 'var(--tr-text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                        onClick={() => setShowRepliesFor(prev => { const s = new Set(prev); s.delete(c.id); return s; })}
                      >
                        {isRtl ? 'إخفاء الردود' : 'Hide replies'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : null}
      {/* Comment input */}
      <div style={{ borderTop: inlineComments.length === 0 ? '1px solid var(--tr-border-subtle)' : 'none' }}>
        {commentError && (
          <p className="px-4 pt-2 text-xs font-semibold" style={{ color: '#ef4444' }}>{commentError}</p>
        )}
        {/* Reply indicator */}
        {replyingTo && (
          <div className="px-4 pt-2 flex items-center gap-2">
            <span className="text-[11px]" style={{ color: 'var(--tr-text-muted)' }}>
              {isRtl ? `رد على ${replyingTo.name}` : `Replying to ${replyingTo.name}`}
            </span>
            <button onClick={() => setReplyingTo(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tr-text-muted)', fontSize: 12, lineHeight: 1 }}>✕</button>
          </div>
        )}
        <form onSubmit={handleComment} className="px-4 pb-3 pt-2.5 flex gap-2 items-center">
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black shrink-0" style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)', border: '1.5px solid var(--tr-gold-dim, rgba(212,168,83,0.3))' }}>
            {user?.name?.charAt(0) ?? '?'}
          </div>
          <TareeqMentionInput
            inputRef={commentInputRef}
            value={commentText}
            onValueChange={v => { setCommentText(v); if (commentError) setCommentError(null); }}
            onKeyDown={e => { if (e.key === 'Escape') { if (replyingTo) setReplyingTo(null); else setShowCommentInput(false); } }}
            placeholder={replyingTo ? (isRtl ? `رد على ${replyingTo.name}...` : `Reply to ${replyingTo.name}...`) : (isRtl ? 'أضف تعليقاً...' : 'Add a comment...')}
            maxLength={500}
            className="rounded-full px-3 py-1.5 text-sm outline-none transition"
            style={{ background: 'var(--tr-raised)', border: `1px solid ${replyingTo ? '#3b82f6' : 'var(--tr-border-soft)'}`, color: 'var(--tr-text-primary)' }}
            isRtl={isRtl}
          />
          <button type="submit" disabled={submitting || commentText.trim().length < 2} className="px-4 py-1.5 rounded-full text-sm font-bold disabled:opacity-40 transition shrink-0 text-white" style={{ background: 'var(--tr-gold)' }}>
            {submitting ? '...' : (isRtl ? 'إرسال' : 'Send')}
          </button>
        </form>
      </div>
    </div>
  ) : null;

  /* ── Desktop action bar (labeled buttons) ───────────────────────── */
  function DesktopActionBar() {
    const btnBase: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 8, fontSize: 13, fontWeight: 600, transition: 'background 150ms', background: 'transparent', border: 'none', cursor: 'pointer' };
    const hover = { background: 'var(--tr-overlay)' };
    return (
      <>
        <style>{'.tr-action-btn:focus-visible{outline:2px solid var(--tr-gold);outline-offset:2px;border-radius:8px}'}</style>
        <div className="px-2 py-1 flex items-center gap-0.5" style={{ borderTop: '1px solid var(--tr-border-subtle)' }}>

        {/* React */}
        <div className="relative">
          <button
            onClick={handleReactionAreaClick}
            className="tr-action-btn"
            style={{ ...btnBase, color: currentReaction ? (reactionConfig?.color ?? 'var(--tr-gold)') : 'var(--tr-text-secondary)' }}
            onMouseEnter={e => Object.assign((e.currentTarget as HTMLElement).style, hover)}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
          >
            {currentReaction
              ? <span style={{ fontSize: 16 }}>{reactionEmoji(currentReaction)}</span>
              : <IconStar size={17} />
            }
            <span>{isRtl ? (currentReaction ? (reactionConfig?.labelAr ?? 'تفاعل') : 'تفاعل') : (currentReaction ? (reactionConfig?.labelEn ?? 'React') : 'React')}</span>
            {likeCount > 0 && <span style={{ color: 'var(--tr-text-muted)', fontSize: 12 }}>{fmt(likeCount)}</span>}
          </button>

          {showPicker && (
            <TareeqReactionPicker
              currentReaction={currentReaction}
              onReact={(t) => handleReact(t)}
              onClose={() => setShowPicker(false)}
              isRtl={isRtl}
            />
          )}
        </div>

        {/* Comment */}
        <button
          onClick={handleCommentToggle}
          className="tr-action-btn"
          style={{ ...btnBase, color: showCommentInput ? 'var(--tr-gold)' : 'var(--tr-text-secondary)' }}
          onMouseEnter={e => Object.assign((e.currentTarget as HTMLElement).style, hover)}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
        >
          <IconComment size={17} />
          <span>{isRtl ? 'تعليق' : 'Comment'}</span>
          {commentCount > 0 && <span style={{ color: 'var(--tr-text-muted)', fontSize: 12 }}>{fmt(commentCount)}</span>}
        </button>

        {/* Share */}
        <div className="relative ms-auto">
          <button
            onClick={handleShare}
            className="tr-action-btn"
            style={{ ...btnBase, color: 'var(--tr-text-secondary)' }}
            onMouseEnter={e => Object.assign((e.currentTarget as HTMLElement).style, hover)}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
          >
            <IconShare size={17} />
            <span>{isRtl ? 'مشاركة' : 'Share'}</span>
          </button>
        </div>

        {/* Options — own posts: delete; others: report/unfollow */}
        {user && (
          <TareeqTip label={user?.id === post.userId ? (isRtl ? 'خيارات المنشور — تعديل أو حذف' : 'Post options — edit or delete') : (isRtl ? 'خيارات — إبلاغ أو إلغاء المتابعة' : 'Options — report or unfollow')}>
            <button
              onClick={e => { e.preventDefault(); e.stopPropagation(); setShowOptions(true); }}
              aria-label={isRtl ? 'خيارات' : 'Options'}
              className="tr-action-btn"
              style={{ ...btnBase, color: 'var(--tr-text-muted)', padding: '8px 10px', gap: 5 }}
              onMouseEnter={e => Object.assign((e.currentTarget as HTMLElement).style, hover)}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
            >
              <svg width={15} height={15} fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
            </button>
          </TareeqTip>
        )}

        {/* Bookmark */}
        <TareeqTip label={isBookmarked
          ? (isRtl ? 'إزالة من المحفوظات' : 'Remove from saved')
          : (isRtl ? 'حفظ في المحفوظات — تلاقيه في «المحفوظات»' : 'Save to your collection — find it under “Saved”')}>
          <button
            onClick={handleBookmarkClick}
            aria-label={isRtl ? 'حفظ' : 'Save'}
            className="tr-action-btn"
            style={{ ...btnBase, color: isBookmarked ? 'var(--tr-gold)' : 'var(--tr-text-muted)', padding: '8px 10px' }}
            onMouseEnter={e => Object.assign((e.currentTarget as HTMLElement).style, hover)}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
          >
            <IconBookmark filled={isBookmarked} size={17} />
          </button>
        </TareeqTip>

        {/* Offline pin — the icon reads as "download", so say what it actually does. */}
        <TareeqTip label={isSavedOffline
          ? (isRtl ? 'محفوظ على جهازك — اضغط للإزالة' : 'Saved on this device — tap to remove')
          : (isRtl ? 'حفظ على جهازك للقراءة بدون إنترنت' : 'Keep on this device to read offline')}>
        <button
          onClick={handleOfflineToggle}
          aria-label={isRtl ? (isSavedOffline ? 'إزالة من الحفظ بدون إنترنت' : 'حفظ للقراءة بدون إنترنت') : (isSavedOffline ? 'Remove offline' : 'Save offline')}
          className="tr-action-btn"
          style={{ ...btnBase, color: isSavedOffline ? 'var(--tr-gold)' : 'var(--tr-text-muted)', padding: '8px 10px' }}
          onMouseEnter={e => Object.assign((e.currentTarget as HTMLElement).style, hover)}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
        >
          {/* Download-to-device icon */}
          <svg width={17} height={17} fill="none" stroke="currentColor" strokeWidth={isSavedOffline ? 2.2 : 1.8} viewBox="0 0 24 24">
            {isSavedOffline
              ? <><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></>
              : <><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /></>}
          </svg>
        </button>
        </TareeqTip>
      </div>
      </>
    );
  }

  /* ── Social summary row ─────────────────────────────────────────── */
  function SocialSummary() {
    if (likeCount <= 0 && commentCount <= 0) return null;

    // Build emoji list: topReactions from the API, with the viewer's own live reaction
    // merged in — without this, reacting (or switching reaction type) bumped the count
    // but left the stacked emojis showing the stale server snapshot from page load.
    const topEmojis: string[] = (() => {
      const types = [...topReactions];
      // Own reaction first and merged in, so the strip answers the tap before the request
      // does. The server's list replaces this the moment it arrives.
      if (currentReaction && !types.includes(currentReaction)) types.unshift(currentReaction);
      if (types.length === 0) return ['⭐'];
      return types.slice(0, 3).map(t => reactionEmoji(t));
    })();

    return (
      <div className="px-4 py-2 flex items-center justify-between" style={{ borderTop: '1px solid var(--tr-border-subtle)' }}>
        {likeCount > 0 && (
          <button
            onClick={e => { e.preventDefault(); e.stopPropagation(); setShowReactors(true); }}
            className="flex items-center gap-1.5 transition"
            style={{ color: 'var(--tr-text-secondary)' }}
          >
            {/* Stacked reaction emoji circles — Facebook style */}
            <span className="flex items-center" style={{ direction: 'ltr' }}>
              {topEmojis.map((em, i) => (
                <span
                  key={i}
                  style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: 20, height: 20, borderRadius: '50%',
                    fontSize: 13, lineHeight: 1,
                    border: '2px solid var(--tr-base)',
                    marginInlineStart: i > 0 ? -7 : 0,
                    background: 'var(--tr-raised)',
                    zIndex: topEmojis.length - i,
                    position: 'relative',
                  }}
                >
                  {em}
                </span>
              ))}
            </span>
            <span style={{ fontSize: 12, fontWeight: 600 }}>{fmt(likeCount)}</span>
          </button>
        )}
        {commentCount > 0 && (
          <button
            onClick={handleCommentToggle}
            className="flex items-center gap-1 transition hover:underline ms-auto"
            style={{ color: 'var(--tr-text-secondary)', fontSize: 12 }}
          >
            <svg width={13} height={13} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 01-.923 1.785A5.969 5.969 0 006 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337z" />
            </svg>
            <span>{fmt(commentCount)}</span>
          </button>
        )}
      </div>
    );
  }

  /**
   * The author row, on DESKTOP, at the top of a media card.
   *
   * A text post opens with its author; an image or gallery post opened with the picture
   * and put the author underneath it, so a column of mixed posts had the name sometimes
   * above and sometimes below the thing it belongs to — and next to a card whose media is
   * itself a screenshot of a page, it is genuinely unclear who posted what. Mobile keeps
   * the media full-bleed with the author over it, which is the right shape for a phone;
   * this is the desktop column only.
   *
   * It is deliberately the text card's header markup — same avatar size, same type scale,
   * same category pill at the end — because the point is one pattern, not a second one.
   */
  function DesktopAuthorHeader() {
    return (
      <div className="hidden lg:block px-4 pt-4 pb-3">
        <div className="flex items-center gap-3">
          {post.userId
            ? <Link href={`/tareeq/u/${post.userId}`} className="shrink-0" onClick={e => e.stopPropagation()}>
                {post.user?.avatarUrl
                  ? <TareeqAvatarImg src={post.user.avatarUrl} ownerGender={post.user.tareeqGender} ownerId={post.user.id} name={post.authorName} className="w-11 h-11 rounded-full object-cover" style={{ border: '2px solid var(--tr-gold)' }} />
                  : <div className="w-11 h-11 rounded-full flex items-center justify-center text-base font-black" style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)', border: '2px solid var(--tr-gold)' }}>{post.authorName.charAt(0)}</div>
                }
              </Link>
            : (post.user?.avatarUrl
                ? <TareeqAvatarImg src={post.user.avatarUrl} ownerGender={post.user.tareeqGender} ownerId={post.user.id} name={post.authorName} className="w-11 h-11 rounded-full object-cover shrink-0" style={{ border: '2px solid var(--tr-gold)' }} />
                : <div className="w-11 h-11 rounded-full flex items-center justify-center text-base font-black shrink-0" style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)', border: '2px solid var(--tr-gold)' }}>{post.authorName.charAt(0)}</div>
              )
          }
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              {post.userId
                ? <Link href={`/tareeq/u/${post.userId}`} className="text-[15px] font-semibold truncate hover:underline" style={{ color: 'var(--tr-text-primary)' }} onClick={e => e.stopPropagation()}>{post.authorName}</Link>
                : <p className="text-[15px] font-semibold truncate" style={{ color: 'var(--tr-text-primary)' }}>{post.authorName}</p>
              }
              <TareeqVerifiedMark userId={post.userId} />
              {isOfficial && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0" style={{ background: 'rgba(59,130,246,0.13)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.28)' }}>
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.491 4.491 0 01-3.497-1.307 4.491 4.491 0 01-1.307-3.497A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd"/></svg>
                  {isRtl ? 'رسمي' : 'Official'}
                </span>
              )}
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--tr-text-muted)' }}>{timeAgo(post.createdAt, isRtl)}</p>
          </div>
          {catLabel && (
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0" style={{ color: accentHex, background: `${accentHex}14`, border: `1px solid ${accentHex}30` }}>
              {catIcon} {catLabel}
            </span>
          )}
        </div>
      </div>
    );
  }

  /* ── MULTI-IMAGE GALLERY CARD ──────────────────────────────────── */
  if (isGallery) {
    const shown = allImages.slice(0, 4);
    const extra = allImages.length - 4;
    const totalCount = allImages.length;

    // Tapping a picture opens THAT picture full screen, with the rest a swipe away. It used
    // to open the post, whose page then showed only the first image.
    const openAt = (i: number) => (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); setGalleryZoom(i); };

    function GalleryGrid() {
      const count = shown.length;
      if (count === 2) {
        return (
          <div className="grid grid-cols-2 gap-1">
            {shown.map((url, i) => (
              <div key={i} className="relative aspect-square overflow-hidden cursor-zoom-in" onClick={openAt(i)}>
                <img src={url} alt={i === 0 ? (post.imageAlt ?? '') : ''} className="w-full h-full object-cover" loading={i === 0 ? 'eager' : 'lazy'} referrerPolicy="no-referrer" />
              </div>
            ))}
          </div>
        );
      }
      if (count === 3) {
        // Left cell spans 2 rows; right column has 2 equal cells.
        // Use explicit row height so all browsers agree.
        return (
          <div className="grid grid-cols-2 gap-1" style={{ gridTemplateRows: '120px 120px' }}>
            <div className="relative overflow-hidden cursor-zoom-in" style={{ gridRow: 'span 2' }} onClick={openAt(0)}>
              <img src={shown[0]} alt="" className="absolute inset-0 w-full h-full object-cover" loading="eager" referrerPolicy="no-referrer" />
            </div>
            {shown.slice(1).map((url, i) => (
              <div key={i} className="relative overflow-hidden cursor-zoom-in" onClick={openAt(i + 1)}>
                <img src={url} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
              </div>
            ))}
          </div>
        );
      }
      // 4 images (2×2)
      return (
        <div className="grid grid-cols-2 gap-1">
          {shown.map((url, i) => (
            <div key={i} className="relative aspect-square overflow-hidden cursor-zoom-in" onClick={openAt(i)}>
              <img src={url} alt="" className="w-full h-full object-cover" loading={i === 0 ? 'eager' : 'lazy'} referrerPolicy="no-referrer" />
              {i === 3 && extra > 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1" style={{ background: 'rgba(0,0,0,0.62)' }}>
                  <span className="text-white font-black text-2xl leading-none">+{extra}</span>
                  <span className="text-white/80 text-[11px] font-semibold">{isRtl ? 'عرض الكل' : 'View all'}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }

    return (
      <>
        <article
          className="relative rounded-[24px] lg:rounded-[14px]"
          style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-subtle)', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}
          aria-label={post.title || post.content.slice(0, 80)}
        >
          <DesktopAuthorHeader />

          {/* Gallery grid — links to post */}
          <Link href={`/tareeq/${post.id}`} className="block overflow-hidden relative" onClick={handlePostLinkClick}>
            {/* Category badge — mobile only; on desktop the pill lives in the header. */}
            {catLabel && (
              <div className="absolute top-3 start-3 z-10 pointer-events-none lg:hidden">
                <span className="lg:hidden text-[11px] font-bold px-2.5 py-1 rounded-full text-white" style={{ background: 'rgba(0,0,0,0.40)', backdropFilter: 'blur(8px)', border: `1px solid ${accentHex}70` }}>
                  {catIcon} {catLabel}
                </span>
              </div>
            )}
            {/* Image count pill — top-end corner */}
            <div className="absolute top-3 end-3 z-10 pointer-events-none">
              <span className="flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-full text-white" style={{ background: 'rgba(0,0,0,0.40)', backdropFilter: 'blur(8px)' }}>
                <svg width={11} height={11} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 21V9"/>
                </svg>
                {totalCount}
              </span>
            </div>
            <GalleryGrid />
          </Link>

          {/* Author + caption strip. The author half is mobile-only now — on desktop the
              name sits above the media in DesktopAuthorHeader. */}
          <div className="px-4 pt-3.5 pb-2 lg:pt-3">
            <div className="flex items-center gap-2.5 mb-2 lg:hidden">
              {post.userId
                ? <Link href={`/tareeq/u/${post.userId}`} onClick={e => e.stopPropagation()} className="shrink-0">
                    {post.user?.avatarUrl
                      ? <TareeqAvatarImg src={post.user.avatarUrl} ownerGender={post.user.tareeqGender} ownerId={post.user.id} name={post.authorName} className="w-8 h-8 rounded-full object-cover" style={{ border: '2px solid var(--tr-gold)' }} />
                      : <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black" style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)', border: '2px solid var(--tr-gold)' }}>{post.authorName.charAt(0)}</div>
                    }
                  </Link>
                : (post.user?.avatarUrl
                    ? <TareeqAvatarImg src={post.user.avatarUrl} ownerGender={post.user.tareeqGender} ownerId={post.user.id} name={post.authorName} className="w-8 h-8 rounded-full object-cover shrink-0" style={{ border: '2px solid var(--tr-gold)' }} />
                    : <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0" style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)', border: '2px solid var(--tr-gold)' }}>{post.authorName.charAt(0)}</div>
                  )
              }
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  {post.userId
                    ? <Link href={`/tareeq/u/${post.userId}`} onClick={e => e.stopPropagation()} className="text-sm font-semibold truncate hover:underline" style={{ color: 'var(--tr-text-primary)' }}>{post.authorName}</Link>
                    : <p className="text-sm font-semibold truncate" style={{ color: 'var(--tr-text-primary)' }}>{post.authorName}</p>
                  }
                  <TareeqVerifiedMark userId={post.userId} />
                  {isOfficial && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0" style={{ background: 'rgba(59,130,246,0.13)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.28)' }}>
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.491 4.491 0 01-3.497-1.307 4.491 4.491 0 01-1.307-3.497A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd"/></svg>
                      {isRtl ? 'رسمي' : 'Official'}
                    </span>
                  )}
                </div>
                <p className="text-xs mt-0.5" style={{ color: 'var(--tr-text-muted)' }}>{timeAgo(post.createdAt, isRtl)}</p>
              </div>
            </div>
            {(post.title || snippet) && (
              <Link href={`/tareeq/${post.id}`} className="block" onClick={handlePostLinkClick}>
                {post.title && <h3 className="font-extrabold text-sm leading-snug mb-1 hover:underline" style={{ color: 'var(--tr-text-primary)' }}>{post.title}</h3>}
                {snippet && <p className="text-sm leading-relaxed line-clamp-3" style={{ color: 'var(--tr-text-secondary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{snippet}</p>}
              </Link>
            )}
          </div>

          {/* Social summary - all screens */}
          <SocialSummary />

          {/* Desktop action bar */}
          <div className="hidden lg:block">
            <DesktopActionBar />
          </div>

          {/* Mobile: compact action bar — mirrors text card */}
          <div className="lg:hidden px-4 pb-3 pt-2 flex items-center gap-3 relative" style={{ borderTop: '1px solid var(--tr-border-subtle)' }}>
            <div className="relative flex items-center gap-1.5">
              <button onClick={handleReactionAreaClick} aria-label={isRtl ? 'تفاعل' : 'React'} className="flex items-center gap-1.5 active:scale-90 transition-transform">
                <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: currentReaction ? `${reactionConfig?.color ?? '#f59e0b'}18` : 'var(--tr-overlay)', border: `1.5px solid ${currentReaction ? (reactionConfig?.color ?? '#f59e0b') + '50' : 'var(--tr-border-soft)'}`, fontSize: currentReaction ? 16 : 13 }}>
                  {currentReaction ? reactionEmoji(currentReaction) : <svg width={14} height={14} viewBox="0 0 24 24" fill="currentColor" style={{ color: 'var(--tr-text-muted)' }}><path d="M12 3l1.2 4.8L18 6.8l-3.6 3.6 1.2 5.4-3.6-2.4-3.6 2.4 1.2-5.4L6 6.8l4.8 1.2z" /></svg>}
                </div>
                <span className="text-xs font-semibold" style={{ color: currentReaction ? (reactionConfig?.color ?? '#f59e0b') : 'var(--tr-text-muted)' }}>{fmt(likeCount)}</span>
              </button>
              {showPicker && (
                <TareeqReactionPicker currentReaction={currentReaction} onReact={(t) => handleReact(t)} onClose={() => setShowPicker(false)} isRtl={isRtl} />
              )}
            </div>

            <button onClick={handleCommentToggle} className="flex items-center gap-1.5 text-xs font-semibold transition" style={{ color: showCommentInput ? 'var(--tr-gold)' : 'var(--tr-text-muted)' }}>
              <IconComment size={16} />
              {fmt(commentCount)}
            </button>

            <TareeqTip label={isBookmarked ? (isRtl ? 'إزالة من المحفوظات' : 'Remove from saved') : (isRtl ? 'حفظ في المحفوظات' : 'Save to your collection')}>
              <button onClick={handleBookmarkClick} aria-label={isRtl ? 'حفظ' : 'Save'} className="flex items-center gap-1 text-xs font-semibold transition active:scale-90" style={{ color: isBookmarked ? 'var(--tr-gold)' : 'var(--tr-text-muted)' }}>
                <IconBookmark filled={isBookmarked} size={16} />
                {savedCount > 0 && <span>{fmt(savedCount)}</span>}
              </button>
            </TareeqTip>

            <div className="ms-auto flex items-center gap-2">
              <div className="relative">
                <button onClick={handleShare} className="flex items-center gap-1 text-xs font-semibold transition" style={{ color: 'var(--tr-text-muted)' }}>
                  <IconShare size={16} />
                </button>
              </div>
              {user && (
                <TareeqTip label={user?.id === post.userId ? (isRtl ? 'خيارات المنشور' : 'Post options') : (isRtl ? 'إبلاغ أو إلغاء المتابعة' : 'Report or unfollow')}>
                  <button onClick={e => { e.preventDefault(); e.stopPropagation(); setShowOptions(true); }} aria-label={isRtl ? 'خيارات' : 'Options'} className="flex items-center gap-1 text-xs font-semibold transition active:scale-90" style={{ color: 'var(--tr-text-muted)' }}>
                    <svg width={16} height={16} fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
                  </button>
                </TareeqTip>
              )}
            </div>
          </div>

          {commentForm}
        </article>

        {showGate && <TareeqLoginGate onClose={() => setShowGate(false)} />}
{showShareMenu && <TareeqShareSheet post={{ id: post.id, title: post.title, content: post.content, imageUrl: post.imageUrl ?? post.thumbnailUrl ?? null, category: post.category, authorName: post.user?.name ?? post.authorName, authorAvatarUrl: post.user?.avatarUrl ?? null, authorGender: post.user?.tareeqGender ?? null, authorId: post.user?.id ?? post.userId ?? null }} isRtl={isRtl} onClose={() => setShowShareMenu(false)} />}
        {showBookmarkPicker && <BookmarkPicker isRtl={isRtl} folders={bmFolders} newFolderName={newFolderName} setNewFolderName={setNewFolderName} creatingFolder={creatingFolder} onSave={handleBookmarkSave} onCreate={handleCreateFolder} onClose={() => setShowBookmarkPicker(false)} />}
        {galleryZoom !== null && (
          <TareeqImageViewer images={allImages} startIndex={galleryZoom} alt={post.imageAlt} isRtl={isRtl} onClose={() => setGalleryZoom(null)} />
        )}
        {showOptions && <OptionsSheet isRtl={isRtl} postId={post.id} postUserId={post.userId ?? ''} isOwn={user?.id === post.userId} canEdit={canEditPost(post.createdAt, user as { id: string; role?: string | null } | null, post.userId)} onReport={() => setShowReport(true)} onDeleted={() => { setShowOptions(false); onDeleted?.(post.id); }} onFeedRemove={onFeedRemove} onClose={() => setShowOptions(false)} />}
        {showReport && <ReportModal targetType="post" targetId={post.id} isRtl={isRtl} onClose={() => setShowReport(false)} />}
        {showReactors && <ReactorsModal postId={post.id} isRtl={isRtl} onClose={() => setShowReactors(false)} />}
      </>
    );
  }

  /* ── IMAGE CARD (single responsive article) ────────────────────── */
  if (hasImage) {
    return (
      <>
        <article
          className="relative overflow-hidden rounded-[24px] lg:rounded-[14px]"
          style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-subtle)', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}
          aria-label={post.title || post.content.slice(0, 80)}
        >
          <DesktopAuthorHeader />

          {/* Image container: portrait on mobile, landscape on desktop */}
          <div className="relative aspect-[3/4] lg:aspect-auto lg:h-[320px] overflow-hidden">
            {/* Inner clip — keeps image + overlays within bounds without clipping side icons */}
            <div className="absolute inset-0 overflow-hidden">
              {/* Blurred letterbox bg — same image blurred + dimmed to fill empty space */}
              <img src={post.imageUrl!} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-110 pointer-events-none select-none" style={{ filter: 'blur(18px) brightness(0.45)' }} />
              <Link href={`/tareeq/${post.id}`} className="relative block w-full h-full" onClick={handlePostLinkClick}>
                <img src={post.imageUrl!} alt="" className="w-full h-full object-contain" loading="eager" referrerPolicy="no-referrer" />
                {/* Mobile gradient — bottom-heavy overlay */}
                <div className="absolute inset-0 lg:hidden" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.35) 40%, rgba(0,0,0,0.05) 70%, transparent 100%)' }} />
                {/* Desktop gradient — subtle top-to-bottom */}
                <div className="absolute inset-0 hidden lg:block" style={{ background: 'linear-gradient(to bottom, transparent 55%, rgba(0,0,0,0.10) 100%)', pointerEvents: 'none' }} />
              </Link>

              {/* Category badge — mobile: left side (end-4), desktop: left side (start-4) */}
              {catLabel && (
                <div className="absolute top-4 end-4 z-10 pointer-events-none lg:hidden">
                  <span className="lg:hidden text-[11px] font-bold px-3 py-1 rounded-full text-white" style={{ background: 'rgba(0,0,0,0.40)', backdropFilter: 'blur(8px)', border: `1px solid ${accentHex}70` }}>
                    {catIcon} {catLabel}
                  </span>
                </div>
              )}

              {/* ── MOBILE ONLY: bottom text overlay (no author — moved to right column) ── */}
              {(post.title || snippet) && (
                <div className="absolute bottom-0 inset-x-0 z-10 px-4 pb-4 pt-2 pointer-events-none lg:hidden">
                  <p className="text-white/90 text-xs leading-relaxed line-clamp-2" style={{ paddingRight: 72, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                    {post.title ? <strong>{post.title} — </strong> : null}{snippet}
                  </p>
                </div>
              )}

              {/* ── MOBILE ONLY: comment input overlay ── */}
              {showCommentInput && (
                <div className="absolute bottom-0 inset-x-0 z-20 px-4 pb-4 pt-3 lg:hidden" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(12px)' }}>
                  {/* Comments list — this overlay used to be a bare input with no way to
                      read existing comments or see one you'd just posted; inlineComments
                      was already being fetched (below) and updated on submit, just never
                      rendered here (unlike the gallery/text cards' commentForm). */}
                  {(inlineCommentsLoading || inlineComments.length > 0) && (
                    <div className="max-h-32 overflow-y-auto mb-2 flex flex-col gap-2.5 pe-1" onClick={e => e.stopPropagation()}>
                      {inlineCommentsLoading ? (
                        <p className="text-white/60 text-[11px] text-center py-1">...</p>
                      ) : (
                        inlineComments.map(c => (
                          <div key={c.id} className="flex gap-2">
                            <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 text-white" style={{ background: 'rgba(255,255,255,0.2)' }}>
                              {(c.user?.name ?? '?').charAt(0)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-white text-[11px] font-semibold">{c.user?.name ?? (isRtl ? 'مجهول' : 'Anonymous')}</p>
                              <p className="text-white/85 text-[11px] leading-relaxed" style={{ wordBreak: 'break-word' }}>{renderRichText(displayMentions(c.content))}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                  {commentError && (
                    <p className="text-[11px] font-semibold mb-1.5" style={{ color: '#fca5a5' }}>{commentError}</p>
                  )}
                  <form onSubmit={handleComment} onClick={e => e.stopPropagation()} className="flex gap-2 items-center">
                    <input ref={commentInputRef} value={commentText} onChange={e => { setCommentText(e.target.value); if (commentError) setCommentError(null); }} onKeyDown={e => { if (e.key === 'Escape') setShowCommentInput(false); }} placeholder={isRtl ? 'أضف تعليقاً...' : 'Add a comment...'} maxLength={500} className="flex-1 rounded-full px-4 py-2 text-xs text-white outline-none" style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.3)' }} />
                    <button type="submit" disabled={submitting || commentText.trim().length < 2} className="px-4 py-2 rounded-full text-xs font-bold text-white disabled:opacity-40 transition shrink-0" style={{ background: 'var(--tr-gold)' }}>
                      {submitting ? '...' : (isRtl ? 'إرسال' : 'Send')}
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* ── MOBILE ONLY: right column — author at top, then action buttons ── */}
            <div className="absolute right-3 top-3 z-10 flex flex-col items-center gap-3 lg:hidden">

              {/* Author */}
              <Link href={post.userId ? `/tareeq/u/${post.userId}` : '#'} onClick={e => e.stopPropagation()} className="flex flex-col items-center gap-0.5">
                {post.user?.avatarUrl
                  ? <TareeqAvatarImg src={post.user.avatarUrl} ownerGender={post.user.tareeqGender} ownerId={post.user.id} name={post.authorName} className="w-10 h-10 rounded-full object-cover shrink-0" style={{ border: '2px solid rgba(255,255,255,0.5)' }} />
                  : <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-black shrink-0" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: '2px solid rgba(255,255,255,0.4)', backdropFilter: 'blur(8px)' }}>{post.authorName.charAt(0)}</div>
                }
                <p className="text-white text-[9px] font-bold text-center leading-tight mt-0.5" style={{ maxWidth: 52, textShadow: '0 1px 3px rgba(0,0,0,0.8)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{post.authorName}</p>
                <p className="text-white/60 text-[10px] text-center" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.6)', opacity: 0.72 }}>{timeAgo(post.createdAt, isRtl)}</p>
              </Link>

              {/* Reaction */}
              <div className="relative flex flex-col items-center gap-1">
                <button onClick={handleReactionAreaClick} aria-label={isRtl ? 'تفاعل' : 'React'} className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: currentReaction ? `${reactionConfig?.color ?? '#f59e0b'}30` : 'rgba(255,255,255,0.20)', backdropFilter: 'blur(10px)', border: currentReaction ? `1.5px solid ${reactionConfig?.color ?? '#f59e0b'}80` : '1.5px solid rgba(255,255,255,0.25)', fontSize: currentReaction ? 22 : 18 }}>
                    {currentReaction ? reactionEmoji(currentReaction) : <svg width={20} height={20} viewBox="0 0 24 24" fill="rgba(255,255,255,0.85)"><path d="M12 3l1.2 4.8L18 6.8l-3.6 3.6 1.2 5.4-3.6-2.4-3.6 2.4 1.2-5.4L6 6.8l4.8 1.2z" /></svg>}
                  </div>
                  <span className="text-white text-[10px] font-bold" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>{fmt(likeCount)}</span>
                </button>
                {showPicker && (
                  <div style={{ position: 'absolute', right: 'calc(100% + 10px)', top: 0, zIndex: 20 }} onClick={e => e.stopPropagation()}>
                    <TareeqReactionPicker currentReaction={currentReaction} onReact={(t) => handleReact(t)} onClose={() => setShowPicker(false)} isRtl={isRtl} dark />
                  </div>
                )}
              </div>

              {/* Share */}
              <div className="relative flex flex-col items-center gap-1">
                <button onClick={handleShare} aria-label={isRtl ? 'مشاركة' : 'Share'} className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.20)', backdropFilter: 'blur(10px)' }}>
                    <IconShare size={20} />
                  </div>
                  <span className="text-white text-[10px] font-bold" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>{isRtl ? 'شارك' : 'Share'}</span>
                </button>
              </div>

              {/* Comment */}
              <button onClick={handleCommentToggle} aria-label={isRtl ? 'تعليق' : 'Comment'} className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
                <div className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: showCommentInput ? 'rgba(255,92,56,0.7)' : 'rgba(255,255,255,0.20)', backdropFilter: 'blur(10px)' }}>
                  <IconComment size={20} />
                </div>
                <span className="text-white text-[10px] font-bold" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>{fmt(commentCount)}</span>
              </button>

              {/* Bookmark */}
              <button onClick={handleBookmarkClick} aria-label={isRtl ? 'حفظ' : 'Save'} className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
                <div className="w-11 h-11 rounded-full flex items-center justify-center transition" style={{ background: isBookmarked ? 'rgba(212,168,83,0.35)' : 'rgba(255,255,255,0.20)', backdropFilter: 'blur(10px)', border: isBookmarked ? '1.5px solid rgba(212,168,83,0.6)' : 'none', color: isBookmarked ? '#d4a853' : '#fff' }}>
                  <IconBookmark filled={isBookmarked} size={20} />
                </div>
                <span className="text-[10px] font-bold" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)', color: isBookmarked ? '#d4a853' : '#fff' }}>{savedCount > 0 ? fmt(savedCount) : (isRtl ? 'حفظ' : 'Save')}</span>
              </button>

              {/* Options */}
              {user && (
                <button onClick={e => { e.preventDefault(); e.stopPropagation(); setShowOptions(true); }} aria-label={isRtl ? 'خيارات' : 'Options'} className="flex flex-col items-center gap-1 active:scale-90 transition-transform">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(10px)', color: 'rgba(255,255,255,0.85)' }}>
                    <svg width={20} height={20} fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
                  </div>
                  <span className="text-[10px] font-bold" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)', color: 'rgba(255,255,255,0.80)' }}>{isRtl ? 'خيارات' : 'More'}</span>
                </button>
              )}
            </div>
          </div>{/* close image container */}

          {/* ── DESKTOP ONLY: caption + actions (the author is above the picture) ── */}
          <div className="hidden lg:block">
            <div className="px-4 pt-3 pb-2">
              <Link href={`/tareeq/${post.id}`} className="block" onClick={handlePostLinkClick}>
                {post.title && <h3 className="font-extrabold text-sm leading-snug mb-1.5 hover:underline" style={{ color: 'var(--tr-text-primary)' }}>{post.title}</h3>}
                {snippet && <p className="text-sm leading-relaxed line-clamp-3" style={{ color: 'var(--tr-text-secondary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{snippet}</p>}
              </Link>
            </div>
            <SocialSummary />
            <DesktopActionBar />
            {commentForm}
          </div>

          {/* Social summary - mobile only (desktop version is inside the hidden lg:block above) */}
          <div className="lg:hidden">
            <SocialSummary />
          </div>
        </article>

        {showGate && <TareeqLoginGate onClose={() => setShowGate(false)} />}
{showShareMenu && <TareeqShareSheet post={{ id: post.id, title: post.title, content: post.content, imageUrl: post.imageUrl ?? post.thumbnailUrl ?? null, category: post.category, authorName: post.user?.name ?? post.authorName, authorAvatarUrl: post.user?.avatarUrl ?? null, authorGender: post.user?.tareeqGender ?? null, authorId: post.user?.id ?? post.userId ?? null }} isRtl={isRtl} onClose={() => setShowShareMenu(false)} />}
        {showBookmarkPicker && <BookmarkPicker isRtl={isRtl} folders={bmFolders} newFolderName={newFolderName} setNewFolderName={setNewFolderName} creatingFolder={creatingFolder} onSave={handleBookmarkSave} onCreate={handleCreateFolder} onClose={() => setShowBookmarkPicker(false)} />}
        {showOptions && <OptionsSheet isRtl={isRtl} postId={post.id} postUserId={post.userId ?? ''} isOwn={user?.id === post.userId} canEdit={canEditPost(post.createdAt, user as { id: string; role?: string | null } | null, post.userId)} onReport={() => setShowReport(true)} onDeleted={() => { setShowOptions(false); onDeleted?.(post.id); }} onFeedRemove={onFeedRemove} onClose={() => setShowOptions(false)} />}
        {showReport && <ReportModal targetType="post" targetId={post.id} isRtl={isRtl} onClose={() => setShowReport(false)} />}
        {showReactors && <ReactorsModal postId={post.id} isRtl={isRtl} onClose={() => setShowReactors(false)} />}
      </>
    );
  }

  /* ── TEXT CARD ──────────────────────────────────────────────────── */
  const isLong = post.content.length > SNIPPET_LEN || post.content.split('\n').length > 4;
  const hasLibraryMedia = !!post.media?.isPublished;
  const titleIsMediaTitle = hasLibraryMedia && !post.videoUrl && !hasImage && !!post.title
    && [post.media?.title, post.media?.titleEn].some(t => !!t && t.trim() === post.title!.trim());
  const isTextOnly = !post.imageUrl && !post.videoUrl && !hasLibraryMedia;

  return (
    <>
      <article
        className="overflow-hidden"
        style={{
          borderRadius: 14,
          background: isTextOnly
            ? 'linear-gradient(135deg, rgba(251,191,36,0.13) 0%, rgba(236,72,153,0.09) 60%, rgba(251,191,36,0.07) 100%)'
            : 'var(--tr-surface)',
          border: isTextOnly
            ? '1px solid rgba(251,191,36,0.22)'
            : '1px solid var(--tr-border-subtle)',
          boxShadow: isTextOnly
            ? '0 1px 8px rgba(251,191,36,0.08), 0 1px 4px rgba(0,0,0,0.04)'
            : '0 1px 4px rgba(0,0,0,0.05)',
        }}
        aria-label={post.title || post.content.slice(0, 80)}
      >
        {/* Category accent top bar */}
        {catKey && (
          <div style={{ height: 3, background: `linear-gradient(90deg, ${accentHex}, ${accentHex}40)`, borderRadius: '14px 14px 0 0' }} />
        )}

        {/* Author row — outside post link to avoid nested <a> tags */}
        <div className="px-4 pt-5 pb-0">
          <div className="flex items-center gap-3 mb-3.5">
            {post.userId
              ? <Link href={`/tareeq/u/${post.userId}`} className="shrink-0" onClick={e => e.stopPropagation()}>
                  {post.user?.avatarUrl
                    ? <TareeqAvatarImg src={post.user.avatarUrl} ownerGender={post.user.tareeqGender} ownerId={post.user.id} name={post.authorName} className="w-11 h-11 rounded-full object-cover" style={{ border: '2px solid var(--tr-gold)' }} />
                    : <div className="w-11 h-11 rounded-full flex items-center justify-center text-base font-black" style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)', border: '2px solid var(--tr-gold)' }}>{post.authorName.charAt(0)}</div>
                  }
                </Link>
              : (post.user?.avatarUrl
                  ? <TareeqAvatarImg src={post.user.avatarUrl} ownerGender={post.user.tareeqGender} ownerId={post.user.id} name={post.authorName} className="w-11 h-11 rounded-full object-cover shrink-0" style={{ border: '2px solid var(--tr-gold)' }} />
                  : <div className="w-11 h-11 rounded-full flex items-center justify-center text-base font-black shrink-0" style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)', border: '2px solid var(--tr-gold)' }}>{post.authorName.charAt(0)}</div>
                )
            }
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                {post.userId
                  ? <Link href={`/tareeq/u/${post.userId}`} className="text-[15px] font-semibold truncate hover:underline" style={{ color: 'var(--tr-text-primary)' }}>{post.authorName}</Link>
                  : <p className="text-[15px] font-semibold truncate" style={{ color: 'var(--tr-text-primary)' }}>{post.authorName}</p>
                }
                <TareeqVerifiedMark userId={post.userId} />
                {isOfficial && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0" style={{ background: 'rgba(59,130,246,0.13)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.28)' }}>
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.491 4.491 0 01-3.497-1.307 4.491 4.491 0 01-1.307-3.497A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd"/></svg>
                    {isRtl ? 'رسمي' : 'Official'}
                  </span>
                )}
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--tr-text-muted)' }}>{timeAgo(post.createdAt, isRtl)}</p>
            </div>
            {catLabel && (
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0" style={{ color: accentHex, background: `${accentHex}14`, border: `1px solid ${accentHex}30` }}>
                {catIcon} {catLabel}
              </span>
            )}
          </div>
        </div>

        {/* Post content — separate link so no nested anchors */}
        <Link href={`/tareeq/${post.id}`} className="block px-4 pb-3.5" onClick={handlePostLinkClick}>
          {/* A library item's post is titled with the item, and the player below prints that
              title on its cover — once is enough. */}
          {post.title && !titleIsMediaTitle && (
            <h3 className="font-extrabold text-[15px] leading-snug mb-2" style={{ color: 'var(--tr-text-primary)' }}>{post.title}</h3>
          )}

          <p
            className="text-[15px] leading-relaxed"
            style={{
              color: 'var(--tr-text-secondary)',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              ...(isLong && !textExpanded ? { display: '-webkit-box', WebkitBoxOrient: 'vertical' as const, WebkitLineClamp: 5, overflow: 'hidden' } : {}),
            }}
          >
            {renderRichText(textExpanded ? post.content : snippet)}
          </p>
          {isLong && !textExpanded && (
            <button onClick={e => { e.preventDefault(); e.stopPropagation(); setTextExpanded(true); }} className="text-sm font-bold mt-2 transition flex items-center gap-1" style={{ color: 'var(--tr-gold)' }}>
              {isRtl ? '...المزيد' : 'Read more'}
              <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <path d={isRtl ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6'} />
              </svg>
            </button>
          )}

          {/* Tags.
              The composer has always accepted up to ten of these and the API has always
              stored them, and until now nothing rendered them anywhere — so every tag a
              user had ever written was invisible, and writing one did nothing. They are
              links, because a tag that isn't a way to find more is just decoration.
              Outside the post <Link>: an <a> inside an <a> is invalid and the browser
              breaks the outer one. */}
          {Array.isArray(post.tags) && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3" onClick={e => e.stopPropagation()}>
              {post.tags.slice(0, 10).map(tag => (
                <Link
                  key={tag}
                  href={`/tareeq/tag/${encodeURIComponent(tag)}`}
                  className="text-[11px] font-bold px-2 py-1 rounded-full transition"
                  style={{
                    background: 'var(--tr-overlay)',
                    color: 'var(--tr-text-secondary)',
                    border: '1px solid var(--tr-border-subtle)',
                    textDecoration: 'none',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--tr-gold)'; (e.currentTarget as HTMLElement).style.borderColor = 'var(--tr-gold-dim)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--tr-text-secondary)'; (e.currentTarget as HTMLElement).style.borderColor = 'var(--tr-border-subtle)'; }}
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}

          {/* Video embeds — auto-detected from content (YouTube → TikTok → Vimeo → Facebook) — skip if post has its own uploaded video */}
          {!post.videoUrl && (() => {
            const embedStyle: React.CSSProperties = { aspectRatio: '16/9', border: '1px solid var(--tr-border-soft)' };
            const iframeProps = { className: 'w-full h-full', allowFullScreen: true as const, loading: 'lazy' as const, style: { border: 'none', display: 'block' } };

            const ytId = extractYouTubeId(post.content);
            if (ytId) return (
              <div className="mt-3 rounded-2xl overflow-hidden" style={embedStyle} onClick={e => e.stopPropagation()}>
                <iframe src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" {...iframeProps} />
              </div>
            );

            const ttId = extractTikTokId(post.content);
            if (ttId) return (
              <div className="mt-3 rounded-2xl overflow-hidden" style={{ ...embedStyle, aspectRatio: '9/16', maxHeight: 560 }} onClick={e => e.stopPropagation()}>
                <iframe src={`https://www.tiktok.com/embed/v2/${ttId}`} allow="autoplay" {...iframeProps} />
              </div>
            );

            const vimeoId = extractVimeoId(post.content);
            if (vimeoId) return (
              <div className="mt-3 rounded-2xl overflow-hidden" style={embedStyle} onClick={e => e.stopPropagation()}>
                <iframe src={`https://player.vimeo.com/video/${vimeoId}?badge=0&autopause=0`} allow="autoplay; fullscreen; picture-in-picture" {...iframeProps} />
              </div>
            );

            const fbUrl = extractFacebookVideoUrl(post.content);
            if (fbUrl) return <FacebookVideoEmbed url={fbUrl} isRtl={isRtl} />;

            return null;
          })()}


          {/* Link preview — shown only when no image/video and no video embed detected */}
          {!post.sharedFromId && isTextOnly && !extractYouTubeId(post.content) && !extractTikTokId(post.content) && !extractVimeoId(post.content) && !extractFacebookVideoUrl(post.content) && (() => {
            const firstUrl = extractFirstNonVideoUrl(post.content);
            if (!firstUrl) return null;
            // A link to a FILE has no og: tags to scrape, so the generic card would draw
            // nothing. Show the file.
            const kind = classifyLinkMedia(firstUrl);
            if (kind === 'audio') return <AudioLinkCard url={firstUrl} isRtl={isRtl} />;
            if (kind === 'image') return <ImageLinkCard url={firstUrl} />;
            return <LinkPreviewCard url={firstUrl} isRtl={isRtl} />;
          })()}

          {post.videoUrl && !hasImage && (
            <div className="mt-3 rounded-2xl overflow-hidden" style={{ border: '1px solid var(--tr-border-soft)' }} onClick={e => e.stopPropagation()}>
              <TareeqVideo
                src={post.videoUrl}
                // The author's cover frame, so the card shows a still instead of a black
                // rectangle before playback. It was being collected and thrown away.
                poster={post.thumbnailUrl ?? undefined}
                controls
                preload="metadata"
                playsInline
                style={{ width: '100%', maxHeight: 480, display: 'block', background: '#000', borderRadius: 16 }}
              />
            </div>
          )}

          {/* Series + postUpdate badges */}
          {(post.seriesTitle || post.postUpdate) && (
            <div className="flex items-center gap-2 mt-2.5 flex-wrap">
              {post.seriesTitle && (
                <span className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: 'rgba(212,168,83,0.10)', color: 'var(--tr-gold)', border: '1px solid rgba(212,168,83,0.22)' }}>
                  <svg width={10} height={10} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" /></svg>
                  {post.seriesTitle}{post.seriesOrder != null && ` (${post.seriesOrder})`}
                </span>
              )}
              {post.postUpdate && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: 'var(--tr-gold)', color: '#0a0d06' }}>
                  تحديث ★
                </span>
              )}
            </div>
          )}
        </Link>

        {/* The shared original, under its own author — OUTSIDE the post <Link>, because the
            original is a link of its own and an <a> inside an <a> is re-parented by the
            browser, which made every share in the feed fail to hydrate. */}
        {post.sharedFromId && (
          <div className="px-4 pb-3.5 -mt-1.5">
            <SharedOriginalCard original={post.sharedFrom ?? null} isRtl={isRtl} />
          </div>
        )}

        {/* A media-library item: plays here, opens in the library. OUTSIDE the post <Link>:
            its player and its own links inside an <a> are invalid nesting, and the browser
            re-parents them — the page then fails to hydrate. */}
        {hasLibraryMedia && !post.videoUrl && !hasImage && (
          <div className="px-4 pb-3.5 -mt-1.5">
            <TareeqMediaCard media={post.media} isRtl={isRtl} />
          </div>
        )}

        {/* Social summary - all screens */}
        <SocialSummary />

        {/* Desktop action bar */}
        <div className="hidden lg:block">
          <DesktopActionBar />
        </div>

        {/* Mobile action bar */}
        <div className="lg:hidden px-4 pb-4 pt-3 flex items-center gap-4 relative" style={{ borderTop: '1px solid var(--tr-border-subtle)' }}>
          <div className="relative flex items-center gap-2">
            <button onClick={handleReactionAreaClick} aria-label={isRtl ? 'تفاعل' : 'React'} className="flex items-center gap-1.5 active:scale-90 transition-transform">
              <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: currentReaction ? `${reactionConfig?.color ?? '#f59e0b'}18` : 'var(--tr-overlay)', border: `1.5px solid ${currentReaction ? (reactionConfig?.color ?? '#f59e0b') + '50' : 'var(--tr-border-soft)'}`, fontSize: currentReaction ? 18 : 15 }}>
                {currentReaction ? reactionEmoji(currentReaction) : <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor" style={{ color: 'var(--tr-text-muted)' }}><path d="M12 3l1.2 4.8L18 6.8l-3.6 3.6 1.2 5.4-3.6-2.4-3.6 2.4 1.2-5.4L6 6.8l4.8 1.2z" /></svg>}
              </div>
              <span className="text-sm font-semibold" style={{ color: currentReaction ? (reactionConfig?.color ?? '#f59e0b') : 'var(--tr-text-muted)' }}>{fmt(likeCount)}</span>
            </button>
            {showPicker && (
              <TareeqReactionPicker currentReaction={currentReaction} onReact={(t) => handleReact(t)} onClose={() => setShowPicker(false)} isRtl={isRtl} />
            )}
          </div>

          <button onClick={handleCommentToggle} className="flex items-center gap-1.5 text-sm font-semibold transition" style={{ color: showCommentInput ? 'var(--tr-gold)' : 'var(--tr-text-muted)' }}>
            <IconComment size={18} />
            {fmt(commentCount)}
          </button>

          <TareeqTip label={isBookmarked ? (isRtl ? 'إزالة من المحفوظات' : 'Remove from saved') : (isRtl ? 'حفظ في المحفوظات' : 'Save to your collection')}><button onClick={handleBookmarkClick} aria-label={isRtl ? 'حفظ' : 'Save'} className="flex items-center gap-1 text-sm font-semibold transition active:scale-90" style={{ color: isBookmarked ? 'var(--tr-gold)' : 'var(--tr-text-muted)' }}>
            <IconBookmark filled={isBookmarked} size={18} />
            {savedCount > 0 && <span>{fmt(savedCount)}</span>}
          </button></TareeqTip>

          <div className="ms-auto flex items-center gap-2">
            <div className="relative">
              <button onClick={handleShare} className="flex items-center gap-1 text-sm font-semibold transition" style={{ color: 'var(--tr-text-muted)' }}>
                <IconShare size={18} />
              </button>
            </div>

            {user && (
              <TareeqTip label={user?.id === post.userId ? (isRtl ? 'خيارات المنشور' : 'Post options') : (isRtl ? 'إبلاغ أو إلغاء المتابعة' : 'Report or unfollow')}>
              <button
                onClick={e => { e.preventDefault(); e.stopPropagation(); setShowOptions(true); }}
                aria-label={isRtl ? 'خيارات' : 'Options'}
                className="flex items-center gap-1 text-xs font-semibold transition active:scale-90"
                style={{ color: 'var(--tr-text-muted)' }}
              >
                <svg width={16} height={16} fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
              </button>
              </TareeqTip>
            )}
          </div>
        </div>

        {commentForm}
      </article>

      {showGate && <TareeqLoginGate onClose={() => setShowGate(false)} />}
{showShareMenu && <TareeqShareSheet post={{ id: post.id, title: post.title, content: post.content, imageUrl: post.imageUrl ?? post.thumbnailUrl ?? null, category: post.category, authorName: post.user?.name ?? post.authorName, authorAvatarUrl: post.user?.avatarUrl ?? null, authorGender: post.user?.tareeqGender ?? null, authorId: post.user?.id ?? post.userId ?? null }} isRtl={isRtl} onClose={() => setShowShareMenu(false)} />}
      {showBookmarkPicker && <BookmarkPicker isRtl={isRtl} folders={bmFolders} newFolderName={newFolderName} setNewFolderName={setNewFolderName} creatingFolder={creatingFolder} onSave={handleBookmarkSave} onCreate={handleCreateFolder} onClose={() => setShowBookmarkPicker(false)} />}
      {showOptions && <OptionsSheet isRtl={isRtl} postId={post.id} postUserId={post.userId ?? ''} isOwn={user?.id === post.userId} canEdit={canEditPost(post.createdAt, user as { id: string; role?: string | null } | null, post.userId)} onReport={() => setShowReport(true)} onDeleted={() => { setShowOptions(false); onDeleted?.(post.id); }} onFeedRemove={onFeedRemove} onClose={() => setShowOptions(false)} />}
      {showReport && <ReportModal targetType="post" targetId={post.id} isRtl={isRtl} onClose={() => setShowReport(false)} />}
      {showReactors && <ReactorsModal postId={post.id} isRtl={isRtl} onClose={() => setShowReactors(false)} />}
    </>
  );
}

/* ── Reactors modal — who reacted and with what ─────────────────── */
function ReactorsModal({ postId, isRtl, onClose }: { postId: string; isRtl: boolean; onClose: () => void }) {
  const [reactors, setReactors] = useState<{ type: string; user: { id: string; name: string; avatarUrl?: string | null; tareeqGender?: string | null } }[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('');

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/tareeq/${postId}/react?users=1`, { signal: ctrl.signal, credentials: 'include' })
      .then(r => r.json())
      .then(d => setReactors(d.reactions ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [postId]);

  const filtered = filter ? reactors.filter(r => r.type === filter) : reactors;
  const typeGroups = Array.from(new Set(reactors.map(r => r.type)));

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.55)' }} />
      <div
        className="relative w-full max-w-sm mx-auto rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col"
        style={{ background: 'var(--tr-surface)', maxHeight: '75dvh', zIndex: 1 }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between shrink-0" style={{ borderBottom: '1px solid var(--tr-border-subtle)' }}>
          <p className="font-black text-[15px]" style={{ color: 'var(--tr-text-primary)' }}>
            {isRtl ? 'التفاعلات' : 'Reactions'}
          </p>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full" style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-muted)' }}>
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        {/* Filter tabs */}
        {typeGroups.length > 1 && (
          <div className="px-4 pt-2 pb-1 flex gap-2 overflow-x-auto shrink-0" style={{ scrollbarWidth: 'none' }}>
            <button
              onClick={() => setFilter('')}
              className="text-xs font-bold px-3 py-1 rounded-full shrink-0 transition"
              style={!filter ? { background: 'var(--tr-gold)', color: '#fff' } : { background: 'var(--tr-overlay)', color: 'var(--tr-text-secondary)' }}
            >
              {isRtl ? 'الكل' : 'All'} ({reactors.length})
            </button>
            {typeGroups.map(t => {
              const r = REACTIONS.find(x => x.type === t);
              return (
                <button key={t}
                  onClick={() => setFilter(t)}
                  className="text-xs font-bold px-3 py-1 rounded-full shrink-0 transition"
                  style={filter === t ? { background: r?.color ?? 'var(--tr-gold)', color: '#fff' } : { background: 'var(--tr-overlay)', color: 'var(--tr-text-secondary)' }}
                >
                  {r?.emoji} {reactors.filter(x => x.type === t).length}
                </button>
              );
            })}
          </div>
        )}
        {/* List */}
        <div className="overflow-y-auto flex-1 px-4 py-2">
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--tr-border-soft)', borderTopColor: 'var(--tr-gold)' }} />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center py-10 text-sm" style={{ color: 'var(--tr-text-muted)' }}>{isRtl ? 'لا تفاعلات بعد' : 'No reactions yet'}</p>
          ) : (
            filtered.map((r) => {
              const rc = REACTIONS.find(x => x.type === r.type);
              return (
                <Link key={r.user.id} href={`/tareeq/u/${r.user.id}`} onClick={onClose} className="flex items-center gap-3 py-2.5 transition hover:bg-[var(--tr-overlay)] rounded-xl px-1 -mx-1" style={{ borderBottom: '1px solid var(--tr-border-subtle)', textDecoration: 'none' }}>
                  {r.user.avatarUrl ? (
                    <TareeqAvatarImg src={r.user.avatarUrl} name={r.user.name} ownerGender={r.user.tareeqGender} ownerId={r.user.id} className="w-9 h-9 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-full flex items-center justify-center font-black text-sm shrink-0" style={{ background: 'var(--tr-gold-glow)', color: 'var(--tr-gold)' }}>
                      {r.user.name?.charAt(0) ?? '?'}
                    </div>
                  )}
                  <p className="flex-1 text-sm font-semibold" style={{ color: 'var(--tr-text-primary)' }}>{r.user.name}</p>
                  <span className="text-lg shrink-0">{rc?.emoji ?? '⭐'}</span>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Options sheet ────────────────────────────────────────────────── */
/**
 * Mirrors the PUT route: 24 hours for the author, no limit for an admin. Offering "Edit"
 * past that opened the post page and silently did nothing.
 */
function canEditPost(createdAt: string, user: { id: string; role?: string | null } | null | undefined, postUserId: string | null | undefined): boolean {
  if (!user || !postUserId || user.id !== postUserId) return false;
  if (user.role === 'admin') return true;
  return Date.now() - new Date(createdAt).getTime() < 24 * 60 * 60 * 1000;
}

function OptionsSheet({ isRtl, postId, postUserId, isOwn, canEdit, onReport, onDeleted, onFeedRemove, onClose }: {
  isRtl: boolean;
  postId: string;
  postUserId: string;
  isOwn: boolean;
  canEdit: boolean;
  onReport: () => void;
  onDeleted: () => void;
  onFeedRemove?: (sel: FeedRemoveSelector) => void;
  onClose: () => void;
}) {
  const [done, setDone] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [muting, setMuting] = useState(false);
  const [hiding, setHiding] = useState(false);
  /** The follow endpoint TOGGLES: a second tap while the first is in flight re-follows. */
  const [unfollowing, setUnfollowing] = useState(false);
  /**
   * Whether the viewer follows this author, read when the sheet opens. The sheet used to
   * show «إلغاء المتابعة» to everyone and only find out on tap — so for most posts the
   * button's one effect was the message «أنت لا تتابع هذا الشخص».
   */
  const [isFollowing, setIsFollowing] = useState<boolean | null>(null);
  useEffect(() => {
    if (isOwn || !postUserId) return;
    let cancelled = false;
    fetch(`/api/tareeq/follow/${postUserId}`, { credentials: 'include' })
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (!cancelled && d) setIsFollowing(!!d.isFollowing); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isOwn, postUserId]);

  /** Pending close, so «تراجع» can cancel it. */
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Offered for a few seconds after hiding a post — the only way back from a hide. */
  const [undoHide, setUndoHide] = useState(false);
  /** The removal waiting on the timer — applied at once if the sheet is closed early. */
  const pendingRemovalRef = useRef<FeedRemoveSelector | null>(null);
  const onFeedRemoveRef = useRef(onFeedRemove);
  onFeedRemoveRef.current = onFeedRemove;
  useEffect(() => () => {
    if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    // Tapping outside closes the sheet before the timer fires. The action already
    // happened on the server, so the cards must still leave the feed.
    if (pendingRemovalRef.current) onFeedRemoveRef.current?.(pendingRemovalRef.current);
  }, []);

  /** Close after a message, THEN take the cards away, so the reader sees what happened. */
  function finish(message: string, sel?: FeedRemoveSelector, ms = 1500) {
    setDone(message);
    if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    pendingRemovalRef.current = sel ?? null;
    finishTimerRef.current = setTimeout(() => {
      finishTimerRef.current = null;
      const pending = pendingRemovalRef.current;
      pendingRemovalRef.current = null;
      onClose();
      if (pending) onFeedRemove?.(pending);
    }, ms);
  }

  async function handleUndoHide() {
    if (finishTimerRef.current) { clearTimeout(finishTimerRef.current); finishTimerRef.current = null; }
    pendingRemovalRef.current = null;
    setUndoHide(false);
    const res = await fetch(`/api/tareeq/hide-post/${postId}`, { method: 'DELETE', credentials: 'include' }).catch(() => null);
    finish(res?.ok ? (isRtl ? 'أُعيد المنشور' : 'Post restored') : (isRtl ? 'تعذّر التراجع' : 'Could not undo'), undefined, 1100);
  }

  async function handleHidePost() {
    setHiding(true);
    try {
      const res = await fetch(`/api/tareeq/hide-post/${postId}`, { method: 'POST', credentials: 'include' });
      if (!res.ok) { finish(isRtl ? 'تعذّر الإخفاء، حاول مرة أخرى' : 'Could not hide — try again', undefined, 2000); return; }
      setUndoHide(true);
      finish(isRtl ? 'تم إخفاء المنشور من صفحتك' : 'Post hidden from your feed', { reason: 'hide', postId }, 3500);
    } catch {
      finish(isRtl ? 'لا يوجد اتصال' : 'No connection', undefined, 2000);
    } finally {
      setHiding(false);
    }
  }
  const [confirmDelete, setConfirmDelete] = useState(false);
  const router = useRouter();

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/tareeq/${postId}`, { method: 'DELETE', credentials: 'include' });
      if (res.ok) {
        onDeleted();
        return;
      }
    } catch { /* ignore */ }
    setDeleting(false);
    setConfirmDelete(false);
    setDone(isRtl ? 'حدث خطأ أثناء الحذف' : 'Failed to delete');
    setTimeout(onClose, 1800);
  }

  async function handleUnfollow() {
    if (unfollowing) return;
    setUnfollowing(true);
    try {
      // The endpoint TOGGLES. Re-check right before calling it, so a stale sheet can
      // never turn an intended unfollow into a follow.
      const check = await fetch(`/api/tareeq/follow/${postUserId}`, { credentials: 'include' });
      const data = await check.json();
      if (!data.isFollowing) {
        finish(isRtl ? 'أنت لا تتابع هذا الشخص' : 'You are not following this person');
        return;
      }
      const res = await fetch(`/api/tareeq/follow/${postUserId}`, { method: 'POST', credentials: 'include' });
      if (!res.ok) throw new Error('failed');
      // Say exactly what changed. Unfollowing does not hide anyone — their posts leave
      // «أتابع» and lose the ranking boost in «لك», and that is what the message says.
      finish(
        isRtl ? 'تم إلغاء المتابعة — لن تظهر منشوراته في «أتابع» وستقلّ في «لك»' : 'Unfollowed — gone from Following, less of them in For you',
        { reason: 'unfollow', authorId: postUserId },
        1800,
      );
    } catch {
      finish(isRtl ? 'حدث خطأ، حاول مجدداً' : 'Something went wrong');
    }
    // Deliberately never reset: the sheet closes after the message, and a button that
    // re-enables in the meantime is exactly the second tap this guards against.
  }

  /**
   * Mute this author.
   *
   * This button used to be a lie: it set the "done" message and called nothing at all, so
   * the user was told "you'll see less from this person" and then saw exactly as much.
   * `TareeqMute` now exists, so it does what it says.
   *
   * Mute, not block, is the right verb here: the post stays where it is, the author is
   * never told, and nothing is severed — only this viewer's feed changes.
   */
  async function handleNotInterested() {
    setMuting(true);
    try {
      const res = await fetch(`/api/tareeq/mute/${postUserId}`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        setDone(isRtl ? 'تعذّر الكتم، حاول مرة أخرى' : 'Could not mute — please try again');
        setTimeout(onClose, 2200);
        return;
      }
      // The cards go NOW. They used to stay on screen until the next reload, so the
      // promise «لن تظهر منشوراته» was broken in front of the reader's eyes.
      finish(isRtl ? 'تم الكتم. لن تظهر منشوراته في صفحتك' : 'Muted. Their posts will no longer appear in your feed', { reason: 'mute', authorId: postUserId }, 1500);
    } catch {
      setDone(isRtl ? 'لا يوجد اتصال' : 'No connection');
      setTimeout(onClose, 2200);
    } finally {
      setMuting(false);
    }
  }

  /* Shared row style */
  const row = 'w-full flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-black/5';

  return (
    <div
      /* Mobile: bottom-sheet — Desktop: centered small dropdown */
      className="fixed inset-0 z-[60] flex items-end md:items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(3px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm md:max-w-[280px]"
        style={{
          background: 'var(--tr-surface)',
          borderRadius: '20px 20px 0 0',
          borderTop: '1px solid var(--tr-border-subtle)',
          paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
        }}
        /* On desktop: full rounded corners */
        ref={el => {
          if (!el) return;
          if (window.innerWidth >= 768) {
            el.style.borderRadius = '16px';
            el.style.borderTop = '1px solid var(--tr-border-subtle)';
          }
        }}
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={e => e.stopPropagation()}
      >
        {/* Drag handle — mobile only */}
        <div className="md:hidden" style={{ width: 36, height: 4, borderRadius: 2, background: 'var(--tr-border-soft)', margin: '12px auto 8px' }} />

        {done ? (
          <div className="flex items-center justify-center gap-3 py-6 px-4 flex-wrap">
            <p className="text-sm font-semibold" style={{ color: 'var(--tr-text-primary)' }}>{done}</p>
            {undoHide && (
              <button
                onClick={handleUndoHide}
                className="text-sm font-bold px-3 py-1 rounded-full"
                style={{ color: 'var(--tr-gold)', background: 'var(--tr-gold-glow)', border: 'none', cursor: 'pointer' }}
              >
                {isRtl ? 'تراجع' : 'Undo'}
              </button>
            )}
          </div>
        ) : isOwn ? (
          /* ── Own post: delete only ── */
          <>
            <div className="px-5 py-3 hidden md:block" style={{ borderBottom: '1px solid var(--tr-border-subtle)' }}>
              <p className="text-xs font-bold" style={{ color: 'var(--tr-text-muted)' }}>{isRtl ? 'خيارات المنشور' : 'Post options'}</p>
            </div>
            {confirmDelete ? (
              /* ── Confirmation panel (replaces native confirm()) ── */
              <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--tr-border-subtle)' }}>
                <p className="text-sm font-semibold mb-4" style={{ color: 'var(--tr-text-primary)', textAlign: isRtl ? 'right' : 'left' }}>
                  {isRtl ? 'هل تريد حذف هذا المنشور نهائياً؟' : 'Delete this post permanently?'}
                </p>
                <div className="flex gap-3" dir={isRtl ? 'rtl' : 'ltr'}>
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold transition active:scale-95 disabled:opacity-50"
                    style={{ background: '#f43f5e', color: '#fff' }}
                  >
                    {deleting ? (isRtl ? 'جاري الحذف...' : 'Deleting...') : (isRtl ? 'نعم، احذف' : 'Yes, delete')}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition active:scale-95"
                    style={{ background: 'var(--tr-raised)', color: 'var(--tr-text-secondary)', border: '1px solid var(--tr-border-soft)' }}
                  >
                    {isRtl ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </div>
            ) : (
              <>
              {/* Edit. The tooltip on the ⋯ button has promised "تعديل أو حذف" all along,
                  and the sheet only ever offered delete — the only way to edit was a small
                  grey link on the post page that most people never found. The editor lives
                  on the post page; `?edit=1` opens it directly. */}
              {canEdit && (
              <button
                onClick={() => { onClose(); router.push(`/tareeq/${postId}?edit=1`); }}
                className={row}
                style={{ borderBottom: '1px solid var(--tr-border-subtle)', color: 'var(--tr-text-primary)' }}
              >
                <svg width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                </svg>
                <span className="font-semibold text-sm">{isRtl ? 'تعديل المنشور' : 'Edit post'}</span>
              </button>
              )}
              <button
                onClick={() => setConfirmDelete(true)}
                className={row}
                style={{ borderBottom: '1px solid var(--tr-border-subtle)', color: '#f43f5e' }}
              >
                <svg width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                <span className="font-semibold text-sm">{isRtl ? 'حذف المنشور' : 'Delete Post'}</span>
              </button>
              </>
            )}
            {!confirmDelete && (
              <button onClick={onClose} className="w-full py-4 text-center text-sm font-semibold" style={{ color: 'var(--tr-text-muted)' }}>
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
            )}
          </>
        ) : (
          /* ── Other's post: report / not interested / unfollow ── */
          <>
            <div className="px-5 py-3 hidden md:block" style={{ borderBottom: '1px solid var(--tr-border-subtle)' }}>
              <p className="text-xs font-bold" style={{ color: 'var(--tr-text-muted)' }}>{isRtl ? 'خيارات' : 'Options'}</p>
            </div>
            <button
              onClick={() => { onClose(); onReport(); }}
              className={row}
              style={{ borderBottom: '1px solid var(--tr-border-subtle)', color: '#f43f5e' }}
            >
              <svg width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l1.664 1.664M21 21l-1.5-1.5m-5.485-1.242L12 17.25 4.5 21V8.742m.164-4.078a2.15 2.15 0 011.743-1.342 48.507 48.507 0 0111.186 0c1.1.128 1.907 1.077 1.907 2.185V19.5M4.664 4.664L19.5 19.5" />
              </svg>
              <span className="font-semibold text-sm">{isRtl ? 'تبليغ عن المحتوى' : 'Report Content'}</span>
            </button>
            <button
              onClick={handleHidePost}
              disabled={hiding}
              className={row}
              style={{ borderBottom: '1px solid var(--tr-border-subtle)', color: 'var(--tr-text-primary)', opacity: hiding ? 0.5 : 1 }}
            >
              <svg width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
              </svg>
              <span className="text-sm">{hiding ? (isRtl ? 'جارٍ الإخفاء...' : 'Hiding...') : (isRtl ? 'إخفاء هذا المنشور' : 'Hide this post')}</span>
            </button>
            <button
              onClick={handleNotInterested}
              disabled={muting}
              className={row}
              style={{ borderBottom: '1px solid var(--tr-border-subtle)', color: 'var(--tr-text-primary)', opacity: muting ? 0.5 : 1 }}
            >
              <svg width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9"/><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6"/>
              </svg>
              <span className="text-sm">
                {muting
                  ? (isRtl ? 'جاري الكتم...' : 'Muting...')
                  : (isRtl ? 'كتم هذا الشخص — لن يعرف' : "Mute this person — they won't know")}
              </span>
            </button>
            {isFollowing && (
            <button
              onClick={handleUnfollow}
              disabled={unfollowing}
              className={row}
              style={{ borderBottom: '1px solid var(--tr-border-subtle)', color: 'var(--tr-text-primary)' }}
            >
              <svg width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1M3 3l18 18" />
              </svg>
              <span className="text-sm">{isRtl ? 'إلغاء المتابعة' : 'Unfollow'}</span>
            </button>
            )}
            <button onClick={onClose} className="w-full py-4 text-center text-sm font-semibold" style={{ color: 'var(--tr-text-muted)' }}>
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ── Report modal ─────────────────────────────────────────────────── */
const REPORT_REASONS_AR = ['محتوى مسيء أو غير لائق', 'سخرية أو مضايقة', 'كراهية أو تمييز', 'عنف أو إيذاء', 'معلومات مضللة', 'احتيال أو انتحال', 'انتهاك الخصوصية', 'محتوى مزعج أو متكرر', 'أخرى'];
const REPORT_REASONS_EN = ['Offensive or inappropriate content', 'Mockery or harassment', 'Hate or discrimination', 'Violence or harm', 'Misinformation', 'Fraud or impersonation', 'Privacy violation', 'Spam or repetitive content', 'Other'];

export function ReportModal({ targetType, targetId, isRtl, onClose }: {
  targetType: 'post' | 'comment' | 'user';
  targetId: string;
  isRtl: boolean;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!reason) { setError(isRtl ? 'اختر سبب البلاغ' : 'Select a reason'); return; }
    setSubmitting(true); setError('');
    try {
      const res = await fetch('/api/tareeq/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ targetType, targetId, reason, description: description.trim() }),
      });
      if (res.ok) { setDone(true); setTimeout(onClose, 1800); }
      else { const d = await res.json().catch(() => ({})); setError(d.error || (isRtl ? 'حدث خطأ' : 'Error')); }
    } catch { setError(isRtl ? 'خطأ في الاتصال' : 'Connection error'); }
    finally { setSubmitting(false); }
  }

  const reasons = isRtl ? REPORT_REASONS_AR : REPORT_REASONS_EN;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center px-4"
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-5 flex flex-col gap-4"
        style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-subtle)', maxHeight: '90dvh', overflowY: 'auto' }}
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={e => e.stopPropagation()}
      >
        {done ? (
          <div className="flex flex-col items-center py-4 gap-3">
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl" style={{ background: 'rgba(34,197,94,0.12)' }}>✅</div>
            <p className="font-bold text-sm" style={{ color: 'var(--tr-text-primary)' }}>
              {isRtl ? 'تم استلام بلاغك، شكرًا لمساعدتنا' : 'Report received, thank you'}
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base" style={{ color: 'var(--tr-text-primary)' }}>
                {isRtl ? 'إبلاغ عن المحتوى' : 'Report Content'}
              </h3>
              <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full transition" style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-muted)' }}>
                <svg width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <p className="text-xs" style={{ color: 'var(--tr-text-muted)' }}>
              {isRtl ? 'اختر سبب البلاغ وسيراجعه فريق الإشراف' : 'Choose a reason and our moderation team will review it'}
            </p>

            <div className="flex flex-col">
              {reasons.map((r, i) => (
                <button
                  key={i}
                  onClick={() => setReason(reasons[i])}
                  className="flex items-center gap-3 px-1 py-2 rounded-lg text-sm text-start transition"
                  style={{
                    color: reason === reasons[i] ? '#f43f5e' : 'var(--tr-text-secondary)',
                    fontWeight: reason === reasons[i] ? 600 : 400,
                  }}
                >
                  <span className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center border-2" style={{ borderColor: reason === reasons[i] ? '#f43f5e' : 'var(--tr-border-soft)' }}>
                    {reason === reasons[i] && <span className="w-2 h-2 rounded-full" style={{ background: '#f43f5e' }} />}
                  </span>
                  {r}
                </button>
              ))}
            </div>

            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder={isRtl ? 'تفاصيل إضافية (اختياري)' : 'Additional details (optional)'}
              rows={2}
              className="w-full rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none transition"
              style={{ background: 'var(--tr-raised)', border: '1px solid var(--tr-border-soft)', color: 'var(--tr-text-primary)' }}
            />

            {error && <p className="text-xs font-semibold text-center" style={{ color: '#f43f5e' }}>{error}</p>}

            <button
              onClick={submit}
              disabled={submitting || !reason}
              className="w-full py-2.5 rounded-xl text-sm font-bold disabled:opacity-40 transition"
              style={{ background: '#f43f5e', color: '#fff' }}
            >
              {submitting ? '...' : (isRtl ? 'إرسال البلاغ' : 'Submit Report')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ── Bookmark folder picker ────────────────────────────────────────── */
function BookmarkPicker({ isRtl, folders, newFolderName, setNewFolderName, creatingFolder, onSave, onCreate, onClose }: {
  isRtl: boolean;
  folders: { id: string; name: string; _count: { bookmarks: number } }[];
  newFolderName: string;
  setNewFolderName: (v: string) => void;
  creatingFolder: boolean;
  onSave: (folderId: string | null) => void;
  onCreate: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl p-6 pb-10 sm:rounded-3xl sm:pb-6" style={{ background: 'var(--tr-raised)', border: '1px solid var(--tr-border-soft)' }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-black text-base" style={{ color: 'var(--tr-text-primary)' }}>{isRtl ? 'احفظ في تصنيف' : 'Save to folder'}</h3>
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center text-sm" style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-muted)' }}>✕</button>
        </div>
        <button onClick={() => onSave(null)} className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl mb-2 transition text-start" style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-secondary)' }}>
          <span className="text-lg">🔖</span>
          <span className="text-sm font-semibold">{isRtl ? 'بدون تصنيف' : 'No folder'}</span>
        </button>
        {folders.length > 0 && (
          <div className="flex flex-col gap-2 mb-4 max-h-48 overflow-y-auto">
            {folders.map(f => (
              <button key={f.id} onClick={() => onSave(f.id)} className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition text-start" style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-secondary)' }}>
                <span className="text-lg">📁</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate" style={{ color: 'var(--tr-text-primary)' }}>{f.name}</p>
                  <p className="text-[10px]" style={{ color: 'var(--tr-text-muted)' }}>{f._count.bookmarks} {isRtl ? 'علامة' : 'marks'}</p>
                </div>
              </button>
            ))}
          </div>
        )}
        <form onSubmit={onCreate} className="flex gap-2 mt-3">
          <input value={newFolderName} onChange={e => setNewFolderName(e.target.value)} placeholder={isRtl ? 'تصنيف جديد...' : 'New folder...'} maxLength={40} className="flex-1 rounded-full px-4 py-2 text-sm outline-none transition" style={{ background: 'var(--tr-overlay)', border: '1px solid var(--tr-border-soft)', color: 'var(--tr-text-primary)' }} />
          <button type="submit" disabled={!newFolderName.trim() || creatingFolder} className="px-4 py-2 rounded-full text-sm font-bold disabled:opacity-40 transition shrink-0" style={{ background: 'linear-gradient(135deg,var(--tr-gold-dim),var(--tr-gold-bright))', color: '#fff' }}>
            {creatingFolder ? '...' : (isRtl ? 'إنشاء' : 'Create')}
          </button>
        </form>
      </div>
    </div>
  );
}

// NOTE: DMPickerModal is gone — sending a post in a DM is now a row inside
// TareeqShareSheet, reachable in one tap instead of two.

// NOTE: the anchored ShareDropdown that used to live here is gone. It had to measure a
// trigger that might be any one of the simultaneously-mounted breakpoint variants, track
// it through every scroll, and stay short enough not to bury the card — and it failed all
// three (nothing opened on desktop, a full-screen list on mobile). Sharing is now
// TareeqShareSheet, a centred modal with no anchor to get wrong.

