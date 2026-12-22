import type { Hero } from './types';
import { tariq } from './tariq';
import tariqLand from './maps/tariq-ibn-ziyad.json';

/**
 * The series, in order. To add a hero: copy tariq.ts, cut its coastline with
 * ops/make-hero-map.mjs, put cover.webp and scene.webp (no text in them) in
 * public/heroes/<slug>/, and add one line here. No screen needs changing.
 */
const ALL: { hero: Hero; land: string }[] = [
  { hero: tariq, land: tariqLand.land },
];

export const heroes = ALL.map(h => h.hero).filter(h => h.published);
export const findHero = (slug: string) => ALL.find(h => h.hero.slug === slug && h.hero.published) ?? null;
