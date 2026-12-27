import type { Metadata } from 'next';
import { getAuthUser } from '@/lib/jwt';
import { TAREEQ_GAMES } from '@/lib/tareeq-games';
import { gameToken, gameTop, myGameScore, type GameBoard } from '@/lib/tareeq-game-scores';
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

export default async function TareeqGamesPage() {
  const me = await getAuthUser().catch(() => null);
  const boards: Record<string, GameBoard> = {};
  await Promise.all(TAREEQ_GAMES.filter(g => g.score).map(async g => {
    const [top, mine, token] = await Promise.all([gameTop(g.id), me ? myGameScore(g.id, me.userId) : null, me ? gameToken(me.userId) : null]);
    boards[g.id] = { top, mine, token };
  }));
  return <TareeqGamesClient boards={boards} signedIn={!!me} />;
}
