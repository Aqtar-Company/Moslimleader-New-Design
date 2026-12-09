export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { createReadStream } from 'fs';
import { stat } from 'fs/promises';
import path from 'path';
import { Readable } from 'stream';
import { prisma } from '@/lib/prisma';
import { isAllowedMediaRef } from '@/lib/free-media';

/**
 * زئير's offline copy of a PUBLISHED AUDIO item, served from our own origin.
 *
 * Why it exists: the files live on R2, which sends no CORS headers, so the page cannot read
 * their bytes to keep them. Through here the request is same-origin: the app fetches the
 * whole file once after it starts playing, stores it in the Cache API, and the service
 * worker plays it from there with no signal (answering Range itself).
 *
 * Audio only, published only — this is not a general proxy and not the members-only
 * «تحميل» (that route saves a FILE with a name; this one never sets attachment). Normal
 * playback still goes straight to R2; this route is hit once per track per device.
 */
const MIME: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm' };

function parseRange(h: string | null, size: number): [number, number] | null {
  const m = h ? /^bytes=(\d*)-(\d*)$/.exec(h.trim()) : null;
  if (!m || (!m[1] && !m[2])) return null;
  let start = m[1] ? Number(m[1]) : size - Number(m[2]);
  let end = m[1] && m[2] ? Number(m[2]) : size - 1;
  start = Math.max(0, start); end = Math.min(size - 1, end);
  return start <= end ? [start, end] : null;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'غير موجود' }, { status: 404 });
  const item = await prisma.freeMedia.findFirst({ where: { id, isPublished: true, type: { in: ['mp3', 'audio'] } }, select: { url: true } }).catch(() => null);
  if (!item || !isAllowedMediaRef(item.url)) return NextResponse.json({ error: 'غير موجود' }, { status: 404 });

  const ext = (item.url.split('?')[0].split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const headers = new Headers({
    'Accept-Ranges': 'bytes',
    'Content-Type': MIME[ext] ?? 'audio/mpeg',
    // A file's URL changes when it is replaced (unique R2 keys), but this route is keyed by
    // id — a day of browser cache, and the service worker's copy is what lasts.
    'Cache-Control': 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  });
  const rangeHeader = req.headers.get('range');

  if (item.url.startsWith('/free-media/')) {
    const file = path.join(process.cwd(), 'public', item.url);
    const st = await stat(file).catch(() => null);
    if (!st) return NextResponse.json({ error: 'الملف غير موجود' }, { status: 404 });
    const r = parseRange(rangeHeader, st.size);
    if (r) {
      headers.set('Content-Range', `bytes ${r[0]}-${r[1]}/${st.size}`);
      headers.set('Content-Length', String(r[1] - r[0] + 1));
      return new Response(Readable.toWeb(createReadStream(file, { start: r[0], end: r[1] })) as unknown as ReadableStream, { status: 206, headers });
    }
    headers.set('Content-Length', String(st.size));
    return new Response(Readable.toWeb(createReadStream(file)) as unknown as ReadableStream, { status: 200, headers });
  }

  // The deadline covers getting an ANSWER from R2, not the whole transfer. An
  // AbortSignal.timeout on the fetch also kills the body: a long story going to a phone on a
  // slow line was cut at 60 s, the phone got a truncated file, and the track was never
  // saved for offline.
  const ctl = new AbortController();
  const deadline = setTimeout(() => ctl.abort(), 30_000);
  const upstream = await fetch(item.url, { headers: rangeHeader ? { Range: rangeHeader } : undefined, signal: ctl.signal }).catch(() => null);
  clearTimeout(deadline);
  if (!upstream || !(upstream.ok || upstream.status === 206) || !upstream.body) return NextResponse.json({ error: 'تعذّر جلب الملف' }, { status: 502 });
  for (const k of ['content-length', 'content-range']) { const v = upstream.headers.get(k); if (v) headers.set(k, v); }
  return new Response(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers });
}
