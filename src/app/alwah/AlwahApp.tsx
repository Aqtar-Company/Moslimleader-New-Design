'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/context/LanguageContext';
import RAW from './data.json';
import s from './AlwahApp.module.css';

/** One cell of a board: the words, and the number of the ayah it ends (0 when it ends none). */
type Cell = [string, number];
type Surah = { id: number; sura: number; name: string; en: string; basmala: boolean; ayat: number; lines: Cell[][] };

const SURAHS = RAW as unknown as Surah[];
/** A board («لوح») is five lines, as on the printed boards. */
const PER_LAWH = 5;
/** Bump when the recordings change, so browsers drop the cached copies. */
const AUDIO_V = 1;
const REPEATS = [1, 3, 5, 10];
const STORE = 'alwah:v1';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arNum = (n: number) => String(n).replace(/\d/g, d => AR_DIGITS[+d]);
const ORDINALS = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];

const lineUrl = (id: number, line: number) => `/alwah/audio/${id}/${line}.mp3?v=${AUDIO_V}`;
const cellUrl = (id: number, line: number, cell: number) => `/alwah/audio/${id}/${line}-${cell}.mp3?v=${AUDIO_V}`;
const BASMALA_URL = `/alwah/audio/basmala.mp3?v=${AUDIO_V}`;

const letters = (t: string) => t.replace(/[^\u0621-\u064a\u0671]/g, '').length;
/** The printed boards are a fixed grid: four squares a line, five lines a board. */
const COLS = 4;
/** Tap → `tap`, press and hold → `hold` (as in the old app). */
// Shared across renders: holding a square plays its line, which re-renders the board before the click arrives.
const hold = { timer: 0, done: false };
function press(tap: () => void, onHold: () => void) {
  const clear = () => { window.clearTimeout(hold.timer); hold.timer = 0; };
  return {
    onPointerDown: () => { hold.done = false; clear(); hold.timer = window.setTimeout(() => { hold.done = true; onHold(); }, 450); },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => { clear(); if (hold.done) { hold.done = false; return; } tap(); },
  };
}
const lawhCount = (su: Surah) => Math.ceil(su.lines.length / PER_LAWH);
/** «٣ آيات» but «١٥ آية»: Arabic counts take the plural only from three to ten. */
const count = (n: number, one: string, two: string, few: string, many: string) =>
  n === 1 ? one : n === 2 ? two : n <= 10 ? `${arNum(n)} ${few}` : `${arNum(n)} ${many}`;
const surahTitle = (su: Surah) => (su.id === 116 ? 'آية الكرسي' : `سورة ${su.name}`);

type Step = { url: string; line?: number; cell?: number; basmala?: boolean; gap?: number };
type Now = { line?: number; cell?: number; basmala?: boolean; seq: boolean } | null;
type Saved = { id: number; lawh: number };

