'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';
import type { Hero, HeroIconName, L } from '@/lib/heroes/types';
import HeroIcon from './HeroIcon';
import HeroMap from './HeroMap';
import DrawPad from './DrawPad';
import { drawMedal } from './medal';
import { shuffled, useProgress, type Progress } from './progress';
import './heroes.css';

type T = (l: L) => string;
type StageProps = { hero: Hero; t: T; p: Progress; update: (x: Partial<Progress> | ((q: Progress) => Partial<Progress>)) => void; finish: (id: string) => void };

const STAGES: { id: string; icon: HeroIconName; label: L }[] = [
  { id: 'story', icon: 'book', label: { ar: 'القصة', en: 'Story' } },
  { id: 'moment', icon: 'star', label: { ar: 'الموقف', en: 'The moment' } },
  { id: 'identity', icon: 'user', label: { ar: 'بطاقة الهوية', en: 'ID card' } },
  { id: 'map', icon: 'map', label: { ar: 'الخريطة', en: 'Map' } },
  { id: 'timeline', icon: 'clock', label: { ar: 'الخط الزمني', en: 'Timeline' } },
  { id: 'detective', icon: 'search', label: { ar: 'المحقّق الصغير', en: 'Little detective' } },
  { id: 'me', icon: 'hand', label: { ar: 'أنا والبطل', en: 'Me & the hero' } },
];

export default function HeroJourney({ hero, land }: { hero: Hero; land: string }) {
  const { lang } = useLang();
  const isEn = lang === 'en';
  const t: T = l => (isEn ? l.en : l.ar);
  const { p, ready, update, finish, reset } = useProgress(hero.slug);
  const top = useRef<HTMLDivElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // stage 0 = cover, 1..7 = STAGES, 8 = medal
  const go = (stage: number) => {
    update({ stage });
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };
  const stage = ready ? p.stage : 0;
  const cur = STAGES[stage - 1];
  const doneCount = STAGES.filter(s => p.done[s.id]).length;
  const allDone = doneCount === STAGES.length;
  const sp: StageProps = { hero, t, p, update, finish };

  return (
    <div className="hj min-h-screen pt-28 pb-16" dir={isEn ? 'ltr' : 'rtl'}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=El+Messiri:wght@500;600;700&display=swap" />
      <div ref={top} className="max-w-3xl mx-auto px-4 scroll-mt-28">
        {stage === 0 && <Cover hero={hero} t={t} p={p} update={update} started={doneCount > 0} onStart={() => go(Math.max(1, STAGES.findIndex(s => !p.done[s.id]) + 1))} />}

        {stage > 0 && (
          <>
            <div className="flex items-center justify-between gap-3 mb-3">
              <button type="button" onClick={() => go(0)} className="flex items-center gap-2 font-bold min-h-11"><HeroIcon name="back" className="w-5 h-5" />{t(hero.name)}</button>
              <span className="text-sm font-semibold text-[var(--gold-ink)]"><bdi dir="ltr">{doneCount} / {STAGES.length}</bdi></span>
            </div>
            <nav aria-label={t({ ar: 'مراحل الرحلة', en: 'Stages of the journey' })} className="flex justify-between gap-1 mb-7">
              {STAGES.map((s, i) => (
                <button key={s.id} type="button" onClick={() => go(i + 1)} aria-current={stage === i + 1 ? 'step' : undefined} aria-label={t(s.label)} title={t(s.label)}
                  className={`relative flex-1 h-11 max-w-16 rounded-xl flex items-center justify-center border-[1.5px] transition ${stage === i + 1 ? 'bg-[var(--navy)] text-[var(--gold2)] border-[var(--navy)]' : p.done[s.id] ? 'bg-[var(--gold)] text-[var(--navy)] border-[var(--gold)]' : 'bg-[var(--card)] text-[var(--gold-ink)] border-[#E3D3B4]'}`}>
                  <HeroIcon name={p.done[s.id] && stage !== i + 1 ? 'check' : s.icon} className="w-5 h-5" />
                </button>
              ))}
            </nav>
          </>
        )}

        {cur && (
          <section key={cur.id} className="in">
            <h1 className="ttl text-3xl sm:text-4xl text-center mb-5">{t(cur.label)}</h1>
            {cur.id === 'story' && <Story {...sp} />}
            {cur.id === 'moment' && <Moment {...sp} />}
            {cur.id === 'identity' && <Identity {...sp} />}
            {cur.id === 'map' && <MapStage {...sp} land={land} />}
            {cur.id === 'timeline' && <Timeline {...sp} />}
            {cur.id === 'detective' && <Detective {...sp} />}
            {cur.id === 'me' && <Me {...sp} />}
            <div className="mt-8 flex justify-between gap-3">
              <button type="button" className="btn line" onClick={() => go(stage - 1)}><HeroIcon name="back" className="w-5 h-5" />{t({ ar: 'السابق', en: 'Back' })}</button>
              <button type="button" className={`btn ${p.done[cur.id] ? 'gold' : ''}`} onClick={() => go(stage + 1)}>
                {t(stage === STAGES.length ? { ar: 'وسام الرحلة', en: 'Your medal' } : STAGES[stage].label)}<HeroIcon name="forward" className="w-5 h-5" />
              </button>
            </div>
          </section>
        )}

        {stage === STAGES.length + 1 && <Medal {...sp} isEn={isEn} allDone={allDone} missing={STAGES.map((s, i) => ({ ...s, i: i + 1 })).filter(s => !p.done[s.id])} go={go} />}

        <footer className="mt-12 pt-5 border-t border-[#E3D3B4] text-sm flex flex-wrap items-center justify-between gap-3">
          <span className="max-w-md">{t({ ar: 'ما يكتبه الطفل ويرسمه هنا يبقى على هذا الجهاز فقط.', en: 'What your child writes and draws stays on this device only.' })}</span>
          <span className="flex gap-4 font-bold">
            <Link href={`/heroes/${hero.slug}/print`} className="flex items-center gap-1.5 min-h-11"><HeroIcon name="print" className="w-5 h-5" />{t({ ar: 'نسخة للطباعة', en: 'Printable version' })}</Link>
            {doneCount > 0 && (
              <button type="button" className="flex items-center gap-1.5 min-h-11 text-[var(--maroon)]" onBlur={() => setConfirmReset(false)}
                onClick={() => { if (!confirmReset) { setConfirmReset(true); return; } reset(); setConfirmReset(false); go(0); }}>
                <HeroIcon name="undo" className="w-5 h-5" />{t(confirmReset ? { ar: 'اضغط مرة أخرى للمسح', en: 'Press again to erase' } : { ar: 'ابدأ من جديد', en: 'Start over' })}
              </button>
            )}
          </span>
        </footer>
      </div>
    </div>
  );
}

