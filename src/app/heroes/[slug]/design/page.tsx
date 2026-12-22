import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findHero } from '@/lib/heroes';
import DesignKit from '@/components/heroes/DesignKit';

export const dynamic = 'force-dynamic';
// For the design team: reached by its link, never listed or indexed.
export const metadata: Metadata = { title: 'ملف المصمم — رحلة بطل', robots: { index: false, follow: false } };

export default function Page({ params }: { params: { slug: string } }) {
  const found = findHero(params.slug);
  if (!found) notFound();
  return <DesignKit hero={found.hero} land={found.land} />;
}
