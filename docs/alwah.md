# ألواح — `/alwah`

The web companion to the «ألواح» boards (`/shop/alwah`). It replaces the old Android app
(`alwah_V0.5.apk`, Flutter, never published). Tap a cell to hear its words, the speaker to hear
the whole line, play a board or a surah line by line, repeat each line 1/3/5/10 times, save
boards. Juz' Amma (78–114), Al-Fatihah (id 115) and Ayat al-Kursi (id 116), as in the app.

## Files

| Path | What |
|---|---|
| `src/app/alwah/data.json` | 39 items → lines → cells `[text, ayahEndingHere]`. 59 KB. |
| `public/alwah/audio/<id>/<line>.mp3` | one line (639 files) |
| `public/alwah/audio/<id>/<line>-<cell>.mp3` | one cell (2178 files) |
| `public/alwah/audio/basmala.mp3` | the basmala bar |
| `public/alwah/hafs18.ttf` | KFGQPC HAFS Uthmanic Script v18, **unmodified** (its licence forbids modifying it — no subsetting, no woff2) |

A board («لوح») is 5 lines of 4 squares, drawn like the printed boards: green frame, the surah name in
the app's own frame (`public/alwah/soraframe.svg`), the board number as «١/١٠», a red bookmark (save),
rows alternating cream/yellow with gold lines, and the ayah mark in gold on the edge of the square that
ends the ayah. Tap a square to hear it; press and hold (or tap an empty square) to hear the whole line. Ids 115/116 keep the app's numbering so
the audio folders line up.

## How the text was made

The app's text could not be reused: it was compiled into the Dart snapshot (no source), it had
errors (Al-Buruj 15 without «ذُو», joined words in Al-Masad 2 and Al-Fajr 17, Al-Fatihah and
Ayat al-Kursi in plain spelling), and the compiler had dropped every repeated string.

So the text is the KFGQPC Hafs v18 Mushaf text, split into the app's cells by matching it to the
recordings: the number of cell files per line is known from the file names, and the split was
chosen with a dynamic program that scores cell and line durations against their letter counts,
favours the word groups the app itself used, and prefers lines that start on an ayah. The
result: every line's words match the Mushaf word count; no cell crosses an ayah; repeated
words have consistent durations across the whole set (2 outliers in 2178, both explained).
Hand-checked spots: Al-Mutaffifin 32, Al-Fajr 26–27 and Al-Kafirun 1 (the app reads «يا» as
its own cell there, so «يَٰٓأَيَّتُهَا» / «يَٰٓأَيُّهَا» are shown split the same way).

## How the audio was made

From the app's 2901 MP3s (245 MB, 48 kHz stereo, 160–224 kbps, loudness −4 to −31 LUFS,
~250 files clipping): mono, silence trimmed, a fixed gain per file to −16 LUFS, a limiter at
−3 dBFS, MP3 48 kbps / 24 kHz, metadata stripped → 2818 files, 43 MB, all within ±0.5 LU.
Left out: the full-surah recordings (the page plays the lines in order and highlights each),
and 43 files in Al-Qadr (lines 7–19) that were copies of Al-Alaq.

If a recording changes, bump `AUDIO_V` in `AlwahApp.tsx` — `next.config.mjs` lets browsers keep
`/alwah/*.mp3` for 30 days.
