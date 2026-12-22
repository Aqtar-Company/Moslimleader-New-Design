/**
 * The land outline of one hero's map, cut from Natural Earth 1:10m (public domain).
 *
 *   mkdir /tmp/geo && cd /tmp/geo && npm init -y && npm i world-atlas topojson-client
 *   node ops/make-hero-map.mjs <hero-slug> <west> <south> <east> <north> /tmp/geo
 *   e.g. tariq-ibn-ziyad -14 30 8 46
 *
 * A map that also shows a far place (exile in Ceylon) stays light with a focus box: full detail
 * inside it, a coarse coast outside — FOCUS=28,28,35,33 node ops/make-hero-map.mjs …
 *
 * Writes src/lib/heroes/maps/<slug>.json. Units are "Mercator degrees": x = longitude,
 * y = -mercatorLat(latitude) in degrees — the same as mapPoint() in src/lib/heroes/geo.ts,
 * so a place is put on the map from its real coordinates and nothing is placed by eye.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const [slug, w, s, e, n, geoDir] = process.argv.slice(2);
if (!geoDir) { console.error('usage: make-hero-map.mjs <slug> <west> <south> <east> <north> <dir with world-atlas>'); process.exit(1); }
const [W, S, E, N] = [w, s, e, n].map(Number);
const require = createRequire(path.resolve(geoDir, 'package.json'));
const { feature } = require('topojson-client');
const topo = require('world-atlas/land-10m.json');

const merc = lat => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
const box = { x0: W, x1: E, y0: -merc(N), y1: -merc(S) };

// Sutherland–Hodgman against the box, one side at a time.
const clip = ring => {
  const sides = [
    [p => p[0] >= box.x0, (a, b) => cutX(a, b, box.x0)],
    [p => p[0] <= box.x1, (a, b) => cutX(a, b, box.x1)],
    [p => p[1] >= box.y0, (a, b) => cutY(a, b, box.y0)],
    [p => p[1] <= box.y1, (a, b) => cutY(a, b, box.y1)],
  ];
  let out = ring;
  for (const [inside, cut] of sides) {
    const src = out; out = [];
    for (let i = 0; i < src.length; i++) {
      const cur = src[i], prev = src[(i + src.length - 1) % src.length];
      if (inside(cur)) { if (!inside(prev)) out.push(cut(prev, cur)); out.push(cur); }
      else if (inside(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) return out;
  }
  return out;
};
const cutX = (a, b, x) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
const cutY = (a, b, y) => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];

const focus = process.env.FOCUS?.split(',').map(Number);
/** Drops points closer together than the eye can tell, and islands too small to see. */
const thin = ring => {
  if (!focus) return ring;
  const near = ([x, y]) => x >= focus[0] && x <= focus[2] && y <= -merc(focus[1]) && y >= -merc(focus[3]);
  const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (size < (ring.some(near) ? .03 : .4)) return [];
  let last = null;
  return ring.filter(p => {
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < (near(p) ? .012 : .12)) return false;
    last = p; return true;
  });
};

const polys = feature(topo, topo.objects.land).features.flatMap(f =>
  f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);
const d = polys.flat().map(r => clip(r.slice(0, -1).map(([lon, lat]) => [lon, -merc(Math.max(-85, Math.min(85, lat)))])))
  .map(thin).filter(r => r.length > 3)
  .map(r => 'M' + r.map(p => `${+p[0].toFixed(3)} ${+p[1].toFixed(3)}`).filter((p, i, a) => p !== a[i - 1]).join('L') + 'Z').join('');

const out = path.resolve('src/lib/heroes/maps', `${slug}.json`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ land: d }) + '\n');
console.log(out, (d.length / 1024).toFixed(1) + ' KB');
