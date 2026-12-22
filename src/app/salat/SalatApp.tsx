'use client';

// تعلّم الصلاة بالواقع المعزز — web replacement for the old Unity/Vuforia app (com.Aqtar.PrayGame).
// The boy model and his 10 clips come from that app; see docs/ar-apps.md.
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ArStage, { AR_V, type ArStageApi } from '@/components/ar/ArStage';
import s from '@/components/ar/ArApp.module.css';
import { useLang } from '@/context/LanguageContext';

const BASE = '/ar/salat';
const v = (p: string) => `${BASE}/${p}?v=${AR_V}`;

// Each clip is a transition between two positions. `from` is the position a step starts in
// (used when the child jumps to a step), `seq` the clips it plays.
type Step = {
  ar: string; en: string; textAr: string; textEn: string;
  dhikrAr?: string; dhikrEn?: string;
  from: [string, boolean?]; seq: [string, boolean?][]; reading?: boolean;
};

const TASHAHHUD_AR =
  'التحيات لله، والصلوات والطيبات، السلام عليك أيها النبي ورحمة الله وبركاته، السلام علينا وعلى عباد الله الصالحين، ' +
  'أشهد أن لا إله إلا الله، وأشهد أن محمدًا عبده ورسوله. ' +
  'اللهم صلِّ على محمد وعلى آل محمد، كما صليت على إبراهيم وعلى آل إبراهيم، إنك حميد مجيد. ' +
  'اللهم بارك على محمد وعلى آل محمد، كما باركت على إبراهيم وعلى آل إبراهيم، إنك حميد مجيد.';

const STEPS: Step[] = [
  { ar: 'تكبيرة الإحرام', en: 'Opening takbir',
    textAr: 'يقف المصلي مستقبلًا القبلة، وينوي الصلاة، ثم يرفع يديه ويقول:',
    textEn: 'Stand facing the qibla, make the intention, then raise your hands and say:',
    dhikrAr: 'الله أكبر', dhikrEn: 'Allahu Akbar (Allah is the Greatest)',
    from: ['takper-1', true], seq: [['takper-1']] },
  { ar: 'القيام والقراءة', en: 'Standing and reciting', reading: true,
    textAr: 'يضع يده اليمنى على اليسرى فوق صدره، ويقرأ سورة الفاتحة، ثم ما تيسّر من القرآن.',
    textEn: 'Place your right hand over your left on your chest, recite al-Fatiha, then another surah.',
    from: ['takper-1'], seq: [['pose-2']] },
  { ar: 'الركوع', en: "Ruku' (bowing)",
    textAr: 'يكبّر ويركع، فيضع يديه على ركبتيه ويجعل ظهره مستويًا، ويقول ثلاث مرات:',
    textEn: 'Say Allahu Akbar and bow with your hands on your knees and your back straight, then say three times:',
    dhikrAr: 'سبحان ربي العظيم', dhikrEn: 'Subhana Rabbiyal-Azim (Glory be to my Lord, the Most Great)',
    from: ['pose-2'], seq: [['sgwd-3']] },
  { ar: 'الرفع من الركوع', en: "Rising from ruku'",
    textAr: 'يرفع رأسه ويديه ويقف مستقيمًا، ويقول:',
    textEn: 'Rise and stand up straight, raising your hands, and say:',
    dhikrAr: 'سمع الله لمن حمده، ربنا ولك الحمد', dhikrEn: "Sami'a Allahu liman hamidah, Rabbana wa lakal-hamd",
    from: ['sgwd-3'], seq: [['pose-4']] },
  { ar: 'السجود', en: 'Sujud (prostration)',
    textAr: 'يكبّر ويسجد على الجبهة مع الأنف، والكفين، والركبتين، وأطراف القدمين، ويقول ثلاث مرات:',
    textEn: 'Say Allahu Akbar and prostrate on your forehead and nose, palms, knees and toes, then say three times:',
    dhikrAr: 'سبحان ربي الأعلى', dhikrEn: "Subhana Rabbiyal-A'la (Glory be to my Lord, the Most High)",
    from: ['pose-4'], seq: [['roqw3-5']] },
  { ar: 'الجلوس بين السجدتين', en: 'Sitting between the two prostrations',
    textAr: 'يكبّر ويرفع من السجود ويجلس، ويقول:',
    textEn: 'Say Allahu Akbar, rise from prostration and sit, then say:',
    dhikrAr: 'ربِّ اغفر لي، ربِّ اغفر لي', dhikrEn: 'Rabbighfir li, Rabbighfir li (My Lord, forgive me)',
    from: ['roqw3-5'], seq: [['poseRoqw3-6']] },
  { ar: 'السجدة الثانية', en: 'Second prostration',
    textAr: 'يكبّر ويسجد مرة ثانية مثل الأولى. وبهذا تتم الركعة، ثم يقوم إلى الركعة التالية ويصليها بالطريقة نفسها.',
    textEn: 'Say Allahu Akbar and prostrate again as before. This completes one rak‘ah; stand up and pray the next one the same way.',
    dhikrAr: 'سبحان ربي الأعلى', dhikrEn: "Subhana Rabbiyal-A'la",
    from: ['poseRoqw3-6'], seq: [['poseRoqw3-6', true]] },
  { ar: 'التشهد', en: 'Tashahhud',
    textAr: 'في آخر الصلاة يجلس المصلي، ويشير بإصبع السبابة، ويقرأ التشهد:',
    textEn: 'At the end of the prayer, sit, point with your index finger and recite the tashahhud:',
    dhikrAr: TASHAHHUD_AR,
    dhikrEn: "At-tahiyyatu lillah, was-salawatu wat-tayyibat, as-salamu 'alayka ayyuhan-nabiyyu wa rahmatullahi wa barakatuh, as-salamu 'alayna wa 'ala 'ibadillahis-salihin. Ash-hadu an la ilaha illallah, wa ash-hadu anna Muhammadan 'abduhu wa rasuluh. Then the prayer upon the Prophet (as-salat al-Ibrahimiyyah).",
    from: ['roqw3-5'], seq: [['poseRoqw3-6'], ['ta7yat-7']] },
  { ar: 'التسليم', en: 'Taslim (ending the prayer)',
    textAr: 'يلتفت إلى اليمين ثم إلى اليسار، ويقول في كل مرة:',
    textEn: 'Turn your head to the right, then to the left, saying each time:',
    dhikrAr: 'السلام عليكم ورحمة الله', dhikrEn: 'As-salamu alaykum wa rahmatullah',
    from: ['ta7yat-7'], seq: [['taslem-8']] },
];

