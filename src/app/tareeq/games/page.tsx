import type { Metadata } from 'next';
import { loadBoards } from '@/lib/tareeq-game-scores';
import TareeqGamesClient from './TareeqGamesClient';

export const dynamic = 'force-dynamic';

const title = 'ألعاب مسلم ليدر | طريق';
const description = 'ألعاب مسلم ليدر التربوية للأطفال، تعمل من المتصفح مباشرة ومجانًا.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: 'https://moslimleader.com/tareeq/games' },
  openGraph: {
    title, description, url: 'https://moslimleader.com/tareeq/games', siteName: 'مسلم ليدر', locale: 'ar_AR', type: 'website',
    images: [{ url: 'https://moslimleader.com/games/rahima-og.jpg', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['https://moslimleader.com/games/rahima-og.jpg'] },
};

export default async function TareeqGamesPage() {
  const { boards, signedIn } = await loadBoards();
  return <TareeqGamesClient boards={boards} signedIn={signedIn} />;
}
