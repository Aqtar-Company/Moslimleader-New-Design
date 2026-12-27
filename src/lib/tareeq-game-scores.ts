import { SignJWT, jwtVerify } from 'jose';
import { createHash } from 'node:crypto';
import { prisma } from './prisma';
import { getAuthUser } from './jwt';
import { TAREEQ_GAMES } from './tareeq-games';

/**
 * Scores of the Moslim Leader games. The games run on another domain, where the member's
 * session cookie does not go, so /tareeq/games hands the game a token that says which account
 * is playing. It can do one thing: post that account's score.
 *
 * The scores come from the browser, so a determined person can forge one. They are clamped to
 * what the game can give and decide nothing but this list; do not attach a prize to them.
 */
export interface GameBoard { top: { name: string; score: number }[]; mine: { score: number; rank: number } | null; token: string | null }

/**
 * NOT the session secret itself: verifyToken() accepts any JWT signed with JWT_SECRET, so a
 * game token signed with it could be put in the ml_auth cookie and pass as a login.
 */
function gameSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET environment variable is not set');
  return createHash('sha256').update(`tareeq-game-score|${secret ?? 'dev-only'}`).digest();
}

export async function gameToken(userId: string): Promise<string> {
  return new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setAudience('game-score').setIssuedAt().setExpirationTime('90d').sign(gameSecret());
}

export async function readGameToken(token: string): Promise<string | null> {
  try { return (await jwtVerify(token, gameSecret(), { audience: 'game-score', algorithms: ['HS256'] })).payload.sub ?? null; } catch { return null; }
}

/** The best three. First names only: many of the players are children. Empty if the table is not there yet. */
export async function gameTop(game: string): Promise<GameBoard['top']> {
  try {
    const rows = await prisma.tareeqGameScore.findMany({
      where: { game, total: { gt: 0 }, user: { tareeqSuspended: false } },
      orderBy: [{ total: 'desc' }, { reachedAt: 'asc' }], take: 3,
      select: { total: true, user: { select: { name: true } } },
    });
    return rows.map(r => ({ name: r.user.name.trim().split(/\s+/)[0].slice(0, 20) || 'طريق', score: r.total }));
  } catch (err) { console.error('[game scores]', err); return []; }
}

export async function myGameScore(game: string, userId: string): Promise<GameBoard['mine']> {
  try {
    const me = await prisma.tareeqGameScore.findUnique({ where: { userId_game: { userId, game } }, select: { total: true, reachedAt: true } });
    if (!me?.total) return null;
    const ahead = await prisma.tareeqGameScore.count({ where: { game, user: { tareeqSuspended: false }, OR: [{ total: { gt: me.total } }, { total: me.total, reachedAt: { lt: me.reachedAt } }] } });
    return { score: me.total, rank: ahead + 1 };
  } catch (err) { console.error('[game scores]', err); return null; }
}

/** The levels that make sense for this game, each clamped. Null when the game keeps no scores. */
export function cleanLevels(game: string, raw: unknown): Record<string, number> | null {
  const rule = TAREEQ_GAMES.find(g => g.id === game)?.score;
  if (!rule || !raw || typeof raw !== 'object') return null;
  const out: Record<string, number> = {};
  for (let n = 1; n <= rule.levels; n++) {
    const v = (raw as Record<string, unknown>)[n];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[n] = Math.min(rule.maxPerLevel, Math.round(v));
  }
  return out;
}

/** Keeps the best of each level, so playing again never lowers a score. */
export async function saveScore(game: string, userId: string, levels: Record<string, number>): Promise<number> {
  return prisma.$transaction(async tx => {
    const old = await tx.tareeqGameScore.findUnique({ where: { userId_game: { userId, game } }, select: { levels: true, total: true } });
    const best: Record<string, number> = { ...(old?.levels as Record<string, number> | undefined) };
    for (const [n, v] of Object.entries(levels)) best[n] = Math.max(best[n] ?? 0, v);
    const total = Object.values(best).reduce((a, b) => a + b, 0);
    if (old && total <= old.total) return old.total;
    await tx.tareeqGameScore.upsert({ where: { userId_game: { userId, game } }, create: { userId, game, levels: best, total }, update: { levels: best, total, reachedAt: new Date() } });
    return total;
  });
}

/** What the games page and a game's own page show: top three, the member's own score, their token. */
export async function loadBoards(only?: string): Promise<{ boards: Record<string, GameBoard>; signedIn: boolean }> {
  const me = await getAuthUser().catch(() => null);
  const boards: Record<string, GameBoard> = {};
  await Promise.all(TAREEQ_GAMES.filter(g => g.score && (!only || g.id === only)).map(async g => {
    const [top, mine, token] = await Promise.all([gameTop(g.id), me ? myGameScore(g.id, me.userId) : null, me ? gameToken(me.userId) : null]);
    boards[g.id] = { top, mine, token };
  }));
  return { boards, signedIn: !!me };
}
