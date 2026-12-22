import type { Hero } from './types';
import { tariq } from './tariq';
import { dakhil } from './dakhil';
import { saladin } from './saladin';
import { fatih } from './fatih';
import { samori } from './samori';
import { orabi } from './orabi';
import { mukhtar } from './mukhtar';
import { khattabi } from './khattabi';
import tariqLand from './maps/tariq-ibn-ziyad.json';
import dakhilLand from './maps/abd-al-rahman-al-dakhil.json';
import saladinLand from './maps/salah-al-din.json';
import fatihLand from './maps/muhammad-al-fatih.json';
import samoriLand from './maps/samori-ture.json';
import orabiLand from './maps/ahmed-orabi.json';
import mukhtarLand from './maps/omar-al-mukhtar.json';
import khattabiLand from './maps/abd-al-karim-al-khattabi.json';

/**
 * The series, in the order they lived. To add a hero: copy tariq.ts, cut its coastline with
 * ops/make-hero-map.mjs, put cover.webp (1206×573), scene.webp and og.jpg — no text in them —
 * in public/heroes/<slug>/, and add one line here. No screen needs changing.
 */
const ALL: { hero: Hero; land: string }[] = [
  { hero: tariq, land: tariqLand.land },
  { hero: dakhil, land: dakhilLand.land },
  { hero: saladin, land: saladinLand.land },
  { hero: fatih, land: fatihLand.land },
  { hero: samori, land: samoriLand.land },
  { hero: orabi, land: orabiLand.land },
  { hero: mukhtar, land: mukhtarLand.land },
  { hero: khattabi, land: khattabiLand.land },
];

export const heroes = ALL.map(h => h.hero).filter(h => h.published);
export const findHero = (slug: string) => ALL.find(h => h.hero.slug === slug && h.hero.published) ?? null;