const SURAHS: [string, string, string][] = [
  ['ad-dhuha', 'الضحى', 'Ad-Duha'],
  ['ash-sharh', 'الشرح', 'Ash-Sharh'],
  ['at-tin', 'التين', 'At-Tin'],
  ['al-zalzalah', 'الزلزلة', 'Az-Zalzalah'],
  ['al-adiyat', 'العاديات', "Al-'Adiyat"],
  ['al-qariah', 'القارعة', "Al-Qari'ah"],
  ['at-takathour', 'التكاثر', 'At-Takathur'],
  ['al-asr', 'العصر', "Al-'Asr"],
  ['al-humaza', 'الهمزة', 'Al-Humazah'],
  ['al-fil', 'الفيل', 'Al-Fil'],
  ['al-ikhlas', 'الإخلاص', 'Al-Ikhlas'],
];

// Targets in the order they were compiled into salat.mind: box cover, prayer-times board, steps poster, prayer rug.
// On the rug the boy faces the top of the rug (the qibla) and stands near its bottom edge.
const TARGETS = [
  { layout: { faceViewer: true } },
  { layout: { faceViewer: true } },
  { layout: { faceViewer: true } },
  { layout: { shiftY: -0.55, scale: 2.6 } },
];
const VIEWER_LAYOUT = { faceViewer: true, yaw: -0.55, scale: 0.85 };

const arNum = (n: number) => n.toLocaleString('ar-EG');

