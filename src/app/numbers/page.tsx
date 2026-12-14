export const dynamic = 'force-dynamic';
import type { Metadata } from 'next';
import { getSiteStats, type SiteStats } from '@/lib/site-stats';
import { serverLang } from '@/lib/server-lang';
import NumbersClient from './NumbersClient';

export async function generateMetadata(): Promise<Metadata> {
  const en = serverLang() === 'en';
  return {
    title: en ? 'Moslim Leader in numbers' : 'أرقام مسلم ليدر',
    description: en
      ? 'Live numbers: visitors, readers and buyers of our publications, members and countries.'
      : 'أرقام مباشرة: الزوار، ومن اقتنوا إصداراتنا، والأعضاء، والدول التي نصل إليها.',
  };
}

/** «أرقام مسلم ليدر» — live counts (src/lib/site-stats.ts), refreshed in the page every 30 s. */
export default async function NumbersPage() {
  const initial: SiteStats | null = await getSiteStats().catch(err => { console.error('[numbers]', err); return null; });
  return <NumbersClient initial={initial} />;
}
