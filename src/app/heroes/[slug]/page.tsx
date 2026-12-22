import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findHero } from '@/lib/heroes';
import { serverLang } from '@/lib/server-lang';
import HeroJourney from '@/components/heroes/HeroJourney';

export const dynamic = 'force-dynamic';

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const h = findHero(params.slug)?.hero;
  if (!h) return {};
  const k = serverLang();
  const title = k === 'en' ? `${h.name.en} — The Hero’s Journey` : `${h.name.ar} — رحلة بطل`;
  const description = k === 'en' ? `${h.tagline.en}. An interactive story, a map and games for children.` : `${h.tagline.ar}. قصة تفاعلية وخريطة وألعاب للأطفال.`;
  return { title, description, openGraph: { title, description, type: 'article', images: [{ url: `/heroes/${h.slug}/og.jpg`, width: 1200, height: 630 }] } };
}

export default function Page({ params }: { params: { slug: string } }) {
  const found = findHero(params.slug);
  if (!found) notFound();
  return <HeroJourney hero={found.hero} land={found.land} />;
}
