'use client';

import { useEffect, useRef, useState } from 'react';
import { MAP_RATIO, mapPoint, r3, rectAttr, viewRect, type Rect } from '@/lib/heroes/geo';
import type { Hero, L } from '@/lib/heroes/types';
import HeroIcon from './HeroIcon';

/** A place outside the view (the Euphrates, Ceylon) stands at the map's edge, with an arrow. */
function edge(c: { x: number; y: number }, v: Rect) {
  const m = v.w * .09;
  const x = Math.min(v.x + v.w - m, Math.max(v.x + m, c.x)), y = Math.min(v.y + v.h - m, Math.max(v.y + m, c.y));
  const out = c.x < v.x || c.x > v.x + v.w || c.y < v.y || c.y > v.y + v.h;
  return { ...(out ? { x, y } : c), arrow: !out ? '' : c.x > v.x + v.w ? ' →' : c.x < v.x ? '← ' : '' };
}

/**
 * The hero's map: a real coastline, places at their real coordinates, and a camera that moves
 * between views. The coast is SVG; the places are HTML buttons over it, so a finger always
 * gets a full-size target however far the camera has pulled back.
 */
export default function HeroMap({ hero, land, step, onRight, onWrong, wrongId, t }: {
  hero: Hero; land: string;
  /** stations found so far; equal to stations.length when the journey is complete */
  step: number;
  onRight: () => void; onWrong: (placeId: string) => void; wrongId: string | null;
  t: (l: L) => string;
}) {
  const { stations, places, full } = hero.map;
  const done = step >= stations.length;
  const target = viewRect(done ? full : stations[step].view);
  const [view, setView] = useState<Rect>(target);
  const cur = useRef(view);

  useEffect(() => {
    const from = cur.current, to = target;
    if (from.x === to.x && from.y === to.y && from.w === to.w) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ms = reduce ? 1 : 1100, t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      const m = (a: number, b: number) => a + (b - a) * e;
      cur.current = { x: m(from.x, to.x), y: m(from.y, to.y), w: m(from.w, to.w), h: m(from.h, to.h) };
      setView(cur.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const place = (id: string) => places.find(p => p.id === id)!;
  const at = (id: string) => {
    const c = mapPoint(place(id).lon, place(id).lat);
    return done ? { ...c, ...edge(c, target) } : { ...c, arrow: '' };
  };
  const pos = (id: string) => {
    const c = at(id);
    return { left: `${r3(((c.x - view.x) / view.w) * 100)}%`, top: `${r3(((c.y - view.y) / view.h) * 100)}%` };
  };
  const reached = stations.slice(0, step).map(s => s.place);
  const choices = done ? [] : stations[step].choices.filter(id => !reached.includes(id));
  // Pulled back, the first stations stand almost on top of one another: while playing only the
  // last one is named; at the end all are, alternating west and east so no name covers another.
  const labelled = (id: string) => done || (id === reached[reached.length - 1] && view.w < full.span * .6);
  const endSide = (id: string) => {
    const i = reached.indexOf(id), a = stations[i].at;
    if (a) return Math.abs(a[0]) > 6 ? (a[0] > 0 ? 'end' : 'start') : a[1] > 0 ? 'bottom' : 'top';
    return i === reached.length - 1 ? 'top' : i % 2 ? 'end' : 'start';
  };
  const side = (id: string) => ({
    top: 'bottom-full mb-1 left-1/2 -translate-x-1/2', bottom: 'top-full mt-1 left-1/2 -translate-x-1/2',
    // «end» is always the map's east: a map does not mirror with the language.
    end: 'left-full ml-1 top-1/2 -translate-y-1/2', start: 'right-full mr-1 top-1/2 -translate-y-1/2',
  }[done ? endSide(id) : place(id).side ?? 'top']);

  return (
    <div dir="ltr" className="relative w-full overflow-hidden rounded-xl isolate" style={{ aspectRatio: MAP_RATIO, background: '#BFD3D6' }}>
      <svg viewBox={rectAttr(view)} className="absolute inset-0 w-full h-full" aria-hidden="true">
        <path d={land} fill="#EAD7B0" stroke="#86621F" strokeWidth={1.4} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {reached.slice(1).map((id, i) => {
          const a = at(reached[i]), b = at(id);
          const mx = (a.x + b.x) / 2 - (b.y - a.y) * .18, my = (a.y + b.y) / 2 + (b.x - a.x) * .18;
          return <path key={id} d={`M${r3(a.x)} ${r3(a.y)}Q${r3(mx)} ${r3(my)} ${r3(b.x)} ${r3(b.y)}`} fill="none" stroke="#6E1216" strokeWidth={3} strokeDasharray="7 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
        })}
      </svg>

      {reached.map((id, i) => (
        <span key={id} style={pos(id)} className="absolute -translate-x-1/2 -translate-y-1/2 z-10">
          <span className={`relative flex items-center justify-center rounded-full bg-[#6E1216] text-white font-bold border-2 border-[#F6ECDC] ${done || view.w > 6 ? 'w-6 h-6 text-[11px]' : 'w-8 h-8 text-sm'}`}>{i + 1}
            {labelled(id) && <b className={`absolute ${side(id)} whitespace-nowrap text-[13px] text-[#6E1216] [text-shadow:0_0_4px_#fff,0_0_4px_#fff]`}>{at(id).arrow.startsWith('←') && '← '}<bdi>{t(place(id).name)}</bdi>{at(id).arrow.endsWith('→') && ' →'}</b>}
          </span>
        </span>
      ))}

      {choices.map(id => (
        <button key={id} type="button" style={pos(id)} onClick={() => (id === stations[step].place ? onRight() : onWrong(id))}
          aria-label={t(place(id).name)}
          className="absolute w-11 h-11 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center justify-center">
          <span className={`ping relative w-6 h-6 rounded-full border-[3px] border-[#F6ECDC] shadow ${wrongId === id ? 'bg-[#9a8f7c] shake' : 'bg-[#04142E]'}`}>
            <b className={`absolute ${side(id)} whitespace-nowrap text-sm text-[#04142E] [text-shadow:0_0_4px_#fff,0_0_4px_#fff,0_0_4px_#fff]`}>{t(place(id).name)}</b>
          </span>
        </button>
      ))}

      <span className="absolute top-2 left-2 flex flex-col items-center text-[#86621F] text-xs font-bold" aria-hidden="true">
        {t({ ar: 'شمال', en: 'N' })}<HeroIcon name="share" className="w-5 h-5 [clip-path:inset(0_0_35%_0)]" />
      </span>
    </div>
  );
}

/** A still map for the printed sheets and the designers' SVG file. */
export function mapSvg(hero: Hero, land: string, mode: 'blank' | 'answers', t: (l: L) => string) {
  const v = viewRect(hero.map.print), u = v.w / 100;
  const shown = hero.map.stations.map(s => hero.map.places.find(p => p.id === s.place)!);
  const pts = shown.map(p => edge(mapPoint(p.lon, p.lat), v));
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // Names stand clear of the crowded strait, each tied to its dot by a leader line.
  const at = shown.map((p, i) => {
    const o = hero.map.stations[i].at;
    if (o) return { x: r3(pts[i].x + o[0] * u), y: r3(pts[i].y + o[1] * u), anchor: o[0] < 0 ? 'end' : 'start' };
    const west = i % 2 === 0;
    return { x: r3(pts[i].x + (west ? -1 : 1) * u * (i === shown.length - 1 ? 4 : 10)), y: r3(pts[i].y + u * [4, 3, -3, -2, -4][i % 5]), anchor: west ? 'end' : 'start' };
  });
  // U+2068…U+2069 isolate each label, so «92 هـ» keeps its order inside a left-to-right map.
  const label = (a: { x: number; y: number; anchor: string }, text: string, dy: number, size: number, arrow = '') =>
    `<text x="${r3(a.x + (a.anchor === 'end' ? -u : u) * .6)}" y="${r3(a.y + u * (1 + dy))}" text-anchor="${a.anchor}" font-family="Cairo, sans-serif" font-weight="700" font-size="${r3(u * size)}" fill="${dy ? '#6E1216' : '#04142E'}" stroke="#F3E6CB" stroke-width="${r3(u * .7)}" stroke-linejoin="round" paint-order="stroke">\u2068${esc(text)}\u2069${arrow}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${rectAttr(v)}" width="1600" height="1200" direction="ltr">`
    + `<rect x="${r3(v.x)}" y="${r3(v.y)}" width="${r3(v.w)}" height="${r3(v.h)}" fill="#D5E1E0"/>`
    + `<path id="land" d="${land}" fill="#F3E6CB" stroke="#86621F" stroke-width="${r3(u * .22)}" stroke-linejoin="round"/>`
    + (mode === 'answers' ? `<path id="route" d="M${pts.map(p => `${r3(p.x)} ${r3(p.y)}`).join('L')}" fill="none" stroke="#6E1216" stroke-width="${r3(u * .4)}" stroke-dasharray="${r3(u)} ${r3(u * .8)}" stroke-linecap="round"/>` : '')
    + `<g id="places">` + shown.map((p, i) => {
      const c = pts[i], a = at[i];
      return `<path d="M${r3(c.x)} ${r3(c.y)}L${a.x} ${a.y}" stroke="#04142E" stroke-width="${r3(u * .15)}"/>`
        + `<circle cx="${r3(c.x)}" cy="${r3(c.y)}" r="${r3(u * .9)}" fill="${mode === 'answers' ? '#6E1216' : '#fff'}" stroke="#04142E" stroke-width="${r3(u * .25)}"/>`
        + label(a, t(p.name), 0, 3, c.arrow) + (mode === 'answers' ? label(a, t(hero.map.stations[i].year), 3.2, 2.3) : '');
    }).join('') + `</g></svg>`;
}
