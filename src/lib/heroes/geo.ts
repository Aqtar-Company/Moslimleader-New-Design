import type { MapView } from './types';

/** «Mercator degrees» — the units ops/make-hero-map.mjs writes the coastline in. */
export const mapPoint = (lon: number, lat: number) => ({
  x: lon,
  y: -(Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI,
});

export interface Rect { x: number; y: number; w: number; h: number }
export const MAP_RATIO = 4 / 3;

export function viewRect(v: MapView): Rect {
  const c = mapPoint(v.lon, v.lat);
  const w = v.span, h = v.span / MAP_RATIO;
  return { x: c.x - w / 2, y: c.y - h / 2, w, h };
}

/** Rounded: a last-digit difference between server and browser is a hydration mismatch. */
export const r3 = (n: number) => Math.round(n * 1000) / 1000;
export const rectAttr = (r: Rect) => `${r3(r.x)} ${r3(r.y)} ${r3(r.w)} ${r3(r.h)}`;
