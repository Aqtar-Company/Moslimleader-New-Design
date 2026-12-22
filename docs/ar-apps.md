# AR apps — `/salat` and `/hajj`

Web companions to the «لعبة الصلاة وقصة الحج» game (`/shop/pray-hajj-game`). They replace two old
Unity + Vuforia Android apps:

| | old app | web page |
|---|---|---|
| Hajj story | `com.aqtar.Hajj` 1.0 — Unity 2017.1, 32-bit only, targetSdk 22 (won't install on new phones), 55 MB | `/hajj` |
| Learn to pray | `com.Aqtar.PrayGame` 0.2 — Unity 2019.2, 82 MB | `/salat` |

Both pages open the phone camera, track the printed pictures with MindAR, and draw the 3D models with
three.js. "Watch without the camera" shows the same models in an orbit viewer (desktop, or when the camera
is refused). Nothing is installed.

## Files

| Path | What |
|---|---|
| `public/ar/engine.js` | the AR / viewer engine (plain ES module). Loaded at runtime by `src/components/ar/ArStage.tsx` with `webpackIgnore`, so three.js and MindAR never reach the site bundle. |
| `public/ar/vendor/` | three.js r160 (+ GLTFLoader, OrbitControls, meshopt decoder) and MindAR 1.2.5 image tracking, imports rewritten to relative paths. MIT licences beside them. 2.8 MB, ≈560 KB gzipped. |
| `public/ar/hajj/{1..10}.glb` | the 10 Hajj scenes (one per step on the puzzle board) |
| `public/ar/hajj/hajj.mind` | compiled target: the puzzle board (all 10 scenes appear on it, like the old app) |
| `public/ar/hajj/audio/{1..10}.mp3`, `ok.mp3`, `wrong.mp3` | step narration, quiz sounds |
| `public/ar/salat/boy.glb` | the boy with 10 animation clips |
| `public/ar/salat/salat.mind` | 4 targets, **in this order**: box cover, prayer-times board, steps poster, prayer rug |
| `public/ar/salat/target-*.jpg` | the same pictures, shown in the page as hints |
| `public/ar/salat/audio/*.mp3` | al-Fatiha + 11 short surahs |
| `src/components/ar/` | `ArStage.tsx` (React host), `ArApp.module.css` (shared page styles) |
| `src/app/hajj/`, `src/app/salat/` | the two pages; step texts and quiz are in the `*App.tsx` files |

`next.config.mjs` CSP must keep `blob:` in `connect-src` (GLTFLoader fetches the embedded textures from
blob URLs on Chrome/Android; without it every model renders white) and in `worker-src` (MindAR).
The three apps are listed together on `/apps` («تطبيقات ألعاب مسلم ليدر»), which is what the menu and footer link to.

When any file in `public/ar/` changes, bump `AR_V` in `ArStage.tsx` (it is the `?v=` on every URL;
`next.config.mjs` caches `/ar/*.{glb,mind,mp3,js,jpg}` for a week).

## How the assets were made

- **Models.** Unity scenes and the boy were read with UnityPy and written to glTF by a custom exporter
  (left-handed → right-handed axes, skinning, Unity's streamed/dense/constant animation curves, and
  for the boy Mecanim humanoid muscle curves converted to bone rotations). Then `gltf-transform optimize`
  (WebP textures ≤ 512 px, meshopt). 45 MB → 6 MB for the ten Hajj scenes, 356 KB for the boy.
  Fixes on the way: black unlit planes removed from scenes 3, 4, 7, 8; the black floor under the Mina
  tent recoloured.
  Exporter bug fixed later: materials were cached by Unity path ID alone, and IDs repeat across asset
  files, so the pilgrim in scenes 2–10 got the scene's materials (black cloth, Kaaba texture…).
  Keys now include the asset file; all ten scenes were re-exported.
- **Targets.** Taken from the apps' Vuforia databases and textures, compiled to `.mind` with MindAR's
  compiler. The Hajj board image in the old app is only 320 px wide; higher-resolution print files would
  make tracking more reliable — recompile `hajj.mind` from them if they become available.
- **Audio.** Normalised to −16 LUFS, mono MP3 (the originals were −6 to −10 LUFS and clipped).

## Content changes from the old apps

- Hajj: step 5 also mentions Muzdalifah (not on the board); captions rewritten in plain Arabic;
  quiz rewritten (the old "الصفا على يمين الكعبة" true/false question was ambiguous; typos fixed).
- Salat: one rak‘ah shown step by step, then tashahhud and taslim. Dhikr texts are the correct ones.
  **The printed steps poster has errors** to fix in the next print: «وعى» (×3, should be «وعلى»),
  «الأعلي» → «الأعلى», «رب إغفر لي» → «ربِّ اغفر لي».
- The old Salat app also had narration clips (`s1`–`s6`, `pass1`, `pass2`, `endPass`) whose wording
  is unknown; they are not used yet.

## Boy clips (each is a transition)

| clip | from → to |
|---|---|
| `takper-1` | standing → hands at ears (takbir) |
| `pose-2` | → hands folded (qiyam) |
| `sgwd-3` | → ruku‘ |
| `pose-4` | ruku‘ → standing |
| `roqw3-5` | standing → sujud |
| `poseRoqw3-6` | sujud → sitting (reversed: sitting → sujud) |
| `ta7yat-7` | sitting, pointing finger (tashahhud) |
| `taslem-8` | sitting, head turns right and left |
| `stand-up` | sujud → standing (unused) |
| `1` | sitting hold (unused) |

## Install ("حمّل التطبيق")
Each card on `/apps` has an install button. For same-site apps it is a full page load of
`<app>?install=1`; `src/components/apps/InstallSheet.tsx` (mounted in the alwah/salat/hajj
layouts and in TareeqClient) opens a sheet: Chrome's install dialog where `beforeinstallprompt`
fired, the Share → Add to Home Screen steps on iPhone, the browser-menu steps elsewhere.
Manifests: `public/{alwah,salat,hajj}.webmanifest` (icons in `public/apps/*-192/512.png`).
Zaeer handles `?install=1` itself; Suhuf (another site) shows its own install prompt.
