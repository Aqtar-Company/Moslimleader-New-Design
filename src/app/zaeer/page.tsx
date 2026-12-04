export const dynamic = 'force-dynamic';
import { loadMediaLibrary } from '@/lib/free-media-query';
import ZaeerApp from './ZaeerApp';

/** زئير — the library's AUDIO only, as an installable app. Same items as /media's «صوتيات». */
export default async function ZaeerPage() {
  const data = await loadMediaLibrary().catch(() => ({ items: [], categories: [] }));
  const items = data.items.filter(i => i.kind === 'audio');
  const categories = data.categories.filter(c => c.kind === 'audio');
  return <ZaeerApp items={items} categories={categories} />;
}
