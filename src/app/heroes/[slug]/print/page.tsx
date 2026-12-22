import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findHero } from '@/lib/heroes';
import HeroSheets, { type SheetMode } from '@/components/heroes/HeroSheets';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'رحلة بطل — نسخة للطباعة', robots: { index: false } };

export default function Page({ params, searchParams }: { params: { slug: string }; searchParams: { v?: string } }) {
  const found = findHero(params.slug);
  if (!found) notFound();
  const mode: SheetMode = searchParams.v === 'answers' || searchParams.v === 'mine' ? searchParams.v : 'blank';
  return <HeroSheets hero={found.hero} land={found.land} initial={mode} />;
}
