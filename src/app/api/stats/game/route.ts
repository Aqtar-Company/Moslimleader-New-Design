export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { recordPlay } from '@/lib/game-stats';
import { TAREEQ_GAMES } from '@/lib/tareeq-games';

// Called by the games on aqtardesign.com. No cookies are read, so any origin may ask.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: CORS });

export function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }); }

// POST { game, last, days } — a level was started. Answers { day, days } for the browser to keep.
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!checkRateLimit(`game-play:${ip}`, 40, 60_000).allowed) return reply({ ok: false }, 429);
  const body = await req.json().catch(() => null) as { game?: unknown; last?: unknown; days?: unknown } | null;
  const game = String(body?.game ?? '');
  if (!TAREEQ_GAMES.some(g => g.id === game)) return reply({ ok: false }, 400);
  const last = typeof body?.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.last) ? body.last : null;
  const days = Math.min(9999, Math.max(0, Math.floor(Number(body?.days) || 0)));
  try {
    return reply(await recordPlay(game, last, days));
  } catch (err) {
    console.error('[stats/game]', err);
    return reply({ ok: false }, 500);
  }
}
