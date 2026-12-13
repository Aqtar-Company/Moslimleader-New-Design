'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/media/Icon';

/**
 * Offers زئير to a /media visitor who does not have it installed: a centred card over a dark
 * backdrop. Shown at most once per visit, and not again for a week after «ليس الآن».
 *
 * "Installed" is what زئير itself recorded (`zaeer-installed`, same origin, so the browser and
 * the installed app share it on Android), plus `getInstalledRelatedApps()` where the browser
 * answers it. Nothing here can be certain on iOS, where Safari and the installed app keep
 * separate storage — the weekly snooze is what keeps that from nagging.
 */
const SNOOZE = 'zaeer-popup-x';
const SNOOZE_MS = 7 * 864e5;

export default function ZaeerInstallPopup({ isEn }: { isEn: boolean }) {
  const t = (ar: string, en: string) => (isEn ? en : ar);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const tm = setTimeout(async () => {
      try {
        if (window.matchMedia('(display-mode: standalone)').matches) return;
        if (localStorage.getItem('zaeer-installed') === 'true') return;
        if (Date.now() - Number(localStorage.getItem(SNOOZE) || 0) < SNOOZE_MS) return;
        if (sessionStorage.getItem(SNOOZE)) return;
      } catch { return; } // storage blocked: do not risk showing it on every page view
      const nav = navigator as { getInstalledRelatedApps?: () => Promise<unknown[]> };
      const apps = await nav.getInstalledRelatedApps?.().catch(() => []) ?? [];
      if (cancelled || apps.length) return;
      try { sessionStorage.setItem(SNOOZE, '1'); } catch { /* private mode */ }
      setOpen(true);
    }, 1500);
    return () => { cancelled = true; clearTimeout(tm); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') later(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; back?.focus?.(); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  function later() {
    try { localStorage.setItem(SNOOZE, String(Date.now())); } catch { /* private mode */ }
    setOpen(false);
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={later}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="zaeer-pop-title"
        dir={isEn ? 'ltr' : 'rtl'} onClick={e => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-3xl bg-[#0b0b0f] text-white p-6 shadow-2xl outline-none border border-white/10">
        <button type="button" onClick={later} aria-label={t('إغلاق', 'Close')} className="absolute top-2 end-2 w-11 h-11 flex items-center justify-center text-white/60 hover:text-white"><Icon name="close" size={20} /></button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/zaeer/icon-192.png?v=2" alt="" width={80} height={80} className="w-20 h-20 rounded-2xl mx-auto shadow-lg" />
        <h2 id="zaeer-pop-title" className="mt-4 text-center text-xl font-black">ZAEER <span className="text-[#F5C518]">زئير</span></h2>
        <p className="mt-1 text-center text-sm text-white/70">{t('أغاني وقصص وفيديوهات مسلم ليدر في تطبيق على موبايلك', "Moslim Leader's songs, stories and videos in one app on your phone")}</p>
        <ul className="mt-5 space-y-2.5 text-sm">
          {[
            ['audio', t('يكمّل التشغيل والشاشة مقفولة', 'Keeps playing with the screen locked')],
            ['download', t('اللي تسمعه يتحفظ ويشتغل بدون نت', 'What you play is saved and works offline')],
            ['heart', t('مفضلتك وترتيبك على جهازك', 'Your favourites and your own order')],
          ].map(([icon, text]) => (
            <li key={icon} className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-[#F5C518]/15 text-[#F5C518] flex items-center justify-center shrink-0"><Icon name={icon as 'audio'} size={16} /></span>{text}
            </li>
          ))}
        </ul>
        {/* The install prompt lives on /zaeer (its manifest and scope), so the button goes there. */}
        <a href="/zaeer/install" className="mt-6 h-12 w-full rounded-full bg-[#F5C518] text-[#0b0b0f] font-black inline-flex items-center justify-center gap-2"><Icon name="download" size={19} />{t('ثبّت التطبيق مجاناً', 'Install the app — free')}</a>
        <button type="button" onClick={later} className="mt-2 h-11 w-full rounded-full text-sm font-bold text-white/65 hover:text-white">{t('ليس الآن', 'Not now')}</button>
      </div>
    </div>
  );
}