function Icon({ d, size = 24 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
const I = {
  speaker: 'M11 5 6 9H3v6h3l5 4V5Z M15.5 8.5a5 5 0 0 1 0 7 M18.5 5.5a9 9 0 0 1 0 13',
  right: 'M9 18l6-6-6-6',
  left: 'M15 18l-6-6 6-6',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Z M8 7h8',
  stop: 'M7 7h10v10H7z',
  close: 'M18 6 6 18 M6 6l12 12',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z',
};

/** Where the surah with this id sits in SURAHS (the first one when there is none). */
const findSurah = (id: number) => Math.max(0, SURAHS.findIndex(x => x.id === id));
const clampLawh = (i: number, lw: number) => Math.min(Math.max(0, lw), lawhCount(SURAHS[i]) - 1);

export default function AlwahApp({ initialId, initialLawh }: { initialId: number; initialLawh: number }) {
  const { lang } = useLang();
  const en = lang === 'en';
  const L = (ar: string, english: string) => (en ? english : ar);

  const [idx, setIdx] = useState(() => findSurah(initialId));
  const [lawh, setLawh] = useState(() => clampLawh(findSurah(initialId), initialLawh));
  const [repeat, setRepeat] = useState(1);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [sheet, setSheet] = useState(false);
  const [now, setNow] = useState<Now>(null);
  // Set once the saved place has been read: saving before that would overwrite it with the defaults.
  const [ready, setReady] = useState(false);

  const su = SURAHS[idx];
  const pages = lawhCount(su);
  const first = lawh * PER_LAWH; // index of the board's first line
  const rows = su.lines.slice(first, first + PER_LAWH);

  // ── Where we were: a link's ?s=&l= is already drawn (see page.tsx); otherwise this browser's memory. ──
  useEffect(() => {
    let st: { id?: number; lawh?: number; repeat?: number; saved?: Saved[] } = {};
    try { st = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { /* private mode */ }
    if (!initialId && st.id) {
      const i = findSurah(st.id);
      setIdx(i);
      setLawh(clampLawh(i, st.lawh ?? 0));
    }
    if (st.repeat && REPEATS.includes(st.repeat)) setRepeat(st.repeat);
    if (Array.isArray(st.saved)) setSaved(st.saved.filter(x => SURAHS.some(y => y.id === x.id)));
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORE, JSON.stringify({ id: su.id, lawh, repeat, saved })); } catch { /* ignore */ }
    const url = new URL(window.location.href);
    url.searchParams.set('s', String(su.id));
    url.searchParams.set('l', String(lawh + 1));
    window.history.replaceState(null, '', url);
  }, [ready, su.id, lawh, repeat, saved]);

  // ── Playback: one audio element, a queue of steps, and a token so a new tap cancels the old queue. ──
  const audio = useRef<HTMLAudioElement | null>(null);
  const queue = useRef<Step[]>([]);
  const token = useRef(0);

  const stop = useCallback(() => {
    token.current++;
    queue.current = [];
    audio.current?.pause();
    setNow(null);
  }, []);

  const play = useCallback((steps: Step[], seq = false) => {
    const a = (audio.current ??= new Audio());
    const mine = ++token.current;
    queue.current = steps.slice();
    const next = () => {
      if (mine !== token.current) return;
      const st = queue.current.shift();
      if (!st) { setNow(null); return; }
      setNow({ line: st.line, cell: st.cell, basmala: st.basmala, seq });
      a.onended = () => window.setTimeout(next, st.gap ?? 200);
      a.onerror = () => window.setTimeout(next, 0);
      a.src = st.url;
      a.play().catch(() => { if (mine === token.current) setNow(null); });
    };
    next();
  }, []);

  useEffect(() => () => { token.current++; audio.current?.pause(); }, []);

  const lineSteps = (lineIdx: number, times: number): Step[] =>
    Array.from({ length: times }, (_, k) => ({ url: lineUrl(su.id, lineIdx + 1), line: lineIdx, gap: k === times - 1 ? 450 : 700 }));

  const playCell = (lineIdx: number, c: number) => play([{ url: cellUrl(su.id, lineIdx + 1, c + 1), line: lineIdx, cell: c }]);
  const playLine = (lineIdx: number) => play(lineSteps(lineIdx, repeat));
  const playLawh = () => play(rows.flatMap((_, k) => lineSteps(first + k, repeat)), true);
  const playSurah = () => {
    const steps: Step[] = su.basmala ? [{ url: BASMALA_URL, basmala: true, gap: 500 }] : [];
    su.lines.forEach((_, k) => steps.push(...lineSteps(k, repeat)));
    if (lawh !== 0) setLawh(0);
    play(steps, true);
  };

  // While a board or the surah plays through, turn the page with the reader.
  useEffect(() => {
    if (!now?.seq || now.line == null) return;
    const want = Math.floor(now.line / PER_LAWH);
    if (want !== lawh) setLawh(want);
  }, [now, lawh]);

  // Warm the cache with this board's recordings, so the first tap answers at once.
  useEffect(() => {
    const t = window.setTimeout(() => {
      rows.forEach((row, k) => {
        const n = first + k + 1;
        [lineUrl(su.id, n), ...row.map((_, c) => cellUrl(su.id, n, c + 1))].forEach(u => {
          fetch(u, { priority: 'low' } as RequestInit).catch(() => {});
        });
      });
    }, 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [su.id, lawh]);

  const go = (d: number) => {
    const n = lawh + d;
    if (n < 0 || n >= pages) return;
    stop();
    setLawh(n);
  };
  const pickSurah = (i: number, lw = 0) => {
    stop();
    setIdx(i);
    setLawh(lw);
    setSheet(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Swipe across the board: in a right-to-left book the next page comes from the left.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const t = touch.current; touch.current = null;
    if (!t) return;
    const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx > 0 ? 1 : -1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheet) { if (e.key === 'Escape') setSheet(false); return; }
      if (e.key === 'ArrowLeft') go(1);
      else if (e.key === 'ArrowRight') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isSaved = saved.some(x => x.id === su.id && x.lawh === lawh);
  const toggleSave = () =>
    setSaved(v => (isSaved ? v.filter(x => !(x.id === su.id && x.lawh === lawh)) : [...v, { id: su.id, lawh }]));

  const lawhName = (n: number) => (en ? `Board ${n + 1}` : `اللوح ${ORDINALS[n] ?? arNum(n + 1)}`);
  const playing = now !== null;

  return (
    <div className={s.app} dir="rtl" lang="ar" style={!ready && !initialId ? { visibility: 'hidden' } : undefined}>
      <div className={s.bar}>
        <Link href="/" aria-label={L('مسلم ليدر — الرئيسية', 'Moslim Leader — home')}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/alwah/logo.webp" alt={L('ألواح', 'Alwah')} className={s.logo} width={44} height={40} />
        </Link>
        <button type="button" className={s.surahButton} onClick={() => setSheet(true)} aria-haspopup="dialog">
          <Icon d={I.book} size={20} />
          {L('اختر سورة', 'Choose a surah')}
        </button>
      </div>

      <div className={s.main}>
        <div className={s.head}>
          <button type="button" className={s.navBtn} onClick={() => go(-1)} disabled={lawh === 0} aria-label={L('اللوح السابق', 'Previous board')}>
            <Icon d={I.right} />
          </button>
          <div className={s.title}>
            <div className={s.lawhLabel}>
              {pages === 1 ? L('لوح واحد', 'One board') : en ? `Board ${lawh + 1} of ${pages}` : `${lawhName(lawh)} من ${arNum(pages)}`}
            </div>
          </div>
          <button type="button" className={s.navBtn} onClick={() => go(1)} disabled={lawh >= pages - 1} aria-label={L('اللوح التالي', 'Next board')}>
            <Icon d={I.left} />
          </button>
        </div>

        {pages > 1 && (
          <nav className={s.pages} aria-label={L('ألواح السورة', 'Boards of this surah')}>
            {Array.from({ length: pages }, (_, n) => (
              <button key={n} type="button" className={`${s.page} ${n === lawh ? s.pageOn : ''}`}
                onClick={() => { stop(); setLawh(n); }} aria-current={n === lawh} aria-label={lawhName(n)}>
                {en ? n + 1 : arNum(n + 1)}
              </button>
            ))}
          </nav>
        )}

        <section className={s.board} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} aria-label={`${surahTitle(su)} — ${lawhName(lawh)}`}>
          {/* Like the printed board: board number, bookmark, the surah name in its frame. */}
          <div className={s.boardHead}>
            <span className={s.lawhNo} aria-label={en ? `Board ${lawh + 1} of ${pages}` : `${lawhName(lawh)} من ${arNum(pages)}`}>
              <span>{en ? lawh + 1 : arNum(lawh + 1)}</span>
              <span>{en ? pages : arNum(pages)}</span>
            </span>
            <button type="button" className={`${s.ribbon} ${isSaved ? s.ribbonOn : ''}`} onClick={toggleSave} aria-pressed={isSaved}
              aria-label={isSaved ? L('إزالة اللوح من المحفوظة', 'Remove from saved') : L('حفظ هذا اللوح', 'Save this board')} />
            <h1 className={s.surahName}>{surahTitle(su)}</h1>
          </div>
          {su.basmala && lawh === 0 && (
            <button type="button" className={s.basmala} onClick={() => play([{ url: BASMALA_URL, basmala: true }])}
              style={now?.basmala ? { background: 'var(--yellow)' } : undefined}>
              بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ
            </button>
          )}
          <div className={s.grid4}>
            {Array.from({ length: PER_LAWH }, (_, k) => {
              const li = first + k;
              const row = rows[k];
              const rowOn = !!row && now?.line === li && now.cell == null;
              return (
                <div key={k} className={`${s.row} ${rowOn ? s.rowOn : ''}`}>
                  {Array.from({ length: COLS }, (_, c) => {
                    const cell = row?.[c];
                    if (!cell) {
                      // An empty square still plays its line, so the whole row answers a tap.
                      return row
                        ? <button key={c} type="button" className={s.cell} onClick={() => playLine(li)}
                            aria-label={L(`استمع إلى السطر ${arNum(li + 1)}`, `Listen to line ${li + 1}`)} />
                        : <div key={c} className={s.cell} />;
                    }
                    const [text, ayah] = cell;
                    const on = now?.line === li && now.cell === c;
                    return (
                      <button key={c} type="button" className={`${s.cell} ${on ? s.cellOn : ''}`}
                        aria-label={text}
                        {...press(() => playCell(li, c), () => playLine(li))}>
                        <span className={s.words}>{text}</span>
                        {ayah > 0 && <span className={s.ayah} aria-label={L(`آية ${arNum(ayah)}`, `Ayah ${ayah}`)}>{arNum(ayah)}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </section>

        <p className={s.hint}>
          {L('اضغط على الكلمة لتسمعها، واضغط عليها مطوّلًا لتسمع السطر كاملًا. اسحب اللوح لتنتقل إلى اللوح التالي.',
            'Tap a word to hear it; press and hold to hear the whole line. Swipe the board to turn the page.')}
        </p>

        <div className={s.controls}>
          <div className={s.listen}>
            {playing ? (
              <button type="button" className={`${s.big} ${s.stop}`} onClick={stop}>
                <Icon d={I.stop} size={20} /> {L('إيقاف', 'Stop')}
              </button>
            ) : (
              <>
                <button type="button" className={`${s.big} ${s.bigPrimary}`} onClick={playLawh}>
                  <Icon d={I.speaker} size={20} /> {L('استمع إلى اللوح', 'Play this board')}
                </button>
                <button type="button" className={s.big} onClick={playSurah}>
                  <Icon d={I.speaker} size={20} /> {L('استمع إلى السورة', 'Play the surah')}
                </button>
              </>
            )}
          </div>
          <div className={s.repeat} role="radiogroup" aria-label={L('عدد مرات تكرار السطر', 'Times to repeat each line')}>
            <span className={s.repeatLabel}>{L('كرّر كل سطر:', 'Repeat each line:')}</span>
            {REPEATS.map(n => (
              <button key={n} type="button" role="radio" aria-checked={repeat === n}
                className={`${s.chip} ${repeat === n ? s.chipOn : ''}`} onClick={() => setRepeat(n)}>
                {en ? `${n}×` : n === 1 ? 'مرة' : `${arNum(n)} مرات`}
              </button>
            ))}
          </div>
        </div>

        <div className={s.shop}>
          <p>{L('هذه الصفحة مرافقة لألواح جزء عمّ الخشبية. يقرأ الطفل من اللوح ويستمع هنا.',
            'This page goes with the wooden Juz Amma boards: the child reads from the board and listens here.')}</p>
          <Link href="/shop/alwah" className={s.shopLink}>{L('اطلب الألواح', 'Get the boards')}</Link>
        </div>
      </div>

      {sheet && (
        <>
          <div className={s.sheetBack} onClick={() => setSheet(false)} />
          <div className={s.sheet} role="dialog" aria-modal="true" aria-label={L('اختر سورة', 'Choose a surah')}>
            <div className={s.sheetHead}>
              <span className={s.sheetTitle}>{L('اختر سورة', 'Choose a surah')}</span>
              <button type="button" className={s.close} onClick={() => setSheet(false)} aria-label={L('إغلاق', 'Close')}>
                <Icon d={I.close} size={20} />
              </button>
            </div>

            {saved.length > 0 && (
              <>
                <div className={s.group}>{L('الألواح المحفوظة', 'Saved boards')}</div>
                {saved.map(x => {
                  const i = SURAHS.findIndex(y => y.id === x.id);
                  const sv = SURAHS[i];
                  return (
                    <div key={`${x.id}-${x.lawh}`} className={s.savedItem}>
                      <button type="button" onClick={() => pickSurah(i, Math.min(x.lawh, lawhCount(sv) - 1))} style={{ flex: 1, textAlign: 'start' }}>
                        <span className={s.savedName}>{surahTitle(sv)}</span>{' '}
                        <span className={s.surahItemMeta}>— {lawhName(x.lawh)}</span>
                      </button>
                      <button type="button" className={s.removeSaved} onClick={() => setSaved(v => v.filter(y => y !== x))}
                        aria-label={L('إزالة', 'Remove')}>
                        <Icon d={I.close} size={18} />
                      </button>
                    </div>
                  );
                })}
              </>
            )}

            <div className={s.group}>{L('جزء عمّ', 'Juz Amma')}</div>
            <div className={s.grid}>
              {SURAHS.map((x, i) => x.id >= 78 && x.id <= 114 && (
                <button key={x.id} type="button" className={`${s.surahItem} ${i === idx ? s.surahItemOn : ''}`} onClick={() => pickSurah(i)}>
                  <span className={s.surahItemName}>{x.name}</span>
                  <span className={s.surahItemMeta}>
                    {en ? `${x.en} · ${lawhCount(x)} boards` : `${count(x.ayat, 'آية واحدة', 'آيتان', 'آيات', 'آية')}، ${count(lawhCount(x), 'لوح واحد', 'لوحان', 'ألواح', 'لوحًا')}`}
                  </span>
                </button>
              ))}
            </div>
            <div className={s.group}>{L('الفاتحة وآية الكرسي', 'Al-Fatihah and Ayat al-Kursi')}</div>
            <div className={s.grid}>
              {SURAHS.map((x, i) => (x.id === 115 || x.id === 116) && (
                <button key={x.id} type="button" className={`${s.surahItem} ${i === idx ? s.surahItemOn : ''}`} onClick={() => pickSurah(i)}>
                  <span className={s.surahItemName}>{x.name}</span>
                  <span className={s.surahItemMeta}>{en ? x.en : x.id === 116 ? 'البقرة ٢٥٥' : count(x.ayat, 'آية واحدة', 'آيتان', 'آيات', 'آية')}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
