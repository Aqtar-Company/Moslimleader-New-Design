export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { tareeqRateLimit } from '@/lib/tareeq-guard';
import { TAREEQ_GAMES } from '@/lib/tareeq-games';
import { cleanLevels, gameTop, readGameToken, saveScore } from '@/lib/tareeq-game-scores';

// Read by the games on aqtardesign.com. No cookies are read here, so any origin may ask.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: CORS });

export function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }); }

// GET /api/tareeq/games/score?game=rahima — the best three
export async function GET(req: NextRequest) {
  const game = req.nextUrl.searchParams.get('game') ?? '';
  if (!TAREEQ_GAMES.some(g => g.id === game && g.score)) return reply({ top: [] }, 404);
  return reply({ top: await gameTop(game) });
}

// POST { game, token, levels: { "1": 820, … } }
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { game?: unknown; token?: unknown; levels?: unknown } | null;
  const game = String(body?.game ?? '');
  const levels = cleanLevels(game, body?.levels);
  if (!levels || !Object.keys(levels).length) return reply({ error: 'bad score' }, 400);

  const userId = await readGameToken(String(body?.token ?? ''));
  const user = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { tareeqSuspended: true } }) : null;
  if (!userId || !user || user.tareeqSuspended) return reply({ error: 'sign in' }, 401);

  const rl = await tareeqRateLimit('game-score', userId, 60, 60 * 60 * 1000);
  if (!rl.allowed) return reply({ error: 'later' }, 429);
  return reply({ total: await saveScore(game, userId, levels) });
}
