export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePerm } from '@/lib/permissions';

/**
 * The admin's order of one shelf: PUT `{ ids: [first, second, …] }` writes sortOrder 1..n.
 * The first id is what /media plays when someone opens the shelf without choosing — the
 * DEFAULT item. A listener can still arrange the list for themselves (kept in their own
 * browser, MediaBrowser `ml-media-order`); this is only the order everyone starts from.
 */
export async function PUT(req: NextRequest) {
  const guard = await requirePerm(['free-media.write', 'books.write']);
  if ('response' in guard) return guard.response;
  const body = await req.json().catch(() => null);
  const ids: number[] = Array.isArray(body?.ids) ? body.ids.map(Number).filter(Number.isInteger) : [];
  if (!ids.length || ids.length > 1000 || new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: 'ترتيب غير صالح' }, { status: 400 });
  }
  const rows = await prisma.freeMedia.findMany({ where: { id: { in: ids } }, select: { id: true, categoryId: true } });
  if (rows.length !== ids.length) {
    return NextResponse.json({ error: 'بعض العناصر لم تعد موجودة — حدّث الصفحة ثم رتّب من جديد' }, { status: 409 });
  }
  if (new Set(rows.map(r => r.categoryId)).size !== 1 || rows[0].categoryId == null) {
    return NextResponse.json({ error: 'الترتيب يكون داخل تصنيف واحد' }, { status: 400 });
  }
  try {
    await prisma.$transaction(ids.map((id, i) => prisma.freeMedia.update({ where: { id }, data: { sortOrder: i + 1 } })));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[admin free-media order]', err);
    return NextResponse.json({ error: 'تعذّر حفظ الترتيب' }, { status: 500 });
  }
}
