'use client';

import { useEffect, useRef, useState } from 'react';
import type { L } from '@/lib/heroes/types';
import HeroIcon from './HeroIcon';

const COLORS = ['#04142E', '#6E1216', '#C39A4E', '#2F6B3F', '#2B6CA3'];
const W = 900, H = 560;

/** A small drawing pad. The picture is a data URL in the child's own progress — never uploaded. */
export default function DrawPad({ value, onChange, t }: { value: string; onChange: (v: string) => void; t: (l: L) => string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const at = useRef<{ x: number; y: number } | null>(null);
  const [color, setColor] = useState(COLORS[0]);

  // Only the first drawing is loaded: afterwards the canvas itself is the truth.
  useEffect(() => {
    if (!value || !ref.current) return;
    const c = ref.current, img = new Image();
    img.onload = () => c.getContext('2d')?.drawImage(img, 0, 0, W, H);
    img.src = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const g = ref.current!.getContext('2d')!;
    g.strokeStyle = color; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  };
  const end = () => { if (!at.current) return; at.current = null; onChange(ref.current!.toDataURL('image/png')); };

  return (
    <div>
      <canvas ref={ref} width={W} height={H} aria-label={t({ ar: 'مساحة الرسم', en: 'Drawing area' })}
        className="w-full h-auto bg-white rounded-xl border-2 border-dashed border-[#D8C39B] touch-none cursor-crosshair"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); at.current = pos(e); line(at.current, at.current); }}
        onPointerMove={e => { if (!at.current) return; const n = pos(e); line(at.current, n); at.current = n; }}
        onPointerUp={end} onPointerCancel={end} />
      <div className="flex items-center gap-1 mt-2">
        {COLORS.map((c, i) => <button key={c} type="button" onClick={() => setColor(c)} aria-pressed={color === c} aria-label={t({ ar: `لون ${i + 1}`, en: `Colour ${i + 1}` })} className="w-11 h-11 flex items-center justify-center"><span className={`w-8 h-8 rounded-full ${color === c ? 'ring-[3px] ring-offset-2 ring-[#86621F]' : ''}`} style={{ background: c }} /></button>)}
        <button type="button" className="ms-auto flex items-center gap-1.5 min-h-11 font-bold" onClick={() => { ref.current!.getContext('2d')!.clearRect(0, 0, W, H); onChange(''); }}><HeroIcon name="undo" className="w-5 h-5" />{t({ ar: 'امسح', en: 'Clear' })}</button>
      </div>
    </div>
  );
}
