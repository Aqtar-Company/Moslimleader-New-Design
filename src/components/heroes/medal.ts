import type { Hero } from '@/lib/heroes/types';

/** Draws the completion medal (1080×1350) — what a family saves and shares. */
export async function drawMedal(c: HTMLCanvasElement, hero: Hero, child: string, isEn: boolean) {
  const g = c.getContext('2d');
  if (!g) return;
  const t = (l: { ar: string; en: string }) => (isEn ? l.en : l.ar);
  const img = new Image();
  await Promise.all([
    document.fonts?.load('700 60px "El Messiri"', 'أبجد').catch(() => null),
    document.fonts?.load('700 40px Cairo', 'أبجد').catch(() => null),
    new Promise<void>(r => { img.onload = () => r(); img.onerror = () => r(); img.src = hero.cover; }),
  ]);
  const W = 1080, H = 1350, T = '"El Messiri", Cairo, sans-serif', B = 'Cairo, sans-serif';
  g.direction = isEn ? 'ltr' : 'rtl'; g.textAlign = 'center';
  g.fillStyle = '#04142E'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#F6ECDC'; g.fillRect(34, 34, W - 68, H - 68);
  g.strokeStyle = '#C39A4E'; g.lineWidth = 4; g.strokeRect(50, 50, W - 100, H - 100);
  if (img.naturalWidth) {
    const w = W - 104, h = (w * img.naturalHeight) / img.naturalWidth;
    g.drawImage(img, 52, 52, w, h);
  }
  const text = (s: string, y: number, size: number, font: string, color: string, max = W - 160) => {
    let z = size;
    do { g.font = `700 ${z}px ${font}`; z -= 2; } while (g.measureText(s).width > max && z > 20);
    g.fillStyle = color; g.fillText(s, W / 2, y);
  };
  g.fillStyle = '#04142E'; g.fillRect(52, 520, W - 104, 170);
  g.fillStyle = '#C39A4E'; g.fillRect(52, 520, W - 104, 5); g.fillRect(52, 685, W - 104, 5);
  text(t(hero.name), 632, 92, T, '#E2C07A');
  text(t({ ar: 'أتمّ رحلة البطل', en: 'This journey was completed by' }), 775, 40, B, '#14213D');
  text(child || t({ ar: 'بطل من أبطال مسلم ليدر', en: 'A Moslim Leader hero' }), 870, 80, T, '#6E1216');
  text(t({ ar: 'وتعلّم منه', en: 'who learned about' }), 945, 38, B, '#14213D');
  g.beginPath(); g.arc(W / 2, 1108, 132, 0, 7); g.fillStyle = '#C39A4E'; g.fill();
  g.beginPath(); g.arc(W / 2, 1108, 118, 0, 7); g.fillStyle = '#6E1216'; g.fill();
  g.lineWidth = 3; g.strokeStyle = '#E2C07A'; g.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.beginPath(); g.arc(W / 2 + Math.cos(a) * 146, 1108 + Math.sin(a) * 146, 6, 0, 7); g.fillStyle = '#C39A4E'; g.fill();
  }
  // «Rising again» on one line would shrink to nothing: two words take two lines.
  const trait = t(hero.value.name).split(' ');
  trait.forEach((w, i) => text(w, 1128 + (i - (trait.length - 1) / 2) * 56, trait.length > 1 ? 50 : 64, T, '#F6ECDC', 206));
  text(t({ ar: 'رحلة بطل · مسلم ليدر · moslimleader.com', en: 'The Hero’s Journey · Moslim Leader · moslimleader.com' }), 1290, 30, B, '#86621F');
}
