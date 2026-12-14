export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { recordHit } from '@/lib/site-stats';

/**
 * POST { sid, view, last } — the page-view beacon (`VisitBeacon`). `view: true` counts a page
 * view (and a visitor once a day per browser); `view: false` is the heartbeat for «متصل الآن».
 * Answers `{ day }` for the browser to remember. Never fails loudly: a lost count must not
 * show anything to a visitor.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!checkRateLimit(`stats-hit:${ip}`, 90, 60_000).allowed) return NextResponse.json({ ok: false }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const sid = typeof body.sid === 'string' ? body.sid.slice(0, 40) : '';
  const last = typeof body.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.last) ? body.last : null;
  try {
    const day = await recordHit({ sid, view: body.view === true, last });
    return NextResponse.json({ day });
  } catch (err) {
    console.error('[stats/hit]', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
