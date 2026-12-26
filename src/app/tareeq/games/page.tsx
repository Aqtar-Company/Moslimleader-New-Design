import type { Metadata } from 'next';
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
    images: [{ url: 'https://moslimleader.com/games/rahima.webp', width: 1100, height: 514 }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['https://moslimleader.com/games/rahima.webp'] },
};

export default function TareeqGamesPage() {
  return <TareeqGamesClient />;
}
