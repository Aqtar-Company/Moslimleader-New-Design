'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TareeqGame } from '@/lib/tareeq-games';

const saveKey = (id: string) => `tareeq-game-${id}`;
function readSave(id: string): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(saveKey(id)) ?? '{}') as Record<string, string>; } catch { return {}; }
}

/**
 * The game over the whole page, in a frame. Browsers may not keep storage for a framed site, so the
 * game posts each saved value here and gets them all back in its address after #. The score token
 * travels the same way: nothing after # reaches a server log.
 */
export default function GamePlayer({ game, token, isRtl, onClose }: { game: TareeqGame; token: string | null; isRtl: boolean; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const [ready, setReady] = useState(false);
  // Fixed for the life of the frame: a changed src would restart the game.
  const [src] = useState(() => {
    const save = readSave(game.id), parts: string[] = [];
    if (token) parts.push(`t=${token}`);
    if (Object.keys(save).length) parts.push(`s=${encodeURIComponent(JSON.stringify(save))}`);
    return game.href + (parts.length ? `#${parts.join('&')}` : '');
  });

  useEffect(() => {
    const origin = new URL(game.href).origin;
    const save = readSave(game.id);
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data as { game?: unknown; k?: unknown; v?: unknown; ready?: unknown; exit?: unknown } | null;
      if (!d || d.game !== game.id) return;
      if (d.ready) setReady(true);
      if (d.exit) window.history.back();
      if (typeof d.k === 'string' && /^\w{1,20}$/.test(d.k) && typeof d.v === 'string' && d.v.length < 2000) {
        save[d.k] = d.v;
        try { localStorage.setItem(saveKey(game.id), JSON.stringify(save)); } catch { /* storage blocked */ }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [game]);

  // The phone's back button closes the game instead of leaving the page.
  useEffect(() => {
    const onPop = () => close.current();
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', onPop);
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('popstate', onPop); document.body.style.overflow = old; };
  }, []);

  return createPortal(
    <div className="fixed inset-0" style={{ zIndex: 8990, background: '#1a0a1c' }}>
      <iframe ref={frame} src={src} title={isRtl ? game.ar.name : game.en.name}
        onLoad={() => frame.current?.focus()} /* the keyboard goes to the game at once */
        allow="autoplay; fullscreen; screen-wake-lock; web-share" className="block w-full h-full" style={{ border: 0 }} />
      {/* Until the game shows its own way out. */}
      {!ready && (
        <button type="button" onClick={() => window.history.back()} aria-label={isRtl ? 'إغلاق' : 'Close'}
          className="absolute flex items-center justify-center w-10 h-10 rounded-full text-white"
          style={{ top: 'calc(12px + env(safe-area-inset-top))', left: 'calc(12px + env(safe-area-inset-left))', background: 'rgba(0,0,0,.5)' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      )}
    </div>,
    document.body,
  );
}