function Cover({ hero, t, p, update, started, onStart }: { hero: Hero; t: T; p: Progress; update: StageProps['update']; started: boolean; onStart: () => void }) {
  return (
    <section className="frame overflow-hidden in">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={hero.cover} alt={t(hero.name)} width={1206} height={573} className="w-full h-auto block" />
        <span className="absolute top-0 end-4 bg-[var(--navy)] text-[var(--gold2)] text-center px-3 pt-2 pb-5 [clip-path:polygon(0_0,100%_0,100%_80%,50%_100%,0_80%)]">
          <span className="block text-[11px] font-bold">{t({ ar: 'رحلة بطل', en: 'Hero’s Journey' })}</span>
          <b className="ttl text-3xl leading-none">{hero.number}</b>
        </span>
      </div>
      <div className="bg-[var(--navy)] text-center text-white px-5 pt-6 pb-7">
        <h1 className="ttl text-4xl sm:text-5xl text-[var(--gold2)]">{t(hero.name)}</h1>
        <p className="mt-1 opacity-90">{t(hero.tagline)}</p>
      </div>
      <div className="bg-[var(--maroon)] text-white text-center px-5 py-5 border-y-2 border-[var(--gold)]">
        <span className="text-sm opacity-90">{t({ ar: 'صفة البطل', en: 'The hero’s trait' })}</span>
        <p className="ttl text-4xl text-[var(--gold2)]">{t(hero.value.name)}</p>
        <p className="mt-1 max-w-lg mx-auto">{t(hero.value.meaning)}</p>
      </div>
      <dl className="grid grid-cols-3 text-center py-5 px-2 gap-2">
        {hero.facts.map(f => (
          <div key={f.icon} className="flex flex-col items-center gap-1">
            <HeroIcon name={f.icon} className="w-7 h-7 text-[var(--gold-ink)]" />
            <dt className="text-xs">{t(f.label)}</dt><dd className="font-bold text-sm">{t(f.value)}</dd>
          </div>
        ))}
      </dl>
      <form className="px-5 pb-7 flex flex-col sm:flex-row gap-3" onSubmit={e => { e.preventDefault(); onStart(); }}>
        <input className="field flex-1" value={p.name} maxLength={40} onChange={e => update({ name: e.target.value })} aria-label={t({ ar: 'اسمك', en: 'Your name' })} placeholder={t({ ar: 'اكتب اسمك يا بطل', en: 'Write your name, hero' })} autoComplete="off" />
        <button className="btn gold text-lg">{t(started ? { ar: 'أكمل الرحلة', en: 'Continue the journey' } : { ar: 'ابدأ الرحلة', en: 'Start the journey' })}<HeroIcon name="forward" className="w-5 h-5" /></button>
      </form>
    </section>
  );
}

