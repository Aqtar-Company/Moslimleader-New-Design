'use client';

import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';
import type { Hero, L } from '@/lib/heroes/types';
import HeroIcon from '@/components/heroes/HeroIcon';
import '@/components/heroes/heroes.css';

export default function HeroesIndex({ heroes }: { heroes: Pick<Hero, 'slug' | 'number' | 'name' | 'tagline' | 'cover' | 'value'>[] }) {
  const { lang } = useLang();
  const isEn = lang === 'en';
  const t = (l: L) => (isEn ? l.en : l.ar);
  return (
    <div className="hj min-h-screen pt-28 pb-16" dir={isEn ? 'ltr' : 'rtl'}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=El+Messiri:wght@500;600;700&display=swap" />
      <div className="max-w-5xl mx-auto px-4">
        <header className="text-center max-w-2xl mx-auto mb-9">
          <h1 className="ttl text-4xl sm:text-5xl">{t({ ar: 'رحلة بطل', en: 'The Hero’s Journey' })}</h1>
          <p className="mt-3 text-lg">{t({ ar: 'اقرأ قصة البطل، وأكمل بطاقته، وارسم طريقه على الخريطة، وتعلّم الصفة التي صنعت أهم موقف في حياته.', en: 'Read a hero’s story, complete their card, trace their route on the map, and learn the trait behind the greatest moment of their life.' })}</p>
        </header>
        <div className="grid sm:grid-cols-2 gap-8">
          {heroes.map(h => (
            <Link key={h.slug} href={`/heroes/${h.slug}`} className="frame overflow-hidden block group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={h.cover} alt="" width={1206} height={573} className="w-full h-auto" />
              <div className="bg-[var(--navy)] text-white p-5">
                <span className="text-sm text-[var(--gold2)] font-bold">{h.number}</span>
                <h2 className="ttl text-3xl text-[var(--gold2)]">{t(h.name)}</h2>
                <p>{t(h.tagline)}</p>
                <p className="mt-4 flex items-center justify-between"><span className="bg-[var(--maroon)] rounded-lg px-4 py-1 font-bold">{t(h.value.name)}</span><span className="flex items-center gap-2 font-bold">{t({ ar: 'ابدأ الرحلة', en: 'Start the journey' })}<HeroIcon name="forward" className="w-5 h-5" /></span></p>
              </div>
            </Link>
          ))}
          <div className="rounded-[18px] border-2 border-dashed border-[var(--gold)] p-8 flex flex-col items-center justify-center text-center gap-3 min-h-48">
            <HeroIcon name="mountain" className="w-12 h-12 text-[var(--gold-ink)]" />
            <p className="ttl text-2xl">{t({ ar: 'أبطال آخرون في الطريق', en: 'More heroes are on the way' })}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
