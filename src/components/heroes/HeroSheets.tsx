'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';
import type { Hero, HeroIconName, L } from '@/lib/heroes/types';
import HeroIcon from './HeroIcon';
import { mapSvg } from './HeroMap';
import { EMPTY, readProgress, shuffled, type Progress } from './progress';
import './heroes.css';

export type SheetMode = 'blank' | 'answers' | 'mine';

/**
 * The hero's file as five A4 sheets, in three editions from the same data: blank (the child
 * fills it in), the answer key (parents, teachers and designers), and «my file» — the
 * child's own answers from the interactive journey on this device.
 */
export default function HeroSheets({ hero, land, initial }: { hero: Hero; land: string; initial: SheetMode }) {
  const { lang } = useLang();
  const isEn = lang === 'en';
  const t = (l: L) => (isEn ? l.en : l.ar);
  const [mode, setMode] = useState<SheetMode>(initial);
  const [p, setP] = useState<Progress>(EMPTY);
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => { setP(readProgress(hero.slug)); }, [hero.slug]);
  useEffect(() => {
    const fit = () => setZoom(Math.min(1, (box.current?.clientWidth ?? 800) / 800));
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const key = mode === 'answers', mine = mode === 'mine';
  const Lines = ({ n, text }: { n: number; text?: string }) => (text ? <p className="ans" style={{ minHeight: `${n * 8.5}mm` }}>{text}</p> : <>{Array.from({ length: n }, (_, i) => <div key={i} className="dots" />)}</>);
  const Plate = ({ icon, l, red }: { icon: HeroIconName; l: L; red?: boolean }) => <div style={{ textAlign: 'center', marginBottom: '3mm' }}><span className={`plate ttl ${red ? 'red' : ''}`}><HeroIcon name={icon} className="w-5 h-5" />{t(l)}</span></div>;
  const Sheet = ({ n, title, sub, children }: { n: number; title?: L; sub?: L; children: React.ReactNode }) => (
    <div className="sheet"><div className="paper">
      <div className="ribbon"><div style={{ fontSize: '8pt', fontWeight: 700 }}>{t({ ar: 'رحلة بطل', en: 'Hero’s Journey' })}</div><div className="ttl" style={{ fontSize: '22pt', lineHeight: 1.1 }}>{hero.number}</div></div>
      {title && <header style={{ paddingInlineEnd: '34mm', minHeight: '20mm' }}><h2 className="ttl" style={{ fontSize: '27pt' }}>{t(title)}</h2>{sub && <p>{t(sub)}</p>}</header>}
      {children}<span className="no">0{n}</span>
    </div></div>
  );
  const cols = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5mm' } as const;
  const timed = key || (mine && p.done.timeline);

  return (
    <div className="hs pt-28 pb-10" dir={isEn ? 'ltr' : 'rtl'}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=El+Messiri:wght@500;600;700&display=swap" />
      <div className="bar hj max-w-[800px] mx-auto rounded-2xl p-4 mb-6 flex flex-wrap items-center gap-2">
        <Link href={`/heroes/${hero.slug}`} className="btn line" aria-label={t({ ar: 'رجوع إلى الرحلة', en: 'Back to the journey' })}><HeroIcon name="back" className="w-5 h-5" /></Link>
        {([['blank', { ar: 'فارغة للطفل', en: 'Blank' }], ['answers', { ar: 'مفتاح الإجابة', en: 'Answer key' }], ['mine', { ar: 'ملفي', en: 'My file' }]] as [SheetMode, L][]).map(([m, l]) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`btn ${mode === m ? '' : 'line'}`}>{t(l)}</button>
        ))}
        <button type="button" className="btn gold ms-auto" onClick={() => window.print()}><HeroIcon name="print" className="w-5 h-5" />{t({ ar: 'اطبع أو احفظ PDF', en: 'Print or save as PDF' })}</button>
      </div>

      <div ref={box} className="max-w-[800px] mx-auto"><div className="zoom" style={{ zoom }}>
        {/* 01 — cover */}
        <Sheet n={1}>
          <div style={{ textAlign: 'center' }}><h1 className="ttl" style={{ fontSize: '36pt' }}>{t({ ar: 'رحلة بطل', en: 'The Hero’s Journey' })}</h1>{!isEn && <p style={{ letterSpacing: '.25em', fontSize: '10pt', fontWeight: 700 }} dir="ltr">THE HERO’S JOURNEY</p>}</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={hero.cover} alt="" style={{ width: 'calc(100% + 20mm)', maxWidth: 'none', marginInline: '-10mm' }} />
          <div style={{ background: 'var(--navy)', color: 'var(--gold2)', textAlign: 'center', margin: '-5mm -10mm 0', padding: '5mm' }}><div className="ttl" style={{ fontSize: '40pt' }}>{t(hero.name)}</div><div style={{ color: '#fff' }}>{t(hero.tagline)}</div></div>
          <div style={{ background: 'var(--maroon)', color: '#fff', border: '.6mm solid var(--gold)', borderRadius: '3mm', padding: '4mm', textAlign: 'center' }}><div>{t({ ar: 'صفة البطل', en: 'The hero’s trait' })}</div><div className="ttl" style={{ fontSize: '30pt', color: 'var(--gold2)' }}>{t(hero.value.name)}</div><div>{t(hero.value.meaning)}</div></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', textAlign: 'center' }}>{hero.facts.map(f => <div key={f.icon}><HeroIcon name={f.icon} className="w-7 h-7 mx-auto" /><div style={{ fontSize: '10pt' }}>{t(f.label)}</div><b>{t(f.value)}</b></div>)}</div>
          <div className="box" style={{ marginTop: 'auto', display: 'flex', gap: '3mm', alignItems: 'end' }}><b>{t({ ar: 'اسمي:', en: 'My name:' })}</b><div style={{ flex: 1 }}>{mine && p.name ? <span className="ans">{p.name}</span> : <div className="dots" />}</div></div>
        </Sheet>

        {/* 02 — the story and the moment */}
        <Sheet n={2} title={{ ar: 'القصة', en: 'The story' }} sub={hero.tagline}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.65fr 1fr', gap: '5mm' }}>
            <div className="box" style={{ fontSize: isEn ? '9.6pt' : '10.8pt', lineHeight: 1.62 }}>{hero.story.map(s => <p key={s.title.ar} style={{ marginBottom: '1.6mm' }}><b style={{ color: 'var(--maroon)' }}>{t(s.title)}. </b>{t(s.text)}</p>)}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4mm' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={hero.scene} alt="" style={{ width: '100%', borderRadius: '2mm' }} />
              <div className="box" style={{ flex: 1, fontSize: '10.5pt' }}><Plate icon="star" l={{ ar: 'هل تعلم؟', en: 'Did you know?' }} />{hero.didYouKnow.map((d, i) => <p key={i} style={{ marginBottom: '2mm' }}>{t(d)}</p>)}</div>
            </div>
          </div>
          <div className="box" style={{ flex: 1 }}>
            <Plate icon="star" red l={{ ar: `موقف ظهر فيه ${hero.value.name.ar}`, en: `A moment of ${hero.value.name.en.toLowerCase()}` }} />
            <p>{t(hero.moment.situation)}</p>
            <p style={{ margin: '1.5mm 0', fontWeight: 700 }}>{t(hero.moment.question)}</p>
            {shuffled(hero.moment.choices, 5).map(c => <p key={c.text.ar} style={{ display: 'flex', gap: '2.5mm', alignItems: 'center' }}><span style={{ width: '4.5mm', height: '4.5mm', border: '.4mm solid var(--gold-ink)', display: 'inline-flex', background: '#fff', flexShrink: 0 }}>{(key || (mine && p.done.moment)) && c === hero.moment.choices[0] && <HeroIcon name="check" className="w-full h-full ans" />}</span>{t(c.text)}</p>)}
            {(key || (mine && p.done.moment)) && <p className="ans" style={{ marginTop: '1.5mm', fontSize: '10.5pt' }}>{t(hero.moment.choices[0].reply)}</p>}
          </div>
        </Sheet>

        {/* 03 — identity card and map */}
        <Sheet n={3} title={{ ar: 'بطاقة الهوية', en: 'Identity card' }} sub={{ ar: 'اقرأ القصة، ثم أكمل بيانات البطل.', en: 'Read the story, then complete the hero’s details.' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2.5mm 5mm' }}>
            {hero.identity.map((f, i) => (
              <div key={f.id} style={{ display: 'flex', border: '.4mm solid var(--gold)', borderRadius: '2mm', overflow: 'hidden', background: 'var(--card)', minHeight: '12mm', gridColumn: i === hero.identity.length - 1 && hero.identity.length % 2 ? '1 / -1' : undefined }}>
                <b style={{ background: 'var(--navy)', color: 'var(--gold2)', width: '34mm', display: 'flex', alignItems: 'center', gap: '2mm', paddingInline: '3mm', fontSize: '10.5pt', flexShrink: 0 }}><HeroIcon name={f.icon} className="w-4 h-4" />{t(f.label)}</b>
                <span className="ans" style={{ display: 'flex', alignItems: 'center', paddingInline: '3mm' }}>{(key || (mine && p.identity.includes(f.id))) && t(f.options[0])}</span>
              </div>
            ))}
          </div>
          <div className="box" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <Plate icon="map" red l={{ ar: 'خريطة رحلته', en: 'Map of the journey' }} />
            <p style={{ textAlign: 'center', marginBottom: '2mm' }}>{t({ ar: 'رقّم الأماكن بالترتيب، وارسم طريق البطل من أول مكان إلى آخر مكان.', en: 'Number the places in order, then draw the hero’s route from the first to the last.' })}</p>
            <div className="[&_svg]:w-full [&_svg]:h-full" style={{ height: '128mm' }} dangerouslySetInnerHTML={{ __html: mapSvg(hero, land, key || (mine && p.done.map) ? 'answers' : 'blank', t) }} />
          </div>
        </Sheet>

        {/* 04 — timeline, detective, words */}
        <Sheet n={4} title={{ ar: 'الخط الزمني', en: 'Timeline' }} sub={{ ar: 'ابدأ من اليمين: اكتب تحت كل رقم الحدث المناسب، ثم اكتب سنته.', en: 'Start from the left: write the right event under each number, then its year.' }}>
          {/* The numbers are printed and always run in reading order, with an arrow; only the events to choose from are shuffled. */}
          <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${hero.timeline.length},1fr)`, gap: '3mm', borderTop: '1mm solid var(--navy)', paddingTop: '4mm', marginInlineEnd: '3mm' }}>
            <span style={{ position: 'absolute', top: '-2.5mm', insetInlineEnd: '-3mm', borderBlock: '2mm solid transparent', borderInlineStart: '4mm solid var(--navy)' }} />
            {hero.timeline.map((e, i) => (
              <div key={e.id} style={{ textAlign: 'center', fontSize: '10.5pt', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2mm' }}>
                <span style={{ position: 'relative', width: '9mm', height: '9mm', borderRadius: '9mm', background: 'var(--navy)', color: '#fff', marginTop: '-9mm', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                {timed ? <><HeroIcon name={e.icon} className="w-9 h-9" /><b style={{ flex: 1 }}>{t(e.title)}</b></> : <span className="box" style={{ width: '100%', height: '17mm', padding: 0 }} />}
                <span className="box ans" style={{ width: '100%', minHeight: '9mm', padding: '1mm' }}>{timed ? t(e.year) : <span style={{ color: 'var(--gold-ink)', fontWeight: 400, fontSize: '9pt', float: 'inline-start', paddingInlineStart: '1mm' }}>{t({ ar: 'السنة:', en: 'Year:' })}</span>}</span>
              </div>))}
          </div>
          {!timed && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5mm 5mm', justifyContent: 'center', fontSize: '10.5pt' }}><b style={{ color: 'var(--maroon)' }}>{t({ ar: 'اختر من هذه الأحداث:', en: 'Choose from these events:' })}</b>
            {shuffled(hero.timeline, 10).map(e => <span key={e.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '1.5mm' }}><HeroIcon name={e.icon} className="w-5 h-5" />{t(e.title)}</span>)}</div>}
          <div className="box"><Plate icon="search" red l={{ ar: 'المحقّق الصغير', en: 'Little detective' }} />
            <p style={{ textAlign: 'center', marginBottom: '2mm' }}>{t({ ar: 'هل هذا ثابت في كتب التاريخ، أم حكاية مشهورة تحتاج إلى دليل؟', en: 'Established in the history books, or a famous tale that needs evidence?' })}</p>
            {hero.detective.map((d, i) => { const on = key || (mine && p.done.detective); return (
              <div key={i} style={{ borderBottom: '.2mm solid #D8C39B', padding: '1.4mm 0', fontSize: '10.5pt' }}><div style={{ display: 'flex', gap: '3mm' }}><span style={{ flex: 1, fontWeight: 600 }}>{t(d.text)}</span>
                {[true, false].map(v => <span key={String(v)} className={on && d.established === v ? 'ans' : ''} style={{ whiteSpace: 'nowrap' }}><span style={{ display: 'inline-block', width: '3.8mm', height: '3.8mm', border: '.4mm solid var(--gold-ink)', verticalAlign: 'middle', marginInlineEnd: '1.5mm', background: on && d.established === v ? 'var(--maroon)' : '#fff' }} />{t(v ? { ar: 'ثابت', en: 'Established' } : { ar: 'يحتاج دليلاً', en: 'Needs evidence' })}</span>)}</div>
                {on && <div style={{ fontSize: '9.5pt' }}>{t(d.why)}</div>}</div>); })}
          </div>
          <div style={{ ...cols, flex: 1 }}>
            <div className="box"><Plate icon="book" l={{ ar: 'كلمات جديدة', en: 'New words' }} />{hero.words.map((w, i) => <div key={i} style={{ display: 'flex', gap: '3mm', alignItems: 'end', marginBottom: '1.5mm', fontSize: '10.5pt' }}><b style={{ width: isEn ? '29mm' : '20mm', flexShrink: 0 }}>{t(w.word)}</b><div style={{ flex: 1 }}>{key || (mine && p.words.includes(i)) ? <span className="ans">{t(w.meaning)}</span> : <div className="dots" />}</div></div>)}</div>
            <div className="box" style={{ display: 'flex', flexDirection: 'column' }}><Plate icon="pencil" l={{ ar: 'ارسم رمزاً يعبّر عنه', en: 'Draw a symbol for him' }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <div style={{ flex: 1, minHeight: 0, border: '.3mm dashed var(--gold-ink)', background: '#fff' }}>{mine && p.drawing && <img src={p.drawing} alt="" style={{ width: '100%' }} />}</div></div>
          </div>
        </Sheet>

        {/* 05 — me and the hero */}
        <Sheet n={5} title={{ ar: 'أنا والبطل', en: 'Me & the hero' }} sub={{ ar: 'ليس الهدف أن نعرف الأبطال فقط، بل أن نتعلّم منهم ونسير على خطاهم.', en: 'The aim is not only to know heroes, but to learn from them.' }}>
          <div style={{ background: 'var(--navy)', color: '#fff', borderRadius: '3mm', border: '.5mm solid var(--gold)', textAlign: 'center', padding: '4mm' }}><div className="ttl" style={{ fontSize: '26pt', color: 'var(--gold2)' }}>{t(hero.value.name)}</div><div>{t(hero.moment.lesson)}</div>{hero.value.verse && <div style={{ fontSize: '14pt', marginTop: '1mm' }}><bdi dir="rtl" lang="ar" className="verse">﴿{hero.value.verse.text}﴾</bdi> <small>{t(hero.value.verse.ref)}</small></div>}</div>
          <div style={cols}>
            <div className="box"><Plate icon="flag" red l={{ ar: 'تحدّي البطل', en: 'Hero’s challenge' }} />{hero.challenge.map((c, i) => <p key={i} style={{ display: 'flex', alignItems: 'center', gap: '2.5mm', padding: '2mm 0', borderBottom: '.2mm solid #D8C39B', fontSize: '10.5pt' }}><span style={{ width: '5mm', height: '5mm', border: '.4mm solid var(--gold-ink)', background: '#fff', flexShrink: 0 }}>{mine && p.challenge[i] && <HeroIcon name="check" className="w-full h-full ans" />}</span>{t(c.text)}<HeroIcon name={c.icon} className="w-5 h-5 ms-auto shrink-0" /></p>)}</div>
            <div className="box"><Plate icon="hand" l={{ ar: 'كيف أطبّق هذه الصفة؟', en: 'How do I apply it?' }} />{([['home', { ar: 'في البيت', en: 'At home' }], ['school', { ar: 'في المدرسة', en: 'At school' }], ['friends', { ar: 'مع أصدقائي', en: 'With my friends' }]] as ['home' | 'school' | 'friends', L][]).map(([k, l]) => <div key={k} style={{ marginBottom: '2mm' }}><b style={{ display: 'flex', gap: '2mm', alignItems: 'center' }}><HeroIcon name={k} className="w-5 h-5" />{t(l)}</b><Lines n={1} text={mine ? p.apply[k] : ''} /></div>)}</div>
          </div>
          <div className="box"><Plate icon="pencil" red l={{ ar: 'وعد لنفسي', en: 'A promise to myself' }} /><b>{t({ ar: 'اليوم أَعِد نفسي أن…', en: 'Today I promise myself to…' })}</b><Lines n={2} text={mine ? p.promise : ''} /></div>
          <div style={{ ...cols, flex: 1, alignItems: 'stretch' }}>
            <div className="box" style={{ textAlign: 'center' }}><Plate icon="star" l={{ ar: 'قيّم نفسك', en: 'Rate yourself' }} /><p>{t({ ar: 'لوّن عدد النجوم التي تستحقها هذا الأسبوع.', en: 'Colour the stars you earned this week.' })}</p><div style={{ display: 'flex', justifyContent: 'center', gap: '2mm', color: 'var(--gold)' }}>{[1, 2, 3, 4, 5].map(n => <HeroIcon key={n} name="star" className="w-9 h-9" filled={mine && p.rating >= n} />)}</div></div>
            <div className="box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}><p className="ttl" style={{ fontSize: '15pt' }}>{t(hero.reflection)}</p></div>
          </div>
        </Sheet>
      </div></div>
    </div>
  );
}
