export const dynamic = 'force-dynamic';
import { loadMediaLibrary } from '@/lib/free-media-query';
import { buildId } from '@/lib/build-id';
import { getAuthUser } from '@/lib/jwt';
import { reactionSummaries, commentCounts } from '@/lib/free-media-social';
import ZaeerApp, { type Social } from './ZaeerApp';

/** زئير — the library's AUDIO, plus its VIDEOS in their own tab, as an installable app. Same items as /media's «صوتيات». */
export default async function ZaeerPage() {
  const data = await loadMediaLibrary().catch(() => ({ items: [], categories: [] }));
  const items = data.items.filter(i => i.kind === 'audio');
  const categories = data.categories.filter(c => c.kind === 'audio');
  const videos = data.items.filter(i => i.kind === 'video');
  const videoCategories = data.categories.filter(c => c.kind === 'video');
  // Reactions and comment counts — the SAME ones /media and طريق show (one discussion post
  // per item). Two grouped queries for the whole library; a failure only hides the numbers.
  const ids = [...items, ...videos].map(i => i.id);
  const viewer = await getAuthUser().catch(() => null);
  const [rs, cs] = await Promise.all([
    reactionSummaries(ids, viewer?.userId ?? null).catch(() => null),
    commentCounts(ids).catch(() => null),
  ]);
  const social: Record<number, Social> = {};
  if (rs && cs) for (const id of ids) social[id] = { r: rs.get(id) ?? { counts: {}, total: 0, mine: null }, c: cs.get(id) ?? 0 };
  return <ZaeerApp items={items} categories={categories} videos={videos} videoCategories={videoCategories} version={buildId()} social={social} />;
}
