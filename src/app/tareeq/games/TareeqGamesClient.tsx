'use client';
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';
import { TAREEQ_GAMES } from '@/lib/tareeq-games';

/** «ألعاب مسلم ليدر» — open to guests: nobody needs an account to play. */
export default function TareeqGamesClient() {
  const { isRtl } = useLang();

  return (
    <div className="max-w-[860px] mx-auto pb-16" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="sticky top-0 z-10" style={{ background: 'var(--tr-surface)', borderBottom: '1px solid var(--tr-border-subtle)' }}>
        <div className="flex items-center gap-3 px-4 py-3">
          <Link href="/tareeq"
            className="flex items-center justify-center w-8 h-8 rounded-full transition shrink-0"
            style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-secondary)', border: '1px solid var(--tr-border-soft)' }}
            aria-label={isRtl ? 'رجوع' : 'Back'}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ transform: isRtl ? 'none' : 'scaleX(-1)' }}><path d="M9 6l6 6-6 6" /></svg>
          </Link>
          <h1 className="font-black text-lg flex-1" style={{ color: 'var(--tr-text-primary)' }}>{isRtl ? 'ألعاب مسلم ليدر' : 'Moslim Leader games'}</h1>
        </div>
      </div>

      <div className="px-4 py-5 flex flex-col gap-5">
        <p className="text-sm leading-relaxed" style={{ color: 'var(--tr-text-secondary)' }}>
          {isRtl
            ? 'ألعاب تربوية مجانية، تعمل من المتصفح مباشرة على الهاتف والكمبيوتر.'
            : 'Free educational games that run right in the browser, on phone and computer.'}
        </p>

        {TAREEQ_GAMES.map(game => {
          const g = isRtl ? game.ar : game.en;
          return (
            <a key={game.id} href={game.href} target="_blank" rel="noopener"
              className="block rounded-3xl overflow-hidden transition active:scale-[0.99]"
              style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-soft)', boxShadow: '0 6px 24px var(--tr-shadow-card)', textDecoration: 'none' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={game.cover} alt="" width={1100} height={514} className="block w-full h-auto" />
              <div className="p-4 sm:p-5 sm:flex sm:items-center sm:gap-6">
                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-black" style={{ color: 'var(--tr-text-primary)' }}>{g.name}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--tr-text-secondary)' }}>{g.text}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {g.tags.map(tag => (
                      <li key={tag} className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-secondary)' }}>{tag}</li>
                    ))}
                  </ul>
                </div>
                <span className="mt-4 sm:mt-0 flex items-center justify-center gap-2 rounded-2xl px-7 py-3 font-black text-white shrink-0" style={{ background: game.color }}>
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 001.5.87l11-6.5a1 1 0 000-1.74l-11-6.5A1 1 0 008 5.5z" /></svg>
                  {g.play}
                </span>
              </div>
            </a>
          );
        })}

        <p className="text-center text-sm font-bold rounded-3xl px-4 py-6" style={{ color: 'var(--tr-text-secondary)', border: '2px dashed var(--tr-border-strong)' }}>
          {isRtl ? 'ألعاب جديدة قريبًا إن شاء الله' : 'More games coming soon, in shaa Allah'}
        </p>
      </div>
    </div>
  );
}
