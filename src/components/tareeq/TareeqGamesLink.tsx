'use client';
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';

export function GamepadIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 7h9A5.5 5.5 0 0122 12.5c0 2.8-.9 5.5-3 5.5-1.7 0-2.4-1.4-3.4-2.5H8.4C7.4 16.6 6.7 18 5 18c-2.1 0-3-2.7-3-5.5A5.5 5.5 0 017.5 7z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10v3M6.5 11.5h3M15 10.6h.01M17.2 12.6h.01" />
    </svg>
  );
}

/** Card that opens /tareeq/games — in the phone menu sheet and the feed's left column. */
export default function TareeqGamesLink({ onClick }: { onClick?: () => void }) {
  const { isRtl } = useLang();
  return (
    <Link
      href="/tareeq/games"
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all active:scale-[0.98]"
      style={{ background: 'var(--tr-surface)', border: '1px solid var(--tr-border-soft)', textDecoration: 'none' }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/games/homat-icon.webp" alt="" width={36} height={36} className="w-9 h-9 rounded-xl shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold leading-tight" style={{ color: 'var(--tr-text-primary)' }}>{isRtl ? 'ألعاب مسلم ليدر' : 'Moslim Leader games'}</p>
        <p className="text-[11px] mt-0.5" style={{ color: 'var(--tr-text-secondary)' }}>{isRtl ? '«حُماة المآذن» و«رحيمة»، مجانًا' : 'Protectors of the Minarets and Rahima, free'}</p>
      </div>
      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" style={{ color: 'var(--tr-gold)' }}>
        <path strokeLinecap="round" strokeLinejoin="round" d={isRtl ? 'M15.75 19.5L8.25 12l7.5-7.5' : 'M8.25 4.5l7.5 7.5-7.5 7.5'} />
      </svg>
    </Link>
  );
}
