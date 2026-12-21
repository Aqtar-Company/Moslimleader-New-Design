'use client';

// One place for the free web apps that go with the games: /alwah, /salat, /hajj.
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';

const APPS = [
  {
    href: '/alwah', icon: '/alwah/icon-192.png', color: '#138a36', shop: '/shop/alwah',
    ar: 'ألواح', en: 'Alwah',
    textAr: 'تعلّم قراءة جزء عمّ لوحًا لوحًا: اضغط على الكلمة لتسمعها، أو استمع إلى السطر واللوح والسورة كاملة.',
    textEn: "Learn to read Juz' Amma board by board: tap a word to hear it, or listen to a line, a board or the whole surah.",
    gameAr: 'مع لعبة ألواح', gameEn: 'Goes with the Alwah boards',
  },
  {
    href: '/salat', icon: '/ar/salat/icon.png', color: '#1d4f91', shop: '/shop/pray-hajj-game',
    ar: 'تعلّم الصلاة', en: 'Learn to Pray',
    textAr: 'وجّه الكاميرا إلى صور اللعبة أو إلى السجادة، فيظهر ولد يصلي أمامك خطوة بخطوة مع الأذكار والتلاوة.',
    textEn: 'Point the camera at the game pictures or the rug, and a boy prays in front of you step by step, with the words of each step.',
    gameAr: 'مع لعبة الصلاة وقصة الحج', gameEn: 'Goes with the Prayer & Hajj game',
  },
  {
    href: '/hajj', icon: '/ar/hajj/icon.png', color: '#0f6b3a', shop: '/shop/pray-hajj-game',
    ar: 'قصة الحج', en: 'The Hajj Story',
    textAr: 'وجّه الكاميرا إلى لوحة قصة الحج، فتظهر خطوات الحج العشر مجسّمة ومتحركة مع الشرح بالصوت، ثم اختبر نفسك.',
    textEn: 'Point the camera at the Hajj Story board and the ten steps of Hajj appear in 3D with narration, then take a short quiz.',
    gameAr: 'مع لعبة الصلاة وقصة الحج', gameEn: 'Goes with the Prayer & Hajj game',
  },
];

export default function AppsPage() {
  const { isRtl } = useLang();
  const L = (a: string, e: string) => (isRtl ? a : e);
  const p = (href: string) => (isRtl ? href : `/en${href}`);

  return (
    <main className="max-w-4xl mx-auto px-4 pt-24 pb-12 md:pt-28" dir={isRtl ? 'rtl' : 'ltr'}>
      <h1 className="text-3xl md:text-4xl font-black text-center text-gray-900">
        {L('تطبيقات ألعاب مسلم ليدر', 'Moslim Leader game apps')}
      </h1>
      <p className="mt-3 text-center text-gray-600 leading-relaxed">
        {L('تطبيقات مجانية تعمل من متصفح الهاتف مباشرة، دون تحميل، وتكمل ألعاب مسلم ليدر.',
          'Free apps that run in the phone browser, nothing to install, made to go with Moslim Leader games.')}
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {APPS.map((a) => (
          <div key={a.href} className="flex flex-col rounded-3xl border-2 bg-white p-5 shadow-sm" style={{ borderColor: a.color }}>
            <Link href={p(a.href)} className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.icon} alt="" width={64} height={64} className="rounded-2xl shrink-0" />
              <span className="text-xl font-black" style={{ color: a.color }}>{L(a.ar, a.en)}</span>
            </Link>
            <p className="mt-3 flex-1 text-gray-700 leading-relaxed">{L(a.textAr, a.textEn)}</p>
            <Link href={p(a.href)} className="mt-4 rounded-2xl py-3 text-center font-black text-white" style={{ background: a.color }}>
              {L('افتح التطبيق', 'Open the app')}
            </Link>
            <Link href={p(a.shop)} className="mt-2 text-center text-sm font-bold text-gray-500 hover:underline">
              {L(a.gameAr, a.gameEn)}
            </Link>
          </div>
        ))}
      </div>
    </main>
  );
}
