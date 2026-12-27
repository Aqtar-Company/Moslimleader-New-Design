import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TAREEQ_GAMES } from '@/lib/tareeq-games';
import { loadBoards } from '@/lib/tareeq-game-scores';
import TareeqGamesClient from '../TareeqGamesClient';

export const dynamic = 'force-dynamic';

/** One game's own page: the link we publish. The game plays here, inside طريق. */
export function generateMetadata({ params }: { params: { id: string } }): Metadata {
  const game = TAREEQ_GAMES.find(g => g.id === params.id);
  if (!game) return {};
  const title = `لعبة ${game.ar.name} | طريق`, url = `https://moslimleader.com/tareeq/games/${game.id}`, image = `https://moslimleader.com${game.og}`;
  return {
    title: { absolute: title },
    description: game.ar.text,
    alternates: { canonical: url },
    openGraph: { title, description: game.ar.text, url, siteName: 'مسلم ليدر', locale: 'ar_AR', type: 'website', images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description: game.ar.text, images: [image] },
  };
}

export default async function TareeqGamePage({ params }: { params: { id: string } }) {
  if (!TAREEQ_GAMES.some(g => g.id === params.id)) notFound();
  const { boards, signedIn } = await loadBoards(params.id);
  return <TareeqGamesClient boards={boards} signedIn={signedIn} only={params.id} />;
}
