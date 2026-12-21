'use client';

// قصة الحج بالواقع المعزز — web replacement for the old Unity/Vuforia app (com.aqtar.Hajj).
// See docs/ar-apps.md for how the scenes, target and audio were extracted.
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ArStage, { AR_V, type ArStageApi } from '@/components/ar/ArStage';
import s from '@/components/ar/ArApp.module.css';
import { useLang } from '@/context/LanguageContext';

const BASE = '/ar/hajj';
const v = (p: string) => `${BASE}/${p}?v=${AR_V}`;

type Step = { ar: string; en: string; textAr: string; textEn: string; seeThrough?: string[] };

// Titles follow the printed board (1–10). Muzdalifah is not on the board, so step 5 mentions it.
const STEPS: Step[] = [
  { ar: 'الإحرام', en: 'Ihram',
    textAr: 'يلبس الحاج ملابس الإحرام، وهي قطعتان من القماش الأبيض، ويقول: لبيك اللهم لبيك.',
    textEn: 'The pilgrim puts on the two white pieces of ihram, makes the intention for Hajj and says: Labbayk Allahumma labbayk.' },
  { ar: 'طواف القدوم', en: 'Tawaf of arrival',
    textAr: 'يصل الحاج إلى مكة، ويطوف حول الكعبة سبع مرات، ويبدأ من الحجر الأسود.',
    textEn: 'On reaching Makkah the pilgrim walks around the Kaaba seven times, starting at the Black Stone.' },
  { ar: 'السعي', en: "Sa'y",
    textAr: 'يمشي الحاج بين جبل الصفا وجبل المروة سبع مرات، ويبدأ من الصفا. وهذا اسمه السعي.',
    textEn: "The pilgrim walks between Safa and Marwah seven times, starting at Safa and ending at Marwah." },
  { ar: 'المبيت بمنى', en: 'Night in Mina', seeThrough: ['مبيت'],
    textAr: 'في اليوم الثامن يذهب الحاج إلى منى، وينام فيها ليلة.',
    textEn: 'On the 8th of Dhul-Hijjah the pilgrim goes to Mina and spends the night there.' },
  { ar: 'الوقوف بعرفة', en: 'Standing at Arafah',
    textAr: 'في اليوم التاسع يذهب الحاج إلى عرفة، ويدعو الله حتى تغرب الشمس، ثم ينام في مزدلفة.',
    textEn: 'On the 9th the pilgrim stands at Arafah praying until sunset, then goes down to Muzdalifah for the night.' },
  { ar: 'رمي جمرة العقبة الكبرى', en: 'Stoning Jamrat al-Aqabah',
    textAr: 'في يوم العيد يرمي الحاج سبع حصوات صغيرة على الجمرة الكبرى، ويقول مع كل حصوة: الله أكبر.',
    textEn: 'On the day of Eid the pilgrim throws seven pebbles at Jamrat al-Aqabah, saying Allahu Akbar with each.' },
  { ar: 'الذبح والحلق', en: 'Sacrifice and shaving',
    textAr: 'يذبح الحاج ذبيحة لله، ثم يحلق شعر رأسه أو يقصّره.',
    textEn: 'The pilgrim offers the sacrifice, then shaves or shortens his hair.' },
  { ar: 'طواف الإفاضة', en: 'Tawaf al-Ifadah',
    textAr: 'يرجع الحاج إلى مكة، ويطوف حول الكعبة مرة أخرى، ويمشي بين الصفا والمروة.',
    textEn: "The pilgrim returns to Makkah for Tawaf al-Ifadah and the Sa'y between Safa and Marwah." },
  { ar: 'رمي الجمرات الثلاث', en: 'Stoning the three Jamarat',
    textAr: 'في الأيام التي بعد العيد يرمي الحاج الجمرات الثلاث: الصغيرة، ثم الوسطى، ثم الكبيرة.',
    textEn: 'During the days of Tashreeq the pilgrim stones the three Jamarat: the small, the middle, then the large.' },
  { ar: 'طواف الوداع', en: 'Farewell Tawaf',
    textAr: 'قبل أن يرجع الحاج إلى بلده، يطوف حول الكعبة طواف الوداع.',
    textEn: 'Before leaving Makkah the pilgrim does the farewell tawaf around the Kaaba.' },
];

type Q = { ar: string; en: string; opts: [string, string][]; right: number };
const QUIZ: Q[] = [
  { ar: 'يبدأ الحاج الطواف حول الكعبة من عند …', en: 'The pilgrim starts the tawaf around the Kaaba at …',
    opts: [['الركن اليماني', 'The Yemeni Corner'], ['الصفا والمروة', 'Safa and Marwah'], ['الحجر الأسود', 'The Black Stone']], right: 2 },
  { ar: 'يبدأ السعي بين الصفا والمروة من جبل الصفا.', en: "The Sa'y between Safa and Marwah starts at Mount Safa.",
    opts: [['عبارة صحيحة', 'True'], ['عبارة خاطئة', 'False']], right: 0 },
  { ar: 'يحلق الحاج رأسه بعد …', en: 'The pilgrim shaves his head after …',
    opts: [['طواف الوداع', 'The farewell tawaf'], ['لبس الإحرام', 'Putting on ihram'], ['ذبح الذبيحة', 'Offering the sacrifice']], right: 2 },
];

