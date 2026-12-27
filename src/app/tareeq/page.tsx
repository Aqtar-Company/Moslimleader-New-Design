export const dynamic = 'force-dynamic';
import type { Metadata } from 'next';
import TareeqClient from './TareeqClient';
import TareeqGatePage from '@/components/tareeq/TareeqGatePage';
import { getAuthUser } from '@/lib/jwt';
import { forYouPage, loadFeedExclusions } from '@/lib/tareeq-feed';

export const metadata: Metadata = {
  title: 'طريق',
  description: 'وَبِالنَّجْمِ هُمْ يَهْتَدُونَ — شارك تجربتك واترك علامة يهتدي بها غيرك',
  openGraph: {
    title: 'طريق',
    description: 'وَبِالنَّجْمِ هُمْ يَهْتَدُونَ — شارك تجربتك واترك علامة يهتدي بها غيرك',
    url: 'https://moslimleader.com/tareeq',
    siteName: 'مسلم ليدر',
    locale: 'ar_AR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'طريق',
    description: 'وَبِالنَّجْمِ هُمْ يَهْتَدُونَ — شارك تجربتك واترك علامة يهتدي بها غيرك',
  },
};

export default async function TareeqPage() {
  // A guest gets a page about طريق, not a jump to a login form: link previews and Facebook's
  // checker open this address signed out, and a bare login form is what a phishing page looks like.
  const viewer = await getAuthUser().catch(() => null);
  if (!viewer) return <TareeqGatePage />;

  let initialPosts: any[] = [];
  let initialCursor: string | null = null;

  // The first page of «لك», ranked for THIS reader with their blocks, mutes and hidden
  // posts applied — the same function the client calls for every page after it. This
  // used to be a plain newest-first query with no exclusions: the tab said «لك» while the
  // screen showed «جديد», and a post hidden a moment ago reappeared on reload.
  try {
    const viewerId = viewer.userId;
    const excl = await loadFeedExclusions(viewerId);
    const page = await forYouPage({ viewerId, limit: 12, excl });
    initialPosts = page.posts;
    initialCursor = page.nextCursor;
  } catch { /* show empty state; the client can still load */ }

  return (
    <TareeqClient
      initialPosts={initialPosts.map(p => ({
        ...p,
        createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
        postUpdateAt: p.postUpdateAt instanceof Date ? p.postUpdateAt.toISOString() : (p.postUpdateAt ?? null),
      }))}
      initialCursor={initialCursor}
    />
  );
}
