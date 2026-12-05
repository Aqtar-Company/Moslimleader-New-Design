/**
 * The media library's icons — one stroke style (24px grid, 2px, round caps) so every glyph
 * on these pages belongs to the same family. Emoji were the previous icons: each platform
 * draws them differently, they ignore the text colour, and they read as decoration.
 *
 * Direction-aware icons (arrows) carry `icon-dir-flip`, mirrored under `[dir=rtl]` by a plain
 * rule in globals.css — so «رجوع» points right in Arabic and left in English.
 */
import type { SVGProps } from 'react';

export type IconName =
  | 'video' | 'audio' | 'image' | 'pdf' | 'play' | 'pause' | 'download' | 'share' | 'home'
  | 'back' | 'forward' | 'moon' | 'search' | 'upload' | 'trash' | 'edit' | 'eye' | 'check'
  | 'close' | 'zap' | 'mail' | 'external' | 'next' | 'tag' | 'grid' | 'up' | 'down' | 'loader'
  | 'alert' | 'book' | 'cart' | 'heart' | 'info' | 'badge' | 'reel' | 'comment' | 'volume' | 'mute' | 'send' | 'smile' | 'link' | 'more' | 'list' | 'expand' | 'bell' | 'bell-on'
  | 'shirt' | 'hoodie' | 'swatch' | 'resize' | 'grip' | 'shuffle' | 'undo' | 'sort'
  | 'settings' | 'globe' | 'refresh' | 'clock' | 'sparkle' | 'trend';

