'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Certainty, Hero } from '@/lib/heroes/types';
import HeroIcon from './HeroIcon';
import { mapSvg } from './HeroMap';
import './heroes.css';

const COLORS = [['كحلي', '#04142E'], ['ذهبي', '#C39A4E'], ['ذهبي فاتح', '#E2C07A'], ['ورق', '#F6ECDC'], ['عنابي', '#6E1216']];
const CERT: Record<Certainty, [string, string]> = { agreed: ['ثابت', '#2F6B3F'], approx: ['تقريبي', '#86621F'], disputed: ['مختلف فيه', '#6E1216'] };

/** For the designers of the printed product: reviewed text to copy, a true vector map, and what not to print. */
export default function DesignKit({ hero, land }: { hero: Hero; land: string }) {
  const t = (l: { ar: string }) => l.ar;
  const [copied, setCopied] = useState('');
  const copy = async (id: string, text: string) => {
    try { await navigator.clipboard.writeText(text); } catch {
      const a = document.createElement('textarea'); a.value = text; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove();
    }
    setCopied(id); setTimeout(() => setCopied(''), 1800);
  };
  const svg = (mode: 'blank' | 'answers') => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([mapSvg(hero, land, mode, t)], { type: 'image/svg+xml' }));
    a.download = `${hero.slug}-map-${mode}.svg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const blocks: [string, string][] = [
    ['الغلاف', [`رحلة بطل ${hero.number}`, t(hero.name), t(hero.tagline), `صفة البطل: ${t(hero.value.name)}`, t(hero.value.meaning), ...hero.facts.map(f => `${t(f.label)}: ${t(f.value)}`)].join('\n')],
    ['القصة', hero.story.map(s => `${t(s.title)}\n${t(s.text)}`).join('\n\n')],
    ['الموقف الذي ظهرت فيه الصفة', [t(hero.moment.title), t(hero.moment.situation), t(hero.moment.question), ...hero.moment.choices.map((c, i) => `${i + 1}. ${t(c.text)}`), '', `الإجابة: ${t(hero.moment.choices[0].reply)}`, t(hero.moment.lesson), hero.value.verse ? `﴿${hero.value.verse.text}﴾ ${t(hero.value.verse.ref)}` : ''].join('\n')],
    ['بطاقة الهوية (بالإجابات)', hero.identity.map(f => `${t(f.label)}: ${t(f.options[0])}`).join('\n')],
    ['محطات الخريطة بالترتيب', hero.map.stations.map((s, i) => `${i + 1}. ${t(hero.map.places.find(p => p.id === s.place)!.name)} — ${t(s.year)}`).join('\n')],
    ['الخط الزمني بالترتيب', hero.timeline.map((e, i) => `${i + 1}. ${t(e.title)} — ${t(e.year)}`).join('\n')],
    ['المحقّق الصغير', hero.detective.map(d => `${t(d.text)}\n(${d.established ? 'ثابت' : 'يحتاج إلى دليل'}) ${t(d.why)}`).join('\n\n')],
    ['هل تعلم؟', hero.didYouKnow.map(t).join('\n')],
    ['كلمات جديدة', hero.words.map(w => `${t(w.word)}: ${t(w.meaning)}`).join('\n')],
    ['أنا والبطل', [...hero.challenge.map(c => t(c.text)), '', 'اليوم أَعِد نفسي أن…', t(hero.reflection)].join('\n')],
  ];
  return (
    <div className="hj min-h-screen pt-28 pb-16" dir="rtl">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=El+Messiri:wght@500;600;700&display=swap" />
      <div className="max-w-4xl mx-auto px-4">
        <h1 className="ttl text-3xl sm:text-4xl">ملف المصمم: {t(hero.name)}</h1>
        <p className="mt-2 mb-5 max-w-2xl">النصوص هنا مُراجَعة. انسخها كما هي، ولا تأخذ نصاً من صورة مولّدة. الخريطة ملف SVG بسواحل حقيقية ومواقع حقيقية.</p>
        <div className="flex flex-wrap gap-3 mb-9">
          <button type="button" className="btn gold" onClick={() => svg('blank')}><HeroIcon name="download" className="w-5 h-5" />خريطة فارغة SVG</button>
          <button type="button" className="btn gold" onClick={() => svg('answers')}><HeroIcon name="download" className="w-5 h-5" />خريطة بالمسار SVG</button>
          <Link className="btn" href={`/heroes/${hero.slug}/print`}><HeroIcon name="print" className="w-5 h-5" />الصفحات الخمس</Link>
          <Link className="btn line" href={`/heroes/${hero.slug}`}>الرحلة التفاعلية</Link>
        </div>

        <h2 className="ttl text-2xl mb-3 text-[var(--maroon)]">راجعها قبل الطباعة</h2>
        <ul className="grid gap-2 mb-10">{hero.editorial.map((e, i) => <li key={i} className="flex gap-3 bg-[var(--card)] rounded-xl px-4 py-3"><HeroIcon name="search" className="w-5 h-5 mt-1 shrink-0 text-[var(--maroon)]" />{t(e)}</li>)}</ul>

        <h2 className="ttl text-2xl mb-3">النصوص</h2>
        <div className="grid gap-4 mb-10">
          {blocks.map(([title, text]) => (
            <section key={title} className="bg-[var(--card)] rounded-xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 mb-2"><h3 className="font-bold text-lg">{title}</h3><button type="button" className="btn line !min-h-11 !px-4" onClick={() => copy(title, text)}><HeroIcon name={copied === title ? 'check' : 'copy'} className="w-5 h-5" />{copied === title ? 'نُسخ' : 'انسخ'}</button></div>
              <p className="whitespace-pre-line leading-loose">{text}</p>
            </section>
          ))}
        </div>

        <h2 className="ttl text-2xl mb-3">الألوان والخط</h2>
        <div className="flex flex-wrap gap-3 mb-3">{COLORS.map(([n, c]) => <button key={c} type="button" onClick={() => copy(c, c)} className="text-center text-sm font-semibold"><span className="block w-24 h-16 rounded-xl border border-[#D8C39B] mb-1" style={{ background: c }} />{n}<br /><span dir="ltr">{copied === c ? 'نُسخ' : c}</span></button>)}</div>
        <p className="mb-10">العناوين: El Messiri. النصوص: Cairo. الخطّان مجانيان من Google Fonts.</p>

        <h2 className="ttl text-2xl mb-3">على أي مصدر بُني كل كلام</h2>
        <ul className="grid gap-2">{hero.sources.map((s, i) => <li key={i} className="bg-[var(--card)] rounded-xl px-4 py-3"><b>{s.claim}</b> <span className="text-sm font-bold" style={{ color: CERT[s.certainty][1] }}>({CERT[s.certainty][0]})</span><br />{s.from}</li>)}</ul>
      </div>
    </div>
  );
}
