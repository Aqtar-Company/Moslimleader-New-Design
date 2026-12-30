/**
 * How many people play the free games. Server-only (Prisma).
 *
 * The games post here when a player starts a level. The browser remembers the last day it played
 * and on how many days it has played, so nothing that identifies a child is sent or stored, and
 * each sum below counts a browser once. One child on two devices is two players; two children on
 * one phone are one.
 */
import { prisma } from '@/lib/prisma';
import { cairoDay } from '@/lib/cairo-day';
import { TAREEQ_GAMES } from '@/lib/tareeq-games';

export type GameStats = {
  id: string; since: string;
  /** Everyone who ever started a level. */
  players: number;
  today: number; month: number;
  /** Played on two days or more, and on three days or more. */
  returned: number; regular: number;
  plays: number;
};

/** `last`: the day this browser last played, `days`: on how many days. Returns both, updated. */
export async function recordPlay(game: string, last: string | null, days: number): Promise<{ day: string; days: number }> {
  const day = cairoDay();
  // A clock or a value from the future would never be counted again.
  const prev = last && last <= day ? last : null;
  const isNew = prev !== day, n = isNew ? (prev ? Math.max(1, days) : 0) + 1 : Math.max(1, days);
  const players = isNew ? 1 : 0, fresh = prev ? 0 : 1, monthly = prev?.slice(0, 7) === day.slice(0, 7) ? 0 : 1;
  const returned = isNew && n === 2 ? 1 : 0, regular = isNew && n === 3 ? 1 : 0;
  await prisma.$executeRaw`INSERT INTO \`GamePlayDay\` (day, game, plays, players, fresh, monthly, returned, regular)
    VALUES (${day}, ${game}, 1, ${players}, ${fresh}, ${monthly}, ${returned}, ${regular})
    ON DUPLICATE KEY UPDATE plays = plays + 1, players = players + ${players}, fresh = fresh + ${fresh},
      monthly = monthly + ${monthly}, returned = returned + ${returned}, regular = regular + ${regular}`;
  return { day, days: n };
}

export async function getGameStats(): Promise<GameStats[]> {
  const day = cairoDay();
  const [all, today, month] = await Promise.all([
    prisma.gamePlayDay.groupBy({ by: ['game'], _sum: { plays: true, fresh: true, returned: true, regular: true }, _min: { day: true } }),
    prisma.gamePlayDay.findMany({ where: { day }, select: { game: true, players: true } }),
    prisma.gamePlayDay.groupBy({ by: ['game'], where: { day: { startsWith: day.slice(0, 7) } }, _sum: { monthly: true } }),
  ]);
  return TAREEQ_GAMES.flatMap(g => {
    const a = all.find(r => r.game === g.id);
    return a ? [{
      id: g.id, since: a._min.day ?? day, players: a._sum.fresh ?? 0,
      today: today.find(r => r.game === g.id)?.players ?? 0, month: month.find(r => r.game === g.id)?._sum.monthly ?? 0,
      returned: a._sum.returned ?? 0, regular: a._sum.regular ?? 0, plays: a._sum.plays ?? 0,
    }] : [];
  });
}
