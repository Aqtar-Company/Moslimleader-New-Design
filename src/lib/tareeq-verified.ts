import { prisma } from '@/lib/prisma';

/**
 * The verified accounts of طريق, as one small map { userId: label }.
 *
 * The mark is drawn by the client from this map, keyed by the user id every payload already
 * carries — NOT by adding a field to the ~50 user selects that feed cards, comments, chats and
 * search (a parallel field on all of them is the plumbing that has gone wrong twice; see
 * `tareeqGender` in the schema). Verified accounts are few and set by hand, so the whole
 * list is cheap to send.
 */
let cache: { at: number; map: Record<string, string> } | null = null;
const TTL = 5 * 60_000;

export async function verifiedMap(): Promise<Record<string, string>> {
  if (cache && Date.now() - cache.at < TTL) return cache.map;
  const rows = await prisma.user.findMany({
    where: { tareeqVerified: true },
    select: { id: true, tareeqVerifiedLabel: true },
    take: 2000,
  });
  const map: Record<string, string> = {};
  for (const r of rows) map[r.id] = r.tareeqVerifiedLabel ?? '';
  cache = { at: Date.now(), map };
  return map;
}

/** Called when an admin grants or removes a mark, so the change shows within the next fetch. */
export function forgetVerified() { cache = null; }