const arNum = (n: number) => n.toLocaleString('ar-EG');

export default function HajjApp() {
  const { lang } = useLang();
  const en = lang === 'en';
  const L = (a: string, e: string) => (en ? e : a);
  const num = (n: number) => (en ? String(n) : arNum(n));

  const [mode, setMode] = useState<'intro' | 'ar' | 'viewer'>('intro');
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState<ArStageApi | null>(null);
  const [found, setFound] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<{ i: number; picked: number | null; score: number } | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  const say = useCallback((file: string) => {
    if (!audio.current) audio.current = new Audio();
    const a = audio.current;
    a.pause();
    a.src = v(`audio/${file}.mp3`);
    a.play().catch(() => {});
  }, []);
  const hush = () => audio.current?.pause();

  // load the model for the current step whenever the stage or the step changes
  useEffect(() => {
    if (!stage) return;
    const st = STEPS[step];
    stage.show(v(`${step + 1}.glb`), { fit: 'board', seeThrough: st.seeThrough }).catch(() => setErr('model'));
  }, [stage, step]);

  // narration once per step: in AR when the board is in view, in the viewer when the model is ready
  const said = useRef(-1);
  useEffect(() => {
    if (mode === 'intro' || quiz || !stage) return;
    if (mode === 'ar' && !found) return;
    if (said.current === step) return;
    said.current = step;
    say(String(step + 1));
  }, [step, mode, quiz, stage, found, say]);

  useEffect(() => () => hush(), []);

  const start = (m: 'ar' | 'viewer') => {
    setErr(null); setFound(false); setStage(null); setQuiz(null); setMode(m); said.current = -1;
    // unlock audio on iOS inside the tap
    if (!audio.current) audio.current = new Audio();
    audio.current.muted = true; audio.current.play().catch(() => {}); audio.current.muted = false;
  };
  const stop = () => { hush(); setStage(null); setMode('intro'); };
  const go = (i: number) => { setQuiz(null); said.current = -1; setStep(Math.max(0, Math.min(STEPS.length - 1, i))); };

  const onError = (e: unknown) => {
    const name = (e as { name?: string })?.name || '';
    setErr(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' ? 'nocam' : 'fail');
    setMode('intro');
  };

  const answer = (k: number) => {
    if (!quiz || quiz.picked !== null) return;
    const ok = k === QUIZ[quiz.i].right;
    say(ok ? 'ok' : 'wrong');
    setQuiz({ ...quiz, picked: k, score: quiz.score + (ok ? 1 : 0) });
  };

  const st = STEPS[step];
  const errText =
    err === 'denied' ? L('لم يُسمح للموقع باستخدام الكاميرا. اسمح بالكاميرا من إعدادات المتصفح، أو شاهد الخطوات دون كاميرا.', 'Camera access was blocked. Allow the camera in your browser settings, or watch without the camera.')
    : err === 'nocam' ? L('لم نجد كاميرا في هذا الجهاز. يمكنك مشاهدة الخطوات دون كاميرا.', 'No camera was found on this device. You can watch without the camera.')
    : err ? L('تعذّر تشغيل الواقع المعزز على هذا المتصفح. جرّب متصفح Chrome أو Safari، أو شاهد دون كاميرا.', 'AR could not start in this browser. Try Chrome or Safari, or watch without the camera.')
    : null;

  return (
    <div className={s.app} dir={en ? 'ltr' : 'rtl'} lang={lang} style={{ ['--accent' as string]: '#ffcc00', ['--accent-ink' as string]: '#3a2a00', ['--deep' as string]: '#0f6b3a' }}>
      <header className={s.top}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={v('icon.png')} alt="" />
        <h1>{L('قصة الحج', 'The Hajj Story')}</h1>
        <Link href={en ? '/en/shop/pray-hajj-game' : '/shop/pray-hajj-game'}>{L('اطلب اللعبة', 'Get the game')}</Link>
      </header>

      <div className={`${s.stageWrap} ${mode === 'viewer' ? s.viewerBg : ''}`}>
        {mode !== 'intro' && (
          <ArStage
            key={mode}
            className={s.stage}
            mode={mode}
            mind={v('hajj.mind')}
            targets={[{}]}
            onReady={setStage}
            onFound={() => setFound(true)}
            onLost={() => setFound(false)}
            onError={onError}
          />
        )}

        {mode === 'intro' && (
          <div className={s.intro}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v('board.jpg')} alt={L('لوحة قصة الحج', 'The Hajj Story board')} style={{ width: 170, borderRadius: 14, boxShadow: '0 4px 16px rgba(0,0,0,.18)' }} />
            <p>{L('وجّه كاميرا الهاتف إلى لوحة «قصة الحج»، فتظهر لك كل خطوة من خطوات الحج مجسّمة ومتحركة مع الشرح بالصوت.',
              'Point your phone camera at the Hajj Story board and each step of Hajj appears in 3D with spoken narration.')}</p>
            {errText && <p className={s.error}>{errText}</p>}
            <div className={s.btns}>
              <button className={s.primary} onClick={() => start('ar')}>📷 {L('ابدأ بالكاميرا', 'Start with the camera')}</button>
              <button className={s.secondary} onClick={() => start('viewer')}>{L('شاهد دون كاميرا', 'Watch without the camera')}</button>
            </div>
            <p className={s.small}>{L('تعمل على متصفح الهاتف مباشرة، دون تحميل تطبيق.', 'Works in the phone browser, nothing to install.')}</p>
          </div>
        )}

        {mode !== 'intro' && !stage && <div className={s.loading}>{L('جارٍ التحميل…', 'Loading…')}</div>}
        {mode === 'ar' && stage && !found && !quiz && (
          <div className={s.hint}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v('board.jpg')} alt="" />
            <span>{L('وجّه الكاميرا إلى لوحة قصة الحج', 'Point the camera at the Hajj Story board')}</span>
          </div>
        )}
        {mode !== 'intro' && (
          <div className={s.stageBtns}>
            <button onClick={stop}>✕ {L('إغلاق', 'Close')}</button>
            {mode === 'viewer' && <button onClick={() => start('ar')}>📷 {L('الكاميرا', 'Camera')}</button>}
          </div>
        )}

        {quiz && (
          <div className={s.quiz}>
            {quiz.i < QUIZ.length ? (
              <>
                <h2>{L(`السؤال ${['الأول', 'الثاني', 'الثالث'][quiz.i]}`, `Question ${quiz.i + 1}`)}</h2>
                <p className={s.q}>{L(QUIZ[quiz.i].ar, QUIZ[quiz.i].en)}</p>
                <div className={s.opts}>
                  {QUIZ[quiz.i].opts.map(([a, e], k) => (
                    <button key={k} onClick={() => answer(k)}
                      className={quiz.picked === null ? '' : k === QUIZ[quiz.i].right ? s.right : k === quiz.picked ? s.wrong : ''}>
                      {L(`${'أبج'[k]}) ${a}`, `${'ABC'[k]}) ${e}`)}
                    </button>
                  ))}
                </div>
                {quiz.picked !== null && (
                  <div className={s.row}>
                    <button className={s.go} onClick={() => setQuiz({ ...quiz, i: quiz.i + 1, picked: null })}>
                      {quiz.i + 1 < QUIZ.length ? L('السؤال التالي', 'Next question') : L('النتيجة', 'Result')}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <h2>{quiz.score === QUIZ.length ? L('أحسنت!', 'Well done!') : L('انتهى الاختبار', 'Quiz finished')}</h2>
                <p className={s.result}>{L(`أجبت عن ${num(quiz.score)} من ${num(QUIZ.length)} أسئلة إجابة صحيحة.`, `You got ${quiz.score} of ${QUIZ.length} right.`)}</p>
                <div className={s.row}>
                  <button onClick={() => setQuiz({ i: 0, picked: null, score: 0 })}>{L('أعد الاختبار', 'Try again')}</button>
                  <button className={s.go} onClick={() => go(0)}>{L('ابدأ القصة من جديد', 'Start the story again')}</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {mode !== 'intro' && !quiz && (
        <section className={s.panel} aria-live="polite">
          <div className={s.stepHead}>
            <span className={s.num}>{num(step + 1)}</span>
            <h2>{L(st.ar, st.en)}</h2>
          </div>
          <p className={s.caption}>{L(st.textAr, st.textEn)}</p>
          <div className={s.row}>
            <button onClick={() => go(step - 1)} disabled={step === 0}>{L('السابق', 'Back')}</button>
            <button className={s.iconBtn} onClick={() => say(String(step + 1))} aria-label={L('أعد الشرح', 'Replay narration')}>🔊</button>
            {step < STEPS.length - 1 ? (
              <button className={s.go} onClick={() => go(step + 1)}>{L('التالي', 'Next')}</button>
            ) : (
              <button className={s.go} onClick={() => { hush(); setQuiz({ i: 0, picked: null, score: 0 }); }}>{L('اختبر نفسك', 'Quiz')}</button>
            )}
          </div>
          <nav className={s.chips} aria-label={L('خطوات الحج', 'Hajj steps')}>
            {STEPS.map((x, i) => (
              <button key={i} aria-current={i === step} onClick={() => go(i)} title={L(x.ar, x.en)}>{num(i + 1)}</button>
            ))}
            <button onClick={() => { hush(); setQuiz({ i: 0, picked: null, score: 0 }); }}>{L('اختبر نفسك', 'Quiz')}</button>
          </nav>
        </section>
      )}
    </div>
  );
}
