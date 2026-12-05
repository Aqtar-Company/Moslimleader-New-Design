export const dynamic = 'force-dynamic';
import { loadMediaLibrary } from '@/lib/free-media-query';
import { buildId } from '@/lib/build-id';
import ZaeerApp from './ZaeerApp';

/** زئير — the library's AUDIO, plus its VIDEOS in their own tab, as an installable app. Same items as /media's «صوتيات». */
export default async function ZaeerPage() {
  const data = await loadMediaLibrary().catch(() => ({ items: [], categories: [] }));
  const items = data.items.filter(i => i.kind === 'audio');
  const categories = data.categories.filter(c => c.kind === 'audio');
  const videos = data.items.filter(i => i.kind === 'video');
  const videoCategories = data.categories.filter(c => c.kind === 'video');
  return <ZaeerApp items={items} categories={categories} videos={videos} videoCategories={videoCategories} version={buildId()} />;
}
