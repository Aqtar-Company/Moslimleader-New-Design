'use client';
import Link from 'next/link';
import type { TareeqGame } from '@/lib/tareeq-games';

/** Before a guest plays: an invitation to join طريق. Playing without an account stays open. */
export default function JoinSheet({ game, isRtl, onPlay, onClose }: { game: TareeqGame; isRtl: boolean; onPlay: () => void; onClose: () => void }) {
  const f = game.voice === 'f';
  return (
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-4" style={{ zIndex: 8980, background: 'rgba(0,0,0,.6)' }} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="join-sheet-title" onClick={e => e.stopPropagation()}
        className="w-full max-w-[400px] rounded-3xl p-6" style={{ background: 'var(--tr-surface)' }} dir={isRtl ? 'rtl' : 'ltr'}>
        <h2 id="join-sheet-title" className="text-xl font-black" style={{ color: 'var(--tr-text-primary)' }}>
          {isRtl ? (f ? 'انضمي إلى طريق' : 'انضم إلى طريق') : 'Join Tareeq'}
        </h2>
        <p className="mt-2 text-base leading-relaxed" style={{ color: 'var(--tr-text-secondary)' }}>
          {isRtl
            ? (f ? 'كوني عضوة لمزيد من الألعاب وتسجيل نقاطكِ، وقد يظهر اسمكِ مع الأعلى نقاطًا. الحساب مجاني، واطلبي من والديكِ إنشاءه.'
              : 'كن عضوًا لمزيد من الألعاب وتسجيل نقاطك، وقد يظهر اسمك مع الأعلى نقاطًا. الحساب مجاني، واطلب من والديك إنشاءه.')
            : 'Become a member for more games and to record your score. The account is free; ask a parent to create it.'}
        </p>
        <Link href={`/tareeq/login?redirect=/tareeq/games/${game.id}`}
          className="mt-5 block text-center rounded-2xl px-5 py-3 font-black text-white" style={{ background: game.color, textDecoration: 'none' }}>
          {isRtl ? 'إنشاء حساب أو دخول' : 'Create account or sign in'}
        </Link>
        <button type="button" onClick={onPlay} className="mt-3 w-full rounded-2xl px-5 py-3 font-black"
          style={{ background: 'var(--tr-overlay)', color: 'var(--tr-text-primary)' }}>
          {isRtl ? (f ? 'العبي كزائرة' : 'العب كزائر') : 'Play as a guest'}
        </button>
      </div>
    </div>
  );
}
