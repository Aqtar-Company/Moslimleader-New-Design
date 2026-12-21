'use client';

// "Download the app" for the web apps (/alwah, /salat, /hajj, /tareeq). The /apps hub links to
// `<app>?install=1`; this opens a sheet that installs the app on the phone (PWA) the way each
// browser allows it:
//   • Chrome/Edge/Samsung fire `beforeinstallprompt` — our button opens the system dialog.
//   • iPhone Safari has no dialog — the sheet says the steps (Share → Add to Home Screen).
//   • Anything else — the sheet says to use the browser menu.
// The install link is a full page load (not next/link), so the app's own manifest is in <head>.
import { useEffect, useState } from 'react';
import { useLang } from '@/context/LanguageContext';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let wanted: boolean | null = null;
// Read once and kept, so a sibling (Tareeq's own banner) still knows after the sheet tidies the URL.
export function installWanted(): boolean {
  if (wanted === null) {
    try { wanted = new URLSearchParams(window.location.search).get('install') === '1'; } catch { wanted = false; }
  }
  return wanted;
}

const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as unknown as { standalone?: boolean }).standalone === true;
const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export default function InstallSheet({ name: nameAr, nameEn, icon, color }: { name: string; nameEn: string; icon: string; color: string }) {
  const { isRtl } = useLang();
  const L = (a: string, e: string) => (isRtl ? a : e);
  const name = isRtl ? nameAr : nameEn;
  const [open, setOpen] = useState(false);
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!installWanted()) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('install');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    setIos(isIOS());
    setDone(standalone());
    setOpen(true);
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as InstallEvent); };
    const onInstalled = () => { setEvt(null); setDone(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!open) return null;

  const install = async () => {
    if (!evt) return;
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    setEvt(null); // single-use either way
    if (outcome === 'accepted') setDone(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={L('تحميل التطبيق', 'Install the app')}
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={() => setOpen(false)}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 440, background: '#fff', color: '#1a1a1a', borderRadius: '24px 24px 0 0',
          padding: '22px 20px calc(20px + env(safe-area-inset-bottom, 0px))', fontFamily: 'inherit', textAlign: 'center',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={icon} alt="" width={72} height={72} style={{ borderRadius: 18, margin: '0 auto' }} />
        <h2 style={{ margin: '12px 0 6px', fontSize: 21, fontWeight: 900, color }}>
          {done ? L(`${name} على هاتفك`, `${name} is on your phone`) : L(`حمّل تطبيق ${name}`, `Install ${name}`)}
        </h2>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: '#444' }}>
          {done
            ? L('افتحه من أيقونته على الشاشة الرئيسية.', 'Open it from its icon on the home screen.')
            : evt
              ? L('يُضاف إلى هاتفك بأيقونة، ويفتح مثل أي تطبيق.', 'It is added to your phone with an icon and opens like any app.')
              : ios
                ? L('اضغط زر المشاركة في أسفل المتصفح، ثم اختر «إضافة إلى الشاشة الرئيسية».', 'Tap the Share button at the bottom of Safari, then choose “Add to Home Screen”.')
                : L('افتح قائمة المتصفح (⋮)، ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 'Open the browser menu (⋮), then choose “Install app” or “Add to Home screen”.')}
        </p>
        {!done && evt && (
          <button
            type="button"
            onClick={install}
            style={{ marginTop: 16, width: '100%', border: 0, borderRadius: 16, padding: '14px 0', fontSize: 17, fontWeight: 900, color: '#fff', background: color, cursor: 'pointer' }}
          >
            {L('حمّل التطبيق', 'Install')}
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen(false)}
          style={{ marginTop: 10, width: '100%', border: 0, background: 'none', padding: '10px 0', fontSize: 15, fontWeight: 700, color: '#666', cursor: 'pointer' }}
        >
          {done || !evt ? L('حسنًا', 'OK') : L('ليس الآن', 'Not now')}
        </button>
      </div>
    </div>
  );
}