function Story({ hero, t, p, finish, update }: StageProps) {
  const [i, setI] = useState(0);
  const s = hero.story[i], last = i === hero.story.length - 1;
  const [pick, setPick] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const meanings = useMemo(() => shuffled(hero.words.map((_, n) => n), 3), [hero]);
  const allWords = p.words.length === hero.words.length;
  const choose = (n: number) => {
    if (pick === null) return;
    if (n === pick) {
      const words = [...p.words, n];
      update({ words }); setPick(null); setWrong(null);
      if (words.length === hero.words.length) finish('story');
    } else setWrong(n);
  };
  return (
    <>
      <div className="frame overflow-hidden">
        {i === 0 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={hero.scene} alt="" className="w-full h-56 sm:h-72 object-cover object-top" />
        )}
        <div key={i} className="in p-6 sm:p-8 min-h-[17rem]">
          <span className="inline-flex w-14 h-14 rounded-full bg-[var(--navy)] text-[var(--gold2)] items-center justify-center mb-3"><HeroIcon name={s.icon} className="w-7 h-7" /></span>
          <h2 className="ttl text-2xl mb-2 text-[var(--maroon)]">{t(s.title)}</h2>
          <p className="text-lg leading-loose">{t(s.text)}</p>
        </div>
        <div className="flex items-center justify-between px-4 pb-4 gap-3">
          <button type="button" className="btn line" disabled={i === 0} onClick={() => setI(i - 1)} aria-label={t({ ar: 'المشهد السابق', en: 'Previous scene' })}><HeroIcon name="back" className="w-5 h-5" /></button>
          <span className="font-bold text-[var(--gold-ink)]"><bdi dir="ltr">{i + 1} / {hero.story.length}</bdi></span>
          <button type="button" className="btn" disabled={last} onClick={() => setI(i + 1)}>{t({ ar: 'المشهد التالي', en: 'Next scene' })}</button>
        </div>
      </div>

      {(last || p.words.length > 0) && (
        <div className="frame p-5 sm:p-6 mt-8 in">
          <h2 className="ttl text-2xl mb-1">{t({ ar: 'كلمات جديدة', en: 'New words' })}</h2>
          <p className="mb-4" aria-live="polite">{allWords ? t({ ar: 'أحسنت، عرفت كل الكلمات!', en: 'Well done, you know all the words!' }) : t({ ar: 'اختر كلمة، ثم اختر معناها.', en: 'Choose a word, then its meaning.' })}</p>
          <div className="flex flex-wrap gap-2 mb-4">
            {hero.words.map((w, n) => (
              <button key={n} type="button" disabled={p.words.includes(n)} aria-pressed={pick === n} onClick={() => { setPick(n); setWrong(null); }}
                className={`min-h-11 px-5 rounded-xl font-bold border-[1.5px] ${p.words.includes(n) ? 'bg-[#E9F2E6] border-[var(--ok)] text-[#1D4A29]' : pick === n ? 'bg-[var(--gold)] border-[var(--gold)] text-[var(--navy)]' : 'bg-[var(--navy)] border-[var(--navy)] text-[var(--gold2)]'}`}>{t(w.word)}</button>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {meanings.map(n => {
              const ok = p.words.includes(n);
              return <button key={n} type="button" disabled={ok || pick === null} onClick={() => choose(n)} className={`opt ${ok ? 'ok' : wrong === n ? 'no shake' : ''}`}>{ok && <b>{t(hero.words[n].word)}: </b>}{t(hero.words[n].meaning)}</button>;
            })}
          </div>
        </div>
      )}
    </>
  );
}

/** The trait in the most important moment of the hero's life: choose first, then learn. */
function Moment({ hero, t, p, finish }: StageProps) {
  const m = hero.moment;
  const order = useMemo(() => shuffled(m.choices.map((_, n) => n), 5), [m]);
  const [pick, setPick] = useState<number | null>(p.done.moment ? 0 : null);
  return (
    <div className="frame p-6 sm:p-8">
      <p className="text-center mb-5">
        <span className="plate red inline-block px-7 py-2 ttl text-2xl">{t(hero.value.name)}</span>
      </p>
      <h2 className="ttl text-2xl mb-2 text-[var(--maroon)]">{t(m.title)}</h2>
      <p className="text-lg leading-loose">{t(m.situation)}</p>
      <h3 className="ttl text-xl mt-6 mb-3">{t(m.question)}</h3>
      <div className="grid gap-2">
        {order.map(n => (
          <button key={n} type="button" className={`opt ${pick === n ? (n === 0 ? 'ok' : 'no') : ''}`} onClick={() => { setPick(n); if (n === 0) finish('moment'); }}>{t(m.choices[n].text)}</button>
        ))}
      </div>
      <div aria-live="polite">
        {pick !== null && <p key={pick} className="in mt-4 text-lg leading-loose font-semibold">{t(m.choices[pick].reply)}</p>}
        {pick === 0 && (
          <div className="in mt-5 rounded-xl bg-[var(--navy)] text-white p-5 text-center">
            <p className="ttl text-xl text-[var(--gold2)]">{t(m.lesson)}</p>
            {hero.value.verse && <p className="mt-3 text-xl leading-loose" dir="auto"><bdi dir="rtl" lang="ar" className="verse">﴿{hero.value.verse.text}﴾</bdi><br /><small className="text-sm opacity-85">{t(hero.value.verse.ref)}</small></p>}
          </div>
        )}
      </div>
    </div>
  );
}

function Identity({ hero, t, p, update, finish }: StageProps) {
  const [open, setOpen] = useState<string | null>(null);
  const [wrong, setWrong] = useState<number[]>([]);
  const next = hero.identity.find(f => !p.identity.includes(f.id))?.id ?? null;
  const active = open && !p.identity.includes(open) ? open : next;
  const choose = (id: string, n: number) => {
    if (n !== 0) { setWrong(w => [...w, n]); return; }
    const identity = [...p.identity, id];
    update({ identity }); setWrong([]); setOpen(null);
    if (identity.length === hero.identity.length) finish('identity');
  };
  return (
    <>
      <p className="text-center mb-5">{t({ ar: 'أكمل بيانات البطل. كل الإجابات موجودة في القصة.', en: 'Complete the hero’s details. Every answer is in the story.' })}</p>
      <div className="frame p-4 sm:p-6 grid gap-3">
        {hero.identity.map((f, k) => {
          const ok = p.identity.includes(f.id), on = active === f.id;
          return (
            <div key={f.id} className="rounded-xl border-[1.5px] border-[#E3D3B4] bg-white overflow-hidden">
              <button type="button" disabled={ok} aria-expanded={on} onClick={() => { setOpen(f.id); setWrong([]); }} className="w-full flex items-stretch text-start min-h-[52px]">
                <span className="w-36 sm:w-44 shrink-0 bg-[var(--navy)] text-[var(--gold2)] flex items-center gap-2 px-3 font-bold text-sm sm:text-base"><HeroIcon name={f.icon} className="w-5 h-5 shrink-0" />{t(f.label)}</span>
                <span className={`flex-1 flex items-center px-4 py-2 font-bold ${ok ? 'text-[#1D4A29] in' : 'text-[#857A66]'}`}>{ok ? t(f.options[0]) : '؟'}</span>
              </button>
              {on && (
                <div className="p-3 grid gap-2 in">
                  {shuffled(f.options.map((_, n) => n), k + 1).map(n => (
                    <button key={n} type="button" disabled={wrong.includes(n)} className={`opt ${wrong.includes(n) ? 'no shake' : ''}`} onClick={() => choose(f.id, n)}>{t(f.options[n])}</button>
                  ))}
                  {wrong.length > 0 && <p aria-live="polite" className="text-[var(--maroon)] font-semibold px-1">{t(f.hint)}</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {next === null && <Cheer text={t({ ar: 'اكتملت بطاقة البطل!', en: 'The hero’s card is complete!' })} />}
    </>
  );
}

function MapStage({ hero, t, p, update, finish, land }: StageProps & { land: string }) {
  const { stations, places } = hero.map;
  const step = Math.min(p.mapStep, stations.length), done = step === stations.length;
  const [wrong, setWrong] = useState<string | null>(null);
  const last = step > 0 ? stations[step - 1] : null;
  const name = (id: string) => t(places.find(x => x.id === id)!.name);
  return (
    <>
      <div className="frame p-3 sm:p-4">
        <div className="min-h-[6.5rem] px-2 pb-3" aria-live="polite">
          {last && <p key={`f${step}`} className="in text-[#1D4A29] font-bold mb-1">{t(last.fact)}</p>}
          {!done && <p className="text-lg font-semibold">{t(stations[step].clue)}</p>}
          {wrong && <p className="text-[var(--maroon)] font-semibold">{t({ ar: `هذه ${name(wrong)}. اقرأ الدليل مرة أخرى.`, en: `That is ${name(wrong)}. Read the clue again.` })}</p>}
          {done && <Cheer text={t({ ar: 'رسمت طريق البطل كاملاً!', en: 'You have traced the hero’s whole route!' })} />}
        </div>
        <HeroMap hero={hero} land={land} step={step} t={t} wrongId={wrong} onWrong={setWrong}
          onRight={() => { setWrong(null); update({ mapStep: step + 1 }); if (step + 1 === stations.length) finish('map'); }} />
      </div>
      <ol className="mt-6 grid gap-2">
        {stations.slice(0, step).map((s, i) => (
          <li key={s.place} className="in flex items-center gap-3 rounded-xl bg-[var(--card)] border border-[#E3D3B4] px-3 py-2">
            <span className="w-8 h-8 rounded-full bg-[var(--maroon)] text-white font-bold flex items-center justify-center shrink-0">{i + 1}</span>
            <HeroIcon name={s.icon} className="w-6 h-6 text-[var(--gold-ink)] shrink-0" />
            <b>{name(s.place)}</b><span className="ms-auto text-sm font-semibold">{t(s.year)}</span>
          </li>
        ))}
      </ol>
      {step > 0 && <button type="button" className="mt-3 flex items-center gap-1.5 min-h-11 font-bold" onClick={() => { setWrong(null); update({ mapStep: 0 }); }}><HeroIcon name="undo" className="w-5 h-5" />{t({ ar: 'أعد الرحلة على الخريطة', en: 'Travel the map again' })}</button>}
    </>
  );
}

function Timeline({ hero, t, p, update, finish }: StageProps) {
  const n = p.timeline, total = hero.timeline.length;
  const [wrong, setWrong] = useState<string | null>(null);
  const pool = useMemo(() => shuffled(hero.timeline, 10), [hero]).filter(e => hero.timeline.indexOf(e) >= n);
  return (
    <>
      <p className="text-center mb-5">{n < total ? t({ ar: 'رتّب الأحداث: اضغط على ما حدث أولاً، ثم الذي بعده.', en: 'Put the events in order: press what happened first, then what came next.' }) : ''}</p>
      <div className="frame p-5 sm:p-6">
        <ol className="relative border-s-4 border-[var(--navy)] ms-3">
          {hero.timeline.map((e, i) => (
            <li key={e.id} className="relative ps-7 pb-5 last:pb-0 min-h-14">
              <span className={`absolute -start-[14px] top-1 w-6 h-6 rounded-full border-4 border-[var(--navy)] ${i < n ? 'bg-[var(--gold)]' : 'bg-white'}`} />
              {i < n
                ? <div className="in flex items-center gap-3"><HeroIcon name={e.icon} className="w-7 h-7 shrink-0 text-[var(--gold-ink)]" /><span><b className="block">{t(e.title)}</b><span className="text-sm font-semibold text-[var(--maroon)]">{t(e.year)}</span></span></div>
                : <span className="block h-8 rounded-lg border-2 border-dashed border-[#D8C39B]" />}
            </li>
          ))}
        </ol>
      </div>
      <div className="grid sm:grid-cols-2 gap-2 mt-6">
        {pool.map(e => (
          <button key={e.id} type="button" className={`opt flex items-center gap-3 ${wrong === e.id ? 'no shake' : ''}`}
            onClick={() => {
              if (hero.timeline[n].id !== e.id) { setWrong(e.id); return; }
              setWrong(null); update({ timeline: n + 1 }); if (n + 1 === total) finish('timeline');
            }}><HeroIcon name={e.icon} className="w-6 h-6 shrink-0" />{t(e.title)}</button>
        ))}
      </div>
      <p aria-live="polite" className="text-center mt-3 font-semibold text-[var(--maroon)] min-h-7">{wrong && t({ ar: 'هناك شيء حدث قبل هذا. فكّر مرة أخرى.', en: 'Something happened before this. Think again.' })}</p>
      {n >= total && <><Cheer text={t({ ar: 'الأحداث في ترتيبها الصحيح!', en: 'Everything is in the right order!' })} />
        <button type="button" className="mx-auto mt-2 flex items-center gap-1.5 min-h-11 font-bold" onClick={() => update({ timeline: 0 })}><HeroIcon name="undo" className="w-5 h-5" />{t({ ar: 'رتّبها مرة أخرى', en: 'Order them again' })}</button></>}
    </>
  );
}

function Detective({ hero, t, p, update, finish }: StageProps) {
  const total = hero.detective.length, i = Math.min(p.detective, total);
  const [ans, setAns] = useState<boolean | null>(null);
  if (i >= total) return (
    <div className="frame p-6">
      <Cheer text={t({ ar: 'أنت محقّق ممتاز: لا تصدّق كل حكاية قبل أن تسأل «من أين؟»', en: 'You are a fine detective: before believing a tale, ask “where does it come from?”' })} />
      <ul className="mt-5 grid gap-3">
        {hero.detective.map((d, k) => <li key={k} className="flex gap-3"><HeroIcon name={d.established ? 'check' : 'search'} className={`w-6 h-6 shrink-0 mt-1 ${d.established ? 'text-[var(--ok)]' : 'text-[var(--maroon)]'}`} /><span><b>{t(d.text)}</b><br />{t(d.why)}</span></li>)}
      </ul>
      <button type="button" className="mt-4 flex items-center gap-1.5 min-h-11 font-bold" onClick={() => update({ detective: 0 })}><HeroIcon name="undo" className="w-5 h-5" />{t({ ar: 'العب مرة أخرى', en: 'Play again' })}</button>
    </div>
  );
  const d = hero.detective[i];
  return (
    <>
      <p className="text-center mb-5">{t({ ar: 'هل هذا ثابت في كتب التاريخ، أم حكاية مشهورة تحتاج إلى دليل؟', en: 'Is it established in the history books, or a famous tale that still needs evidence?' })}</p>
      <div key={i} className="frame p-6 sm:p-8 text-center in">
        <span className="font-bold text-[var(--gold-ink)]"><bdi dir="ltr">{i + 1} / {total}</bdi></span>
        <p className="ttl text-2xl my-5">{t(d.text)}</p>
        {ans === null ? (
          <div className="grid sm:grid-cols-2 gap-3">
            <button type="button" className="btn" onClick={() => setAns(true)}><HeroIcon name="check" className="w-5 h-5" />{t({ ar: 'ثابت', en: 'Established' })}</button>
            <button type="button" className="btn !bg-[var(--maroon)]" onClick={() => setAns(false)}><HeroIcon name="search" className="w-5 h-5" />{t({ ar: 'يحتاج إلى دليل', en: 'Needs evidence' })}</button>
          </div>
        ) : (
          <div className="in" aria-live="polite">
            <p className={`font-bold text-lg ${ans === d.established ? 'text-[var(--ok)]' : 'text-[var(--maroon)]'}`}>{t(ans === d.established ? { ar: 'أحسنت!', en: 'Well done!' } : { ar: 'انتبه لهذه.', en: 'Look closer at this one.' })}</p>
            <p className="text-lg leading-loose my-3">{t(d.why)}</p>
            <button type="button" className="btn gold" onClick={() => { setAns(null); update({ detective: i + 1 }); if (i + 1 === total) finish('detective'); }}>{t({ ar: 'التالي', en: 'Next' })}<HeroIcon name="forward" className="w-5 h-5" /></button>
          </div>
        )}
      </div>
    </>
  );
}

function Me({ hero, t, p, update, finish }: StageProps) {
  // Done when the child has made a promise — the one thing this stage is for.
  const ready = p.promise.trim().length > 2;
  useEffect(() => { if (ready) finish('me'); }, [ready, finish]);
  const rows: { k: 'home' | 'school' | 'friends'; icon: HeroIconName; l: L }[] = [
    { k: 'home', icon: 'home', l: { ar: 'في البيت', en: 'At home' } }, { k: 'school', icon: 'school', l: { ar: 'في المدرسة', en: 'At school' } }, { k: 'friends', icon: 'friends', l: { ar: 'مع أصدقائي', en: 'With my friends' } },
  ];
  return (
    <div className="grid gap-7">
      <p className="text-center text-lg">{t({ ar: 'ليس الهدف أن نعرف الأبطال فقط، بل أن نتعلّم منهم ونسير على خطاهم.', en: 'The aim is not only to know heroes, but to learn from them and follow their steps.' })}</p>
      <div className="frame p-5 sm:p-6">
        <h2 className="ttl text-2xl mb-3">{t({ ar: `كيف أطبّق «${hero.value.name.ar}» في حياتي؟`, en: `How do I live by “${hero.value.name.en}”?` })}</h2>
        {rows.map(r => (
          <label key={r.k} className="flex items-start gap-3 mb-3">
            <span className="w-11 h-11 rounded-full bg-[var(--navy)] text-[var(--gold2)] flex items-center justify-center shrink-0 mt-6"><HeroIcon name={r.icon} className="w-5 h-5" /></span>
            <span className="flex-1"><b className="text-sm">{t(r.l)}</b><textarea rows={2} maxLength={160} className="field block" value={p.apply[r.k]} onChange={e => { const v = e.target.value; update(q => ({ apply: { ...q.apply, [r.k]: v } })); }} /></span>
          </label>
        ))}
      </div>
      <div className="frame p-5 sm:p-6">
        <h2 className="ttl text-2xl mb-1">{t({ ar: 'تحدّي البطل', en: 'The hero’s challenge' })}</h2>
        <p className="mb-3">{t({ ar: 'علّم على ما أنجزته هذا الأسبوع، وارجع كل يوم.', en: 'Tick what you managed this week, and come back every day.' })}</p>
        {hero.challenge.map((c, i) => (
          <label key={i} className="flex items-center gap-3 py-2 min-h-12 cursor-pointer border-b border-[#EADCC0] last:border-0">
            <input type="checkbox" className="w-6 h-6 accent-[#6E1216]" checked={!!p.challenge[i]} onChange={e => { const v = e.target.checked; update(q => ({ challenge: hero.challenge.map((_, n) => (n === i ? v : !!q.challenge[n])) })); }} />
            <HeroIcon name={c.icon} className="w-6 h-6 text-[var(--gold-ink)]" /><span className="font-semibold">{t(c.text)}</span>
          </label>
        ))}
      </div>
      <div className="frame p-5 sm:p-6">
        <h2 className="ttl text-2xl mb-1">{t({ ar: 'ارسم رمزاً يعبّر عن البطل', en: 'Draw a symbol for the hero' })}</h2>
        <DrawPad value={p.drawing} onChange={drawing => update({ drawing })} t={t} />
      </div>
      <div className="frame p-5 sm:p-6">
        <h2 className="ttl text-2xl mb-3">{t({ ar: 'وعد لنفسي', en: 'A promise to myself' })}</h2>
        <label className="block"><span className="font-semibold">{t({ ar: 'اليوم أَعِد نفسي أن…', en: 'Today I promise myself to…' })}</span>
          <textarea rows={2} maxLength={160} className="field mt-1 block" value={p.promise} onChange={e => update({ promise: e.target.value })} /></label>
        <p className="mt-5 mb-1 font-semibold">{t({ ar: 'ما مدى نجاحك في تطبيق صفة البطل هذا الأسبوع؟', en: 'How well did you live by the hero’s trait this week?' })}</p>
        <div className="flex">
          {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className="w-12 h-12 flex items-center justify-center text-[var(--gold)]" aria-label={`${n} / 5`} aria-pressed={p.rating >= n} onClick={() => update({ rating: p.rating === n ? n - 1 : n })}><HeroIcon name="star" className="w-9 h-9" filled={p.rating >= n} /></button>)}
        </div>
        {!ready && <p className="mt-3 text-sm">{t({ ar: 'اكتب وعدك لتكتمل هذه المرحلة.', en: 'Write your promise to complete this stage.' })}</p>}
      </div>
    </div>
  );
}

function Medal({ hero, t, p, isEn, allDone, missing, go }: StageProps & { isEn: boolean; allDone: boolean; missing: { id: string; i: number; label: L; icon: HeroIconName }[]; go: (n: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [note, setNote] = useState('');
  useEffect(() => { if (allDone && ref.current) void drawMedal(ref.current, hero, p.name.trim(), isEn); }, [allDone, hero, p.name, isEn]);

  if (!allDone) return (
    <section className="frame p-6 text-center in">
      <h1 className="ttl text-3xl mb-2">{t({ ar: 'اقتربت من الوسام', en: 'The medal is close' })}</h1>
      <p className="mb-5">{t({ ar: 'بقي أن تكمل:', en: 'Still to complete:' })}</p>
      <div className="flex flex-wrap justify-center gap-3">{missing.map(s => <button key={s.id} type="button" className="btn" onClick={() => go(s.i)}><HeroIcon name={s.icon} className="w-5 h-5" />{t(s.label)}</button>)}</div>
    </section>
  );

  const blob = () => new Promise<Blob | null>(r => ref.current?.toBlob(r, 'image/png'));
  const save = async () => {
    const b = await blob(); if (!b) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `hero-${hero.slug}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const share = async () => {
    const url = `${location.origin}${isEn ? '/en' : ''}/heroes/${hero.slug}`;
    const text = t({ ar: `أكملت رحلة البطل ${hero.name.ar} وتعلّمت ${hero.value.name.ar}`, en: `I completed the journey of ${hero.name.en} and learned about ${hero.value.name.en.toLowerCase()}` });
    try {
      const b = await blob();
      const file = b && new File([b], `hero-${hero.slug}.png`, { type: 'image/png' });
      if (file && navigator.canShare?.({ files: [file] })) return void await navigator.share({ files: [file], text: `${text}\n${url}` });
      if (navigator.share) return void await navigator.share({ text, url });
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setNote(t({ ar: 'نُسخ الرابط', en: 'Link copied' }));
    } catch (e) { if ((e as Error).name !== 'AbortError') setNote(url); }
  };
  return (
    <section className="in text-center">
      <h1 className="ttl text-3xl sm:text-4xl mb-5">{t({ ar: 'أنهيت رحلة هذا البطل', en: 'You have completed this hero’s journey' })}</h1>
      <canvas ref={ref} width={1080} height={1350} role="img" aria-label={t({ ar: 'وسام إتمام الرحلة', en: 'Journey medal' })} className="w-full max-w-sm mx-auto h-auto rounded-2xl shadow-xl" />
      <div className="flex flex-wrap justify-center gap-3 mt-6">
        <button type="button" className="btn gold" onClick={save}><HeroIcon name="download" className="w-5 h-5" />{t({ ar: 'حمّل الوسام', en: 'Download the medal' })}</button>
        <button type="button" className="btn" onClick={share}><HeroIcon name="share" className="w-5 h-5" />{t({ ar: 'شارك', en: 'Share' })}</button>
        <Link className="btn line" href={`/heroes/${hero.slug}/print?v=mine`}><HeroIcon name="print" className="w-5 h-5" />{t({ ar: 'اطبع ملفي', en: 'Print my file' })}</Link>
      </div>
      <p aria-live="polite" className="mt-3 font-semibold min-h-6" dir="auto">{note}</p>
      <div className="frame p-5 mt-5 text-start">
        <h2 className="ttl text-2xl mb-3">{t({ ar: 'هل تعلم؟', en: 'Did you know?' })}</h2>
        <ul className="grid gap-3">{hero.didYouKnow.map((d, i) => <li key={i} className="flex gap-3"><HeroIcon name="star" className="w-5 h-5 mt-1 shrink-0 text-[var(--gold-ink)]" />{t(d)}</li>)}</ul>
      </div>
      <Link href="/heroes" className="btn mt-7">{t({ ar: 'أبطال آخرون', en: 'Other heroes' })}</Link>
    </section>
  );
}

function Cheer({ text }: { text: string }) {
  return <p role="status" className="in flex items-center justify-center gap-2 text-center font-bold text-lg text-[#1D4A29] mt-3"><HeroIcon name="trophy" className="w-7 h-7 shrink-0 text-[var(--gold-ink)]" />{text}</p>;
}
