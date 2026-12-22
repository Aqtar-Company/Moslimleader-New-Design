import type { Metadata } from 'next';
import { heroes } from '@/lib/heroes';
import { serverLang } from '@/lib/server-lang';
import HeroesIndex from './HeroesIndex';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  const en = serverLang() === 'en';
  const title = en ? 'The Hero’s Journey — interactive stories of Muslim heroes for children' : 'رحلة بطل — قصص أبطال المسلمين التفاعلية للأطفال';
  const description = en ? 'Read the story, complete the hero’s card, trace the route on the map and earn the medal. Free, and printable.' : 'اقرأ القصة، وأكمل بطاقة البطل، وارسم طريقه على الخريطة، واحصل على الوسام. مجاناً، مع نسخة للطباعة.';
  return { title, description, openGraph: { title, description, type: 'website', images: heroes[0] ? [heroes[0].cover.replace('cover.webp', 'og.jpg')] : [] } };
}

export default function Page() {
  return <HeroesIndex heroes={heroes.map(({ slug, number, name, tagline, cover, value }) => ({ slug, number, name, tagline, cover, value }))} />;
}