const PATHS: Record<IconName, JSX.Element> = {
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" /></>,
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.3 2.3 3.5 5.1 3.5 8.5s-1.2 6.2-3.5 8.5c-2.3-2.3-3.5-5.1-3.5-8.5s1.2-6.2 3.5-8.5z" /></>,
  refresh: <><path d="M20.5 12a8.5 8.5 0 01-15 5.5M3.5 12a8.5 8.5 0 0115-5.5" /><path d="M18.5 3v3.5H15M5.5 21v-3.5H9" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  sparkle: <path d="M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />,
  trend: <><path d="M3.5 17l6-6 4 4 7-7.5" /><path d="M15.5 7.5h5v5" /></>,
  grip: <><circle cx="9" cy="6" r="1.4" fill="currentColor" stroke="none" /><circle cx="15" cy="6" r="1.4" fill="currentColor" stroke="none" /><circle cx="9" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="15" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="9" cy="18" r="1.4" fill="currentColor" stroke="none" /><circle cx="15" cy="18" r="1.4" fill="currentColor" stroke="none" /></>,
  shuffle: <><path d="M3.5 7h3.5c4.5 0 6.5 10 11 10h2.5M3.5 17h3.5c1.6 0 2.8-1.3 3.8-3M14 8.5C15 7.6 16.2 7 18 7h2.5" /><path d="M18 4.5L20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5" /></>,
  undo: <><path d="M8 5L3.5 9.5 8 14" /><path d="M3.5 9.5H14a5 5 0 010 10h-4" /></>,
  sort: <><path d="M7 4v16M3.5 16.5L7 20l3.5-3.5" /><path d="M17 20V4M13.5 7.5L17 4l3.5 3.5" /></>,
  shirt: <path d="M8 3.5L3.5 5.5 2.5 10l3.5 1V20.5h12V11l3.5-1-1-4.5L16 3.5a4 4 0 01-8 0z" />,
  hoodie: <><path d="M8.5 5L4.5 7 2.5 19h3l1.5-7.5v9h10v-9l1.5 7.5h3l-2-12-4-2" /><path d="M8.5 5c0-1.8 1.6-2.8 3.5-2.8s3.5 1 3.5 2.8c0 2.2-1.6 3.5-3.5 3.5S8.5 7.2 8.5 5z" /><path d="M9.5 16.5h5" /></>,
  swatch: <><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M3.5 15.5l5-4 4 3 3-2.5 5 4" /></>,
  resize: <><path d="M14.5 3.5h6v6M9.5 20.5h-6v-6" /><path d="M20.5 3.5l-7 7M3.5 20.5l7-7" /></>,
  video: <><rect x="2.5" y="5" width="15" height="14" rx="2.5" /><path d="M17.5 10l4-2.5v9l-4-2.5" /></>,
  audio: <><path d="M3 14v-2a9 9 0 0118 0v2" /><rect x="3" y="14" width="4.5" height="6.5" rx="1.5" /><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.5" /></>,
  image: <><rect x="3" y="3.5" width="18" height="17" rx="2.5" /><circle cx="9" cy="9.5" r="1.8" /><path d="M21 15.5l-5-5L5 20.5" /></>,
  pdf: <><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  play: <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none" />,
  pause: <><rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" /><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" /></>,
  download: <><path d="M12 3.5v12M7 11l5 5 5-5" /><path d="M4 20.5h16" /></>,
  share: <><circle cx="18" cy="5.5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="18.5" r="2.5" /><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1" /></>,
  home: <><path d="M3.5 11L12 4l8.5 7" /><path d="M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  forward: <path d="M9 5l7 7-7 7" />,
  moon: <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>,
  upload: <><path d="M12 15.5v-12M7 8l5-5 5 5" /><path d="M4 20.5h16" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 12.5a2 2 0 002 1.5h6a2 2 0 002-1.5L18 7M9 7V4.5h6V7" /></>,
  edit: <><path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  check: <path d="M4.5 12.5l5 5 10-11" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  zap: <path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3.5 6.5l8.5 6.5 8.5-6.5" /></>,
  external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v4.5a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 014 18.5v-11A1.5 1.5 0 015.5 6H10" /></>,
  next: <><path d="M5 5l9.5 7L5 19z" fill="currentColor" stroke="none" /><path d="M18.5 5v14" /></>,
  tag: <><path d="M3.5 12.5V4a.5.5 0 01.5-.5h8.5l8 8-9 9z" /><circle cx="8" cy="8" r="1.5" /></>,
  grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
  up: <path d="M5 15l7-7 7 7" />,
  down: <path d="M5 9l7 7 7-7" />,
  loader: <path d="M12 3a9 9 0 109 9" />,
  alert: <><path d="M12 3.5l9.5 16.5h-19z" /><path d="M12 10v4.5M12 17.5v.01" /></>,
  book: <><path d="M12 6.5C10 5 7.5 4.5 4 4.5v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-14c-3.5 0-6 .5-8 2z" /><path d="M12 6.5v14" /></>,
  cart: <><path d="M3 3.5h2.5l2.2 11h10.6l2.2-8H6.6" /><circle cx="9" cy="19.5" r="1.4" /><circle cx="17" cy="19.5" r="1.4" /></>,
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7a4.3 4.3 0 017.5 2.8C19.5 15.4 12 20 12 20z" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5v.01" /></>,
  badge: <><circle cx="12" cy="9" r="5.5" /><path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5" /></>,
  reel: <><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M10.5 9.5v5l4-2.5z" fill="currentColor" stroke="none" /></>,
  comment: <path d="M4 5.5h16a1 1 0 011 1v10a1 1 0 01-1 1H10l-4.5 3.5V17.5H4a1 1 0 01-1-1v-10a1 1 0 011-1z" />,
  volume: <><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4.5 4.5 0 010 6M18 6.5a8 8 0 010 11" /></>,
  mute: <><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></>,
  send: <path d="M4 12l16-7.5-6 16-2.5-6.5z" />,
  smile: <><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5a4.5 4.5 0 007 0M9 9.5v.01M15 9.5v.01" /></>,
  link: <><path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1.2 1.2" /><path d="M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1.2-1.2" /></>,
  expand: <><path d="M14 4h6v6M10 20H4v-6" /><path d="M20 4l-7 7M4 20l7-7" /></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" strokeWidth={3} /></>,
  bell: <><path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 1.5h-15z" /><path d="M10 20.5a2.2 2.2 0 004 0" /></>,
  'bell-on': <><path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 1.5h-15z" fill="currentColor" /><path d="M10 20.5a2.2 2.2 0 004 0" /></>,
  more: <><circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none" /></>,
};

const DIR_AWARE: IconName[] = ['back', 'forward', 'next', 'send'];

export default function Icon({ name, size = 20, className = '', spin = false, ...rest }: {
  name: IconName;
  size?: number;
  className?: string;
  spin?: boolean;
} & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`${DIR_AWARE.includes(name) ? 'icon-dir-flip' : ''} ${spin ? 'animate-spin' : ''} shrink-0 ${className}`}
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
