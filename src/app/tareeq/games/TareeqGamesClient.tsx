'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLang } from '@/context/LanguageContext';
import { TAREEQ_GAMES, type TareeqGame } from '@/lib/tareeq-games';
import type { GameBoard } from '@/lib/tareeq-game-scores';
import GamePlayer from './GamePlayer';
import JoinSheet from './JoinSheet';

const MEDAL = ['#e9a820', '#93a3b8', '#c07f4f'];

/** «ألعاب مسلم ليدر» — open to guests, who are invited to join before they play. */
export default function TareeqGamesClient({ boards, signedIn, only }: { boards: Record<string, GameBoard>; signedIn: boolean; only?: string }) {
  const { isRtl } = useLang();
  const router = useRouter();
  const [playing, setPlaying] = useState<TareeqGame | null>(null);
  const [asking, setAsking] = useState<TareeqGame | null>(null);
  const [copied, setCopied] = useState('');
  const games = only ? TAREEQ_GAMES.filter(g => g.id === only) : TAREEQ_GAMES;
  const others = only ? TAREEQ_GAMES.filter(g => g.id !== only) : [];

  async function share(game: TareeqGame) {
    const url = `https://moslimleader.com/tareeq/games/${game.id}`;
    try {
      if (navigator.share) { await navigator.share({ title: (isRtl ? game.ar : game.en).name, url }); return; }
      await navigator.clipboard.writeText(url);
      setCopied(game.id);
      setTimeout(() => setCopied(''), 2500);
    } catch { /* closed without sharing */ }
  }

  return (
    <div className="max-w-[860px] mx-auto pb-16" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="sticky top-0 z-10" style={{ background: 'var(--tr-surface)', borderBottom: '1px solid var(--tr-border-subtle)' }}>
        <div className="flex items-center gap-3 px-4 py-3">
          <Link href={only ? '/tareeq/games' : '/tareeq'}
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

        {games.map(game => {
          const g = isRtl ? game.ar : game.en;
          const board = boards[game.id];
          const f = game.voice === 'f';
          return (
            <section key={game.id} className="rounded-3xl overflow-hidden"
              style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-soft)', boxShadow: '0 6px 24px var(--tr-shadow-card)' }}>
            <button type="button" onClick={() => (signedIn ? setPlaying(game) : setAsking(game))}
              className="block w-full text-start transition active:scale-[0.99]">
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
            </button>
            {board && (
              <div className="px-4 pb-4 sm:px-5 sm:pb-5">
                <div className="rounded-2xl p-4" style={{ background: 'var(--tr-overlay)' }}>
                  <h3 className="text-base font-black" style={{ color: 'var(--tr-text-primary)' }}>{isRtl ? 'الأعلى نقاطًا' : 'Top scores'}</h3>
                  {board.top.length > 0 ? (
                    <ol className="mt-3 flex flex-col gap-2">
                      {board.top.map((p, i) => (
                        <li key={i} className="flex items-center gap-3 rounded-xl px-3 py-2" style={{ background: 'var(--tr-surface)' }}>
                          <span className="flex items-center justify-center w-7 h-7 rounded-full text-sm font-black text-white shrink-0" style={{ background: MEDAL[i] }}>{i + 1}</span>
                          <span className="flex-1 min-w-0 truncate font-bold" style={{ color: 'var(--tr-text-primary)' }}>{p.name}</span>
                          <span className="font-black tabular-nums shrink-0" style={{ color: game.color }}>{p.score.toLocaleString('en')}</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-2 text-sm" style={{ color: 'var(--tr-text-secondary)' }}>{isRtl ? (f ? 'لم يسجّل أحد نقاطًا بعد. ابدئي أنتِ أولًا.' : 'لم يسجّل أحد نقاطًا بعد. ابدأ أنت أولًا.') : 'No scores yet. Be the first.'}</p>
                  )}
                  <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--tr-text-secondary)' }}>
                    {board.mine
                      ? (isRtl ? `نقاطك ${board.mine.score.toLocaleString('en')}، وترتيبك ${board.mine.rank}` : `Your score is ${board.mine.score.toLocaleString('en')}, rank ${board.mine.rank}`)
                      : signedIn
                        ? (isRtl ? 'تُسجَّل نقاطك بعد كل مرحلة. يظهر الاسم الأول فقط.' : 'Your score is recorded after each level. Only first names are shown.')
                        : (isRtl ? (f ? 'سجّلي الدخول لتُسجَّل نقاطك. يظهر الاسم الأول فقط.' : 'سجّل الدخول لتُسجَّل نقاطك. يظهر الاسم الأول فقط.') : 'Sign in to record your score. Only first names are shown.')}
                  </p>
                </div>
              </div>
            )}
            <div className="px-4 pb-4 sm:px-5 sm:pb-5">
              <button type="button" onClick={() => share(game)}
                className="w-full rounded-2xl px-5 py-3 font-black transition active:scale-[0.99]"
                style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-strong)', color: 'var(--tr-text-primary)' }}>
                {copied === game.id ? (isRtl ? 'نُسخ الرابط' : 'Link copied') : (isRtl ? (f ? 'شاركي اللعبة' : 'شارك اللعبة') : 'Share the game')}
              </button>
            </div>
            </section>
          );
        })}

        {others.length > 0 && (
          <section>
            <h2 className="text-lg font-black mb-3" style={{ color: 'var(--tr-text-primary)' }}>{isRtl ? 'ألعاب أخرى' : 'More games'}</h2>
            <div className="flex flex-col gap-3">
              {others.map(game => {
                const g = isRtl ? game.ar : game.en;
                return (
                  <Link key={game.id} href={`/tareeq/games/${game.id}`}
                    className="block rounded-3xl overflow-hidden transition active:scale-[0.99] sm:flex sm:items-center"
                    style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-soft)', textDecoration: 'none' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={game.cover} alt="" width={1100} height={514} loading="lazy" className="block w-full h-auto sm:w-72 sm:shrink-0" />
                    <span className="flex items-center gap-3 p-4 flex-1 min-w-0">
                      <span className="flex-1 min-w-0">
                        <span className="block text-lg font-black" style={{ color: 'var(--tr-text-primary)' }}>{g.name}</span>
                        <span className="block mt-0.5 text-xs font-bold" style={{ color: 'var(--tr-text-secondary)' }}>{g.tags.slice(0, 2).join(' · ')}</span>
                      </span>
                      <span className="rounded-2xl px-5 py-2.5 text-sm font-black text-white shrink-0" style={{ background: game.color }}>{g.play}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <p className="text-center text-sm font-bold rounded-3xl px-4 py-6" style={{ color: 'var(--tr-text-secondary)', border: '2px dashed var(--tr-border-strong)' }}>
          {isRtl ? 'ألعاب جديدة قريبًا إن شاء الله' : 'More games coming soon, in shaa Allah'}
        </p>
      </div>

      {asking && (
        <JoinSheet game={asking} isRtl={isRtl} onClose={() => setAsking(null)}
          onPlay={() => { setPlaying(asking); setAsking(null); }} />
      )}
      {playing && (
        <GamePlayer game={playing} token={boards[playing.id]?.token ?? null} isRtl={isRtl}
          onClose={() => { setPlaying(null); router.refresh(); }} />
      )}
    </div>
  );
}