export default function SalatApp() {
  const { lang } = useLang();
  const en = lang === 'en';
  const L = (a: string, e: string) => (en ? e : a);
  const num = (n: number) => (en ? String(n) : arNum(n));

  // Opens straight on the 3D boy; the camera (AR) is one tap away.
  const [mode, setMode] = useState<'intro' | 'ar' | 'viewer'>('viewer');
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState<ArStageApi | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [found, setFound] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [surah, setSurah] = useState(SURAHS[10][0]);
  const [reading, setReading] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const run = useRef(0);          // bumps on every new step run; stale runs stop
  const doneStep = useRef(-1);    // last step whose clips finished (so "next" continues without a jump)
  const played = useRef(-1);      // step already started since it was chosen

  const hush = useCallback(() => {
    const a = audio.current;
    if (a) { a.onended = null; a.pause(); }
    setReading(false);
  }, []);

  const read = useCallback((files: string[]) => {
    if (!audio.current) audio.current = new Audio();
    const a = audio.current;
    let i = 0;
    const next = () => {
      if (i >= files.length) { a.onended = null; setReading(false); return; }
      a.src = v(`audio/${files[i++]}.mp3`);
      a.play().catch(() => setReading(false));
    };
    a.pause();
    a.onended = next;
    setReading(true);
    next();
  }, []);

  const runStep = useCallback(async (i: number) => {
    if (!stage) return;
    const my = ++run.current;
    const st = STEPS[i];
    if (doneStep.current !== i - 1) stage.pose(st.from[0], st.from[1]);
    doneStep.current = -1;
    for (const [clip, reverse] of st.seq) {
      const ok = await stage.play(clip, { reverse: !!reverse, fade: 0.15 });
      if (!ok || my !== run.current) return;
    }
    doneStep.current = i;
  }, [stage]);

  // load the boy once per stage
  useEffect(() => {
    if (!stage) return;
    setLoaded(false);
    stage.show(v('boy.glb'), { fit: 'figure', height: 0.6, loop: false })
      .then((ok) => { if (ok) { stage.pose('takper-1', true); setLoaded(true); } })
      .catch(() => setErr('model'));
  }, [stage]);

  // play the step: in the viewer as soon as it is chosen; in AR when a picture is in view
  useEffect(() => {
    if (!loaded || mode === 'intro') return;
    if (mode === 'ar' && !found) return;
    if (played.current === step) return;   // tracking flicker must not restart the step
    played.current = step;
    runStep(step);
    if (STEPS[step].reading) read(['al-fatiha', surah]);
    // the surah choice only matters when the step starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, loaded, mode, found, runStep, read]);

  useEffect(() => () => hush(), [hush]);

  const start = (m: 'ar' | 'viewer') => {
    hush();
    setErr(null); setFound(false); setStage(null); setLoaded(false); setMode(m);
    doneStep.current = -1; played.current = -1;
    if (!audio.current) audio.current = new Audio();
    audio.current.muted = true; audio.current.play().catch(() => {}); audio.current.muted = false;
  };
  const stop = () => { hush(); setStage(null); setLoaded(false); setMode('intro'); };
  const go = (i: number) => { hush(); played.current = -1; setStep(Math.max(0, Math.min(STEPS.length - 1, i))); };
  const replay = () => {
    doneStep.current = -1;
    runStep(step);
    if (STEPS[step].reading) read(['al-fatiha', surah]);
  };

  const onError = (e: unknown) => {
    const name = (e as { name?: string })?.name || '';
    setErr(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' ? 'nocam' : 'fail');
    setMode('intro');
  };

  const st = STEPS[step];
  const errText =
    err === 'denied' ? L('لم يُسمح للموقع باستخدام الكاميرا. اسمح بالكاميرا من إعدادات المتصفح، أو شاهد الخطوات دون كاميرا.', 'Camera access was blocked. Allow the camera in your browser settings, or watch without the camera.')
    : err === 'nocam' ? L('لم نجد كاميرا في هذا الجهاز. يمكنك مشاهدة الخطوات دون كاميرا.', 'No camera was found on this device. You can watch without the camera.')
    : err ? L('تعذّر تشغيل الواقع المعزز على هذا المتصفح. جرّب متصفح Chrome أو Safari، أو شاهد دون كاميرا.', 'AR could not start in this browser. Try Chrome or Safari, or watch without the camera.')
    : null;
  const pics: [string, string, string][] = [
    ['target-1.jpg', 'غلاف العلبة', 'The box cover'],
    ['target-2.jpg', 'لوحة مواقيت الصلاة', 'The prayer times board'],
    ['target-3.jpg', 'ملصق خطوات الصلاة', 'The prayer steps poster'],
    ['target-prayer.jpg', 'سجادة الصلاة', 'The prayer rug'],
  ];

  return (
    <div className={s.app} dir={en ? 'ltr' : 'rtl'} lang={lang} style={{ ['--accent' as string]: '#ffcc00', ['--accent-ink' as string]: '#3a2a00', ['--deep' as string]: '#1d4f91' }}>
      <header className={s.top}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={v('icon.png')} alt="" />
        <h1>{L('تعلّم الصلاة', 'Learn to Pray')}</h1>
        <Link href={en ? '/en/shop/pray-hajj-game' : '/shop/pray-hajj-game'}>{L('اطلب اللعبة', 'Get the game')}</Link>
      </header>

      <div className={`${s.stageWrap} ${mode === 'viewer' ? s.viewerBg : ''}`}>
        {mode !== 'intro' && (
          <ArStage
            key={mode}
            className={s.stage}
            mode={mode}
            mind={v('salat.mind')}
            targets={TARGETS}
            viewerLayout={VIEWER_LAYOUT}
            onReady={setStage}
            onFound={() => setFound(true)}
            onLost={() => setFound(false)}
            onError={onError}
          />
        )}

        {mode === 'intro' && (
          <div className={s.intro}>
            <div className={s.targets}>
              {pics.map(([f, a, e]) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={f} src={v(f)} alt={L(a, e)} title={L(a, e)} />
              ))}
            </div>
            <p>{L('وجّه كاميرا الهاتف إلى غلاف العلبة، أو لوحة المواقيت، أو ملصق خطوات الصلاة، أو سجادة الصلاة، فيظهر لك ولد يصلي أمامك خطوة بخطوة.',
              'Point your phone camera at the box cover, the prayer times board, the steps poster or the prayer rug, and a boy appears and prays in front of you, step by step.')}</p>
            {errText && <p className={s.error}>{errText}</p>}
            <div className={s.btns}>
              <button className={s.primary} onClick={() => start('ar')}>📷 {L('ابدأ بالكاميرا', 'Start with the camera')}</button>
              <button className={s.secondary} onClick={() => start('viewer')}>{L('شاهد دون كاميرا', 'Watch without the camera')}</button>
            </div>
            <p className={s.small}>{L('تعمل على متصفح الهاتف مباشرة، دون تحميل تطبيق.', 'Works in the phone browser, nothing to install.')}</p>
          </div>
        )}

        {mode !== 'intro' && !loaded && <div className={s.loading}>{L('جارٍ التحميل…', 'Loading…')}</div>}
        {mode === 'ar' && loaded && !found && (
          <div className={s.hint}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v('target-3.jpg')} alt="" />
            <span>{L('وجّه الكاميرا إلى إحدى صور اللعبة أو إلى السجادة', 'Point the camera at one of the game pictures or the rug')}</span>
          </div>
        )}
        {mode !== 'intro' && (
          <div className={s.stageBtns}>
            <button onClick={stop}>✕ {L('إغلاق', 'Close')}</button>
            {mode === 'viewer' && <button onClick={() => start('ar')}>📷 {L('الكاميرا', 'Camera')}</button>}
          </div>
        )}
      </div>

      {mode !== 'intro' && (
        <section className={s.panel} aria-live="polite">
          <div className={s.stepHead}>
            <span className={s.num}>{num(step + 1)}</span>
            <h2>{L(st.ar, st.en)}</h2>
          </div>
          <p className={s.caption}>{L(st.textAr, st.textEn)}</p>
          {st.dhikrAr && <p className={s.dhikr} lang={en ? 'en' : 'ar'}>{L(st.dhikrAr, st.dhikrEn || st.dhikrAr)}</p>}
          {st.reading && (
            <select className={s.select} value={surah} aria-label={L('السورة بعد الفاتحة', 'Surah after al-Fatiha')}
              onChange={(e) => { setSurah(e.target.value); read(['al-fatiha', e.target.value]); }}>
              {SURAHS.map(([id, a, e]) => <option key={id} value={id}>{L(`الفاتحة ثم سورة ${a}`, `Al-Fatiha, then ${e}`)}</option>)}
            </select>
          )}
          <div className={s.row}>
            <button onClick={() => go(step - 1)} disabled={step === 0}>{L('السابق', 'Back')}</button>
            <button className={s.iconBtn} onClick={reading ? hush : replay} aria-label={reading ? L('إيقاف التلاوة', 'Stop recitation') : L('أعد الحركة', 'Replay')}>
              {reading ? '⏸' : '↻'}
            </button>
            {step < STEPS.length - 1 ? (
              <button className={s.go} onClick={() => go(step + 1)}>{L('التالي', 'Next')}</button>
            ) : (
              <button className={s.go} onClick={() => go(0)}>{L('من البداية', 'Start again')}</button>
            )}
          </div>
          <nav className={s.chips} aria-label={L('خطوات الصلاة', 'Prayer steps')}>
            {STEPS.map((x, i) => (
              <button key={i} aria-current={i === step} onClick={() => go(i)} title={L(x.ar, x.en)}>{num(i + 1)}</button>
            ))}
          </nav>
        </section>
      )}
    </div>
  );
}
