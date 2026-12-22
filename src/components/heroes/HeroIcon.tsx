import type { HeroIconName } from '@/lib/heroes/types';

/** The series' own icons: one stroke style, no emoji (the site's rule). */
const P: Record<HeroIconName, string> = {
  ship: 'M3 16h18l-2.5 4h-13zM12 3v13M12 4c4 1 6 5 6 9h-6M10 7c-2 1-4 3.500-4 6h4',
  scroll: 'M7 4h11a2 2 0 0 1 2 2v1h-4M7 4a2 2 0 0 0-2 2v11M7 4a2 2 0 0 1 2 2v0M16 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1h9v1a2 2 0 0 0 2 2M8 10h5M8 13h5',
  crown: 'M4 18h16M4 15l-1-8 5 4 4-6 4 6 5-4-1 8z',
  castle: 'M4 21V8h3v2h2V8h2V4h2v4h2v2h2V8h3v13zM10 21v-4a2 2 0 0 1 4 0v4M13 4h3',
  swords: 'M4 4l12 12M20 4L8 16M14 18l4-4M6 14l4 4M17 17l3 3M7 17l-3 3',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  book: 'M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14',
  star: 'M12 3l2.700 5.800 6.300.7-4.700 4.200 1.300 6.300L12 16.800 6.400 20l1.300-6.300L3 9.500l6.300-.7z',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.500-6 8-6s8 2 8 6',
  flag: 'M5 21V4M5 4c5-2 8 2 14 0v9c-6 2-9-2-14 0',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M8 14h2M14 14h2M8 17h2',
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1.500 5 4 5M16 6h4c0 3-1.500 5-4 5M12 14v4M8 21h8M9 18h6v3H9z',
  home: 'M3 12l9-8 9 8M6 10v10h12V10M10 20v-5h4v5',
  school: 'M3 21V11l9-5 9 5v10zM12 6V2l4 1.500L12 5M10 21v-5h4v5M6 14h1M17 14h1',
  friends: 'M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM16 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM2 20c0-4 2.500-6 6-6 1.600 0 3 .5 4 1.500 1-1 2.400-1.500 4-1.500 3.500 0 6 2 6 6',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 12h.01',
  mountain: 'M2 20l7-13 4 7 2-3 7 9zM7 11l2 1.500L11 11',
  plant: 'M12 21v-9M12 12C12 8 9 5 4 5c0 5 3 7 8 7zM12 10c0-3 2.500-5 8-5 0 4-3 6-8 6',
  hand: 'M12 20s-8-4.500-8-10a4.200 4.200 0 0 1 8-2 4.200 4.200 0 0 1 8 2c0 5.500-8 10-8 10z',
  pencil: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  check: 'M5 12.500l4.500 4.500L19 7',
  close: 'M6 6l12 12M18 6L6 18',
  print: 'M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7z',
  share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',
  download: 'M12 3v12M8 11l4 4 4-4M4 20h16',
  forward: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  undo: 'M4 9h10a6 6 0 0 1 0 12H9M4 9l5-5M4 9l5 5',
  moon: 'M20 14A8.500 8.500 0 0 1 10 4a8.500 8.500 0 1 0 10 10z',
  sunrise: 'M3 18h18M6 18a6 6 0 0 1 12 0M12 4v4M4 10l2 2M20 10l-2 2M6 21h12',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
};

export default function HeroIcon({ name, className = 'w-6 h-6', filled = false }: { name: HeroIconName; className?: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} ${name === 'forward' || name === 'back' ? 'icon-dir-flip' : ''}`} fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  );
}
