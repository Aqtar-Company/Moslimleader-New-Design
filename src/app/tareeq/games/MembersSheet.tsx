'use client';
import Link from 'next/link';
import type { TareeqGame } from '@/lib/tareeq-games';

/** The games are for طريق members: a guest who presses play is asked to sign in, then comes back here. */
export default function MembersSheet({ game, isRtl, onClose }: { game: TareeqGame; isRtl: boolean; onClose: () => void }) {
  return (
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-4" style={{ zIndex: 8980, background: 'rgba(0,0,0,.6)' }} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="members-sheet-title" onClick={e => e.stopPropagation()}
        className="w-full max-w-[400px] rounded-3xl p-6" style={{ background: 'var(--tr-surface)' }} dir={isRtl ? 'rtl' : 'ltr'}>
        <h2 id="members-sheet-title" className="text-xl font-black" style={{ color: 'var(--tr-text-primary)' }}>
          {isRtl ? 'اللعب لأعضاء طريق' : 'The games are for Tareeq members'}
        </h2>
        <p className="mt-2 text-base leading-relaxed" style={{ color: 'var(--tr-text-secondary)' }}>
          {isRtl
            ? 'أنشئي حسابًا مجانيًا لتلعبي ويُحفظ مجموع نقاطكِ، وقد يظهر اسمكِ مع الأعلى نقاطًا. اطلبي من والديكِ المساعدة.'
            : 'Create a free account to play, keep your score and reach the top three. Ask a parent to help.'}
        </p>
        <Link href={`/tareeq/login?redirect=/tareeq/games/${game.id}`}
          className="mt-5 block text-center rounded-2xl px-5 py-3 font-black text-white" style={{ background: game.color, textDecoration: 'none' }}>
          {isRtl ? 'إنشاء حساب أو دخول' : 'Create account or sign in'}
        </Link>
        <button type="button" onClick={onClose} className="mt-3 w-full rounded-2xl px-5 py-3 font-black"
          style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-primary)' }}>
          {isRtl ? 'ليس الآن' : 'Not now'}
        </button>
      </div>
    </div>
  );
}
