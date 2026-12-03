/**
 * Reads for the public media pages. Server-only (Prisma).
 */
import { prisma } from '@/lib/prisma';
import { PUBLIC_MEDIA_SELECT } from '@/lib/free-media';
import { TYPE_TO_KIND, type MediaKind } from '@/lib/free-media-shared';

export type PublicMediaItem = {
  id: number; title: string; titleEn: string | null; type: string; kind: MediaKind;
  url: string; coverUrl: string | null; description: string | null; descriptionEn: string | null;
  durationSec: number | null; viewCount: number; createdAt: string;
  /** A drawing's light display copy; `url` stays the full original for download. */
  previewUrl: string | null;
  waveform: number[] | null;
  /** Content language code; null = not set (shown as Arabic). */
  language: string | null;
  categoryId: number | null; category: { id: number; name: string; nameEn: string | null } | null;
};
export type PublicMediaCategory = { id: number; kind: MediaKind; name: string; nameEn: string | null };

type Row = Awaited<ReturnType<typeof fetchRows>>[number];
function fetchRows(where: object = {}) {
  return prisma.freeMedia.findMany({
    where: { isPublished: true, ...where },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    select: PUBLIC_MEDIA_SELECT,
  });
}

function toPublic(r: Row): PublicMediaItem | null {
  const kind = TYPE_TO_KIND[r.type];
  if (!kind) return null;
  const waveform = Array.isArray(r.waveform) ? (r.waveform as unknown[]).map(n => Number(n) || 0) : null;
  return { ...r, kind, waveform, createdAt: r.createdAt.toISOString() };
}

/** Every published item, and the categories that actually hold one (empty shelves hidden). */
export async function loadMediaLibrary(): Promise<{ items: PublicMediaItem[]; categories: PublicMediaCategory[] }> {
  const [rows, cats] = await Promise.all([
    fetchRows(),
    prisma.freeMediaCategory.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }),
  ]);
  const items = rows.map(toPublic).filter((i): i is PublicMediaItem => !!i);
  const used = new Set(items.map(i => i.categoryId).filter(Boolean));
  const categories = cats
    .filter(c => used.has(c.id))
    .map(c => ({ id: c.id, kind: c.kind as MediaKind, name: c.name, nameEn: c.nameEn }));
  return { items, categories };
}

/**
 * One item and what plays after it: the rest of its category in order — starting AFTER it,
 * so a bedtime-stories shelf plays through like a playlist — then the rest of its kind.
 */
export async function loadMediaItem(id: number): Promise<{ item: PublicMediaItem; upNext: PublicMediaItem[] } | null> {
  const row = await prisma.freeMedia.findFirst({ where: { id, isPublished: true }, select: PUBLIC_MEDIA_SELECT });
  const item = row ? toPublic(row) : null;
  if (!item) return null;
  const sameKind = (await fetchRows({ type: item.type })).map(toPublic).filter((i): i is PublicMediaItem => !!i);
  const shelf = item.categoryId ? sameKind.filter(i => i.categoryId === item.categoryId) : [];
  const at = shelf.findIndex(i => i.id === item.id);
  const afterInShelf = at >= 0 ? [...shelf.slice(at + 1), ...shelf.slice(0, at)] : [];
  const rest = sameKind.filter(i => i.id !== item.id && !afterInShelf.some(s => s.id === i.id));
  return { item, upNext: [...afterInShelf, ...rest].slice(0, 30) };
}

/** Absolute URL for a stored file — legacy disk paths are relative. */
export function absoluteMediaUrl(u: string | null, site: string): string | null {
  if (!u) return null;
  return /^https?:\/\//.test(u) ? u : `${site.replace(/\/+$/, '')}${u}`;
}

/** The newest published items, for the strip on the home page. */
export async function loadLatestMedia(limit = 8): Promise<PublicMediaItem[]> {
  const rows = await prisma.freeMedia.findMany({
    where: { isPublished: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    select: PUBLIC_MEDIA_SELECT,
  });
  return rows.map(toPublic).filter((i): i is PublicMediaItem => !!i);
}

/** Every published reel, in the admin's order — the swipe viewer's whole list. */
export async function loadReels(): Promise<PublicMediaItem[]> {
  return (await fetchRows({ type: 'reel' })).map(toPublic).filter((i): i is PublicMediaItem => !!i);
}

/** The Setting row holding the /media hero image: `{ url: string | null }`. */
export const MEDIA_HERO_KEY = 'media-hero';

export async function loadMediaHero(): Promise<string | null> {
  const row = await prisma.setting.findUnique({ where: { key: MEDIA_HERO_KEY } });
  const url = (row?.value as { url?: unknown } | null)?.url;
  return typeof url === 'string' && url ? url : null;
}

/** The Setting row naming /media's promo videos (ids of FreeMedia video items). */
export const MEDIA_PROMOS_KEY = 'media-promos';
export type MediaPromos = { page: number | null; categories: Record<string, number> };
export type PublicPromo = { id: number; title: string; titleEn: string | null; url: string; coverUrl: string | null; durationSec: number | null; portrait: boolean };

export async function readMediaPromos(): Promise<MediaPromos> {
  const row = await prisma.setting.findUnique({ where: { key: MEDIA_PROMOS_KEY } });
  const v = (row?.value ?? {}) as { page?: unknown; categories?: unknown };
  const categories: Record<string, number> = {};
  if (v.categories && typeof v.categories === 'object') {
    for (const [k, id] of Object.entries(v.categories as Record<string, unknown>)) if (Number.isInteger(id)) categories[k] = id as number;
  }
  return { page: Number.isInteger(v.page) ? (v.page as number) : null, categories };
}

/**
 * The promos resolved to playable items. Hidden items are allowed on purpose: a promo is
 * often kept out of the video list and shown only as the promo.
 */
export async function loadMediaPromos(): Promise<{ page: PublicPromo | null; categories: Record<string, PublicPromo> }> {
  const p = await readMediaPromos();
  const ids = [p.page, ...Object.values(p.categories)].filter((x): x is number => !!x);
  if (!ids.length) return { page: null, categories: {} };
  const rows = await prisma.freeMedia.findMany({
    where: { id: { in: ids }, type: { in: ['video', 'reel'] } },
    select: { id: true, title: true, titleEn: true, url: true, coverUrl: true, durationSec: true, type: true },
  });
  const byId = new Map(rows.map(r => [r.id, { id: r.id, title: r.title, titleEn: r.titleEn, url: r.url, coverUrl: r.coverUrl, durationSec: r.durationSec, portrait: r.type === 'reel' }]));
  const categories: Record<string, PublicPromo> = {};
  for (const [cid, mid] of Object.entries(p.categories)) { const it = byId.get(mid); if (it) categories[cid] = it; }
  return { page: (p.page && byId.get(p.page)) || null, categories };
}
