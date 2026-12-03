export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePerm } from '@/lib/permissions';
import { MEDIA_PROMOS_KEY, readMediaPromos, type MediaPromos } from '@/lib/free-media-query';

/**
 * Promo videos on /media. A promo is an existing VIDEO item of the library (it may be
 * hidden — then it plays only as the promo). `page` = the one in the page's top band;
 * `categories[catId]` = the one shown above that shelf («شاهد البرومو»).
 */
export async function GET() {
  const guard = await requirePerm(['free-media.read', 'free-media.write', 'books.read']);
  if ('response' in guard) return guard.response;
  return NextResponse.json(await readMediaPromos());
}

export async function PUT(req: NextRequest) {
  const guard = await requirePerm(['free-media.write', 'books.write']);
  if ('response' in guard) return guard.response;
  const body = await req.json().catch(() => null);
  const asId = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const next: MediaPromos = { page: asId(body?.page), categories: {} };
  if (body?.categories && typeof body.categories === 'object') {
    for (const [k, v] of Object.entries(body.categories as Record<string, unknown>)) {
      const cid = asId(k); const mid = asId(v);
      if (cid && mid) next.categories[String(cid)] = mid;
    }
  }
  // Only videos can be a promo.
  const ids = [next.page, ...Object.values(next.categories)].filter((x): x is number => !!x);
  if (ids.length) {
    const ok = new Set((await prisma.freeMedia.findMany({ where: { id: { in: ids }, type: { in: ['video', 'reel'] } }, select: { id: true } })).map(r => r.id));
    if (ids.some(id => !ok.has(id))) return NextResponse.json({ error: 'البرومو لازم يكون فيديو من المكتبة' }, { status: 400 });
  }
  await prisma.setting.upsert({
    where: { key: MEDIA_PROMOS_KEY },
    create: { key: MEDIA_PROMOS_KEY, value: next },
    update: { value: next },
  });
  return NextResponse.json(next);
}
