'use client';
import { useEffect, useRef, useState } from 'react';
import type { PublicPromo } from '@/lib/free-media-query';
import { formatDuration, mediaThumbUrl } from '@/lib/free-media-shared';
import Icon from '@/components/media/Icon';

/**
 * «شاهد البرومو» — a promo video set in /admin/free-media, for the whole page (in the top
 * band) or for one shelf (a card above its playlist). Nothing downloads until it is
 * pressed: the band shows only the cover, so a phone on a slow line pays nothing for a
 * promo nobody opened. It plays in a full-screen layer with sound and controls.
 */
export function PromoButton({ promo, isEn, onOpen }: { promo: PublicPromo; isEn: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="inline-flex items-center gap-2.5 h-11 ps-2 pe-5 rounded-full bg-[#F5C518] text-[#1a1a2e] font-black text-sm shadow-lg hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <span className="w-8 h-8 rounded-full bg-[#1a1a2e] text-[#F5C518] inline-flex items-center justify-center"><Icon name="play" size={16} /></span>
      {isEn ? 'Watch the promo' : 'شاهد البرومو'}
      {formatDuration(promo.durationSec) && <span className="text-xs font-bold opacity-60" dir="ltr">{formatDuration(promo.durationSec)}</span>}
    </button>
  );
}

/** The shelf's promo: a wide card with the cover and a play button, above the playlist. */
export function PromoCard({ promo, isEn, label, onOpen }: { promo: PublicPromo; isEn: boolean; label: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative w-full mb-5 rounded-2xl overflow-hidden bg-[#1a1a2e] text-start aspect-[16/7] sm:aspect-[16/5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C518]"
    >
      {promo.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaThumbUrl(promo.coverUrl, 640) ?? promo.coverUrl} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition group-hover:scale-[1.02]" />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-[#1a1a2e]/90 via-[#1a1a2e]/30 to-transparent" aria-hidden />
      <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
        <span className="w-16 h-16 rounded-full bg-[#F5C518] text-[#1a1a2e] flex items-center justify-center shadow-xl transition group-hover:scale-110"><Icon name="play" size={28} /></span>
      </span>
      <span className="absolute bottom-0 inset-x-0 p-4 flex items-end justify-between gap-3">
        <span>
          <span className="block text-[11px] font-black text-[#F5C518] tracking-wide">{isEn ? 'PROMO' : 'البرومو'}</span>
          <span className="block text-white font-black text-base sm:text-lg leading-snug">{label}</span>
        </span>
        {formatDuration(promo.durationSec) && <span className="text-xs text-white/70 font-bold" dir="ltr">{formatDuration(promo.durationSec)}</span>}
      </span>
    </button>
  );
}

/** Full-screen player. Esc, the close button or a tap outside the video closes it. */
export function PromoPlayer({ promo, isEn, onClose }: { promo: PublicPromo; isEn: boolean; onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // Anything else playing on the page (the playlist) yields to the promo.
    document.querySelectorAll('audio,video').forEach(el => { if (el !== ref.current) (el as HTMLMediaElement).pause(); });
    void ref.current?.play().catch(() => { /* the controls are there */ });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={isEn ? 'Promo' : 'البرومو'} onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/90 flex items-center justify-center p-3 sm:p-8">
      <button type="button" onClick={onClose} aria-label={isEn ? 'Close' : 'إغلاق'}
        className="absolute top-4 end-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25">
        <Icon name="close" size={22} />
      </button>
      <div onClick={e => e.stopPropagation()} className={promo.portrait ? 'h-full max-h-[88vh] aspect-[9/16] max-w-full' : 'w-full max-w-5xl aspect-video'}>
        {failed ? (
          <p className="h-full flex items-center justify-center text-white/80 text-sm text-center">{isEn ? 'The video could not be played.' : 'تعذّر تشغيل الفيديو.'}</p>
        ) : (
          <video
            ref={ref}
            src={promo.url}
            poster={promo.coverUrl ?? undefined}
            controls
            playsInline
            preload="auto"
            onError={() => setFailed(true)}
            className="w-full h-full rounded-xl bg-black object-contain"
          />
        )}
      </div>
    </div>
  );
}
