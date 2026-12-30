'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLang } from '@/context/LanguageContext';
import Icon, { type IconName } from '@/components/media/Icon';
import type { SiteStats } from '@/lib/site-stats';
import { TAREEQ_GAMES } from '@/lib/tareeq-games';

const POLL_MS = 30_000;
/** A game's players are announced here from this many on. /numbers?games shows them before that. */
const ANNOUNCE_FROM = 100;

/** A number that runs from its previous value to the new one, so a change is seen. */
function Num({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 900);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + (value - start) * e));
      if (p < 1) raf = requestAnimationFrame(step); else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value]);
  return <span className="tabular-nums">{shown.toLocaleString('en-US')}</span>;
}

function Card({ icon, label, value, note, big }: { icon: IconName; label: string; value: number; note?: string; big?: boolean }) {
  return (
    <div className={`rounded-2xl border border-gray-100 bg-white p-4 sm:p-5 shadow-sm ${big ? 'col-span-2' : ''}`}>
      <div className="flex items-center gap-2 text-gray-500 text-sm">
        <span className="grid place-items-center w-8 h-8 rounded-full bg-[#F5C518]/15 text-[#a07d00]"><Icon name={icon} size={17} /></span>
        <span>{label}</span>
      </div>
      <div className={`mt-2 font-extrabold text-gray-900 ${big ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'}`}><Num value={value} /></div>
      {note && <div className="mt-1 text-xs text-gray-400">{note}</div>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-lg font-bold text-gray-900 mb-3">{title}</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{children}</div>
    </section>
  );
}

export default function NumbersClient({ initial }: { initial: SiteStats | null }) {
  const { lang } = useLang();
  const isEn = lang === 'en';
  const [s, setS] = useState<SiteStats | null>(initial);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [allGames, setAllGames] = useState(false);
  useEffect(() => { setAllGames(new URLSearchParams(window.location.search).has('games')); }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch('/api/stats', { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
        if (!r.ok) throw new Error(String(r.status));
        const d = (await r.json()) as SiteStats;
        if (alive) { setS(d); setFailed(false); }
      } catch { if (alive) setFailed(true); }
      if (alive && document.visibilityState === 'visible') timer = setTimeout(load, POLL_MS);
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') { clearTimeout(timer); load(); }
      else clearTimeout(timer);
    };
    if (!initial) load(); else timer = setTimeout(load, POLL_MS);
    document.addEventListener('visibilitychange', onVis);
    const tick = setInterval(() => setNow(Date.now()), 5_000);
    return () => { alive = false; clearTimeout(timer); clearInterval(tick); document.removeEventListener('visibilitychange', onVis); };
  }, [initial]);

  const regionName = useMemo(() => {
    try { const dn = new Intl.DisplayNames([isEn ? 'en' : 'ar'], { type: 'region' }); return (c: string) => dn.of(c) ?? c; }
    catch { return (c: string) => c; }
  }, [isEn]);

  const ago = s ? Math.max(0, Math.round((now - new Date(s.at).getTime()) / 1000)) : 0;
  const agoText = ago < 10 ? (isEn ? 'just now' : 'الآن') : ago < 60
    ? (isEn ? `${ago}s ago` : `منذ ${ago} ثانية`)
    : (isEn ? `${Math.round(ago / 60)} min ago` : `منذ ${Math.round(ago / 60)} دقيقة`);
  const since = s?.visits.since
    ? new Date(s.visits.since + 'T12:00:00').toLocaleDateString(isEn ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;
  const maxCountry = s?.countries.top[0]?.n || 1;

  return (
    <main dir={isEn ? 'ltr' : 'rtl'} className="min-h-screen bg-[#fafaf7] pt-28 pb-20">
      <div className="max-w-5xl mx-auto px-4">
        <header className="text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900">{isEn ? 'Moslim Leader in numbers' : 'أرقام مسلم ليدر'}</h1>
          <p className="mt-2 text-gray-500">{isEn ? 'Live — updates on its own.' : 'أرقام حيّة تتحدث وحدها أولاً بأول.'}</p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white border border-gray-100 px-3 py-1 text-xs text-gray-500">
            <span className={`w-2 h-2 rounded-full ${failed ? 'bg-amber-500' : 'bg-green-500 animate-pulse'}`} />
            {failed
              ? (isEn ? 'Connection lost — retrying' : 'انقطع الاتصال — نعيد المحاولة')
              : (<>{isEn ? 'Live' : 'مباشر'}{s && <> · {isEn ? 'updated' : 'آخر تحديث'} {agoText}</>}</>)}
          </div>
        </header>

        {!s ? (
          <p className="mt-16 text-center text-gray-400">{isEn ? 'Loading the numbers…' : 'جاري تحميل الأرقام…'}</p>
        ) : (
          <>
            <Section title={isEn ? 'Visitors' : 'الزوار'}>
              <div className="col-span-2 lg:col-span-1 rounded-2xl bg-gray-900 text-white p-4 sm:p-5 shadow-sm">
                <div className="flex items-center gap-2 text-white/70 text-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse" />
                  {isEn ? 'On the site now' : 'على الموقع الآن'}
                </div>
                <div className="mt-2 text-4xl font-extrabold"><Num value={s.visits.online} /></div>
              </div>
              <Card icon="eye" label={isEn ? 'Visitors today' : 'زوار اليوم'} value={s.visits.todayVisitors}
                note={isEn ? `${s.visits.todayViews.toLocaleString('en-US')} page views` : `${s.visits.todayViews.toLocaleString('en-US')} مشاهدة صفحة`} />
              <Card icon="trend" label={isEn ? 'Last 30 days' : 'آخر ٣٠ يوماً'} value={s.visits.monthVisitors} />
              <Card icon="clock" label={isEn ? 'All visits' : 'إجمالي الزيارات'} value={s.visits.totalVisitors}
                note={since ? (isEn ? `Counting since ${since}` : `العدّاد بدأ يوم ${since}`) : (isEn ? 'Counting starts today' : 'العدّاد يبدأ من اليوم')} />
            </Section>

            <Section title={isEn ? 'Who bought our publications' : 'من اقتنوا إصداراتنا'}>
              <Card big icon="heart" label={isEn ? 'Buyers in total' : 'إجمالي المشترين'} value={s.buyers.total}
                note={isEn ? 'Each person counted once, shop and library together' : 'كل شخص يُحسب مرة واحدة — المتجر والمكتبة معاً'} />
              <Card icon="cart" label={isEn ? 'Copies delivered' : 'نسخ مطبوعة طُلبت'} value={s.buyers.copies}
                note={isEn ? `${s.buyers.shopOrders.toLocaleString('en-US')} orders · ${s.buyers.shopCustomers.toLocaleString('en-US')} customers` : `${s.buyers.shopOrders.toLocaleString('en-US')} طلب · ${s.buyers.shopCustomers.toLocaleString('en-US')} عميل`} />
              <Card icon="book" label={isEn ? 'Digital library readers' : 'قرّاء المكتبة الرقمية'} value={s.buyers.digitalReaders}
                note={isEn ? `${s.buyers.digitalOrders.toLocaleString('en-US')} paid purchases` : `${s.buyers.digitalOrders.toLocaleString('en-US')} عملية شراء`} />
            </Section>

            <Section title={isEn ? 'Members' : 'المستخدمون'}>
              <Card icon="badge" label={isEn ? 'Accounts' : 'الحسابات'} value={s.people.accounts} />
              <Card icon="comment" label={isEn ? 'Tareeq members' : 'أعضاء طريق'} value={s.people.tareeq} />
              <Card icon="sparkle" label={isEn ? 'New in the last 30 days' : 'جدد في آخر ٣٠ يوماً'} value={s.people.newThisMonth} />
              <Card icon="audio" label={isEn ? 'Listens & views (free media)' : 'استماع ومشاهدة (الوسائط)'} value={s.media.listens}
                note={isEn ? `${s.media.items.toLocaleString('en-US')} items` : `${s.media.items.toLocaleString('en-US')} مادة`} />
            </Section>

            {s.games.filter(g => allGames || g.players >= ANNOUNCE_FROM).map(g => {
              const game = TAREEQ_GAMES.find(x => x.id === g.id);
              if (!game) return null;
              const from = new Date(g.since + 'T12:00:00').toLocaleDateString(isEn ? 'en-GB' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
              return (
                <Section key={g.id} title={isEn ? `Players of ${game.en.name}` : `لاعبو «${game.ar.name}»`}>
                  <Card icon="badge" label={isEn ? 'Players in total' : 'إجمالي اللاعبين'} value={g.players} note={isEn ? `Counting since ${from}` : `العدّاد بدأ يوم ${from}`} />
                  <Card icon="trend" label={isEn ? 'This month' : 'هذا الشهر'} value={g.month} note={isEn ? `${g.today.toLocaleString('en-US')} today` : `${g.today.toLocaleString('en-US')} اليوم`} />
                  <Card icon="heart" label={isEn ? 'Regular players' : 'يلعبون بانتظام'} value={g.regular} note={isEn ? 'Played on 3 days or more' : 'لعبوا في 3 أيام مختلفة أو أكثر'} />
                  <Card icon="sparkle" label={isEn ? 'Levels started' : 'مرات اللعب'} value={g.plays} note={isEn ? `${g.returned.toLocaleString('en-US')} came back another day` : `${g.returned.toLocaleString('en-US')} رجعوا في يوم آخر`} />
                </Section>
              );
            })}

            <section className="mt-10">
              <h2 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                <Icon name="globe" size={20} />
                {isEn ? 'Countries we reach' : 'الدول التي وصلنا إليها'}
                <span className="ms-auto text-3xl font-extrabold"><Num value={s.countries.count} /></span>
              </h2>
              <div className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5 shadow-sm">
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5">
                  {s.countries.top.map(c => (
                    <li key={c.code}>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-800">{regionName(c.code)}</span>
                        <span className="text-gray-500 tabular-nums">{c.n.toLocaleString('en-US')}</span>
                      </div>
                      <div dir="ltr" className="mt-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div className="h-full rounded-full bg-[#F5C518] transition-all duration-700" style={{ width: `${Math.max(3, (c.n / maxCountry) * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-gray-400">
                  {isEn ? 'People per country, from accounts, delivery addresses and library readers.' : 'عدد الأشخاص في كل دولة — من الحسابات وعناوين الشحن وقرّاء المكتبة.'}
                </p>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
