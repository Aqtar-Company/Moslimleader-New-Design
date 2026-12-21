'use client';

// Hosts the AR engine (public/ar/engine.js) for /hajj and /salat. The engine is loaded at
// runtime with webpackIgnore so three.js and MindAR (≈2.8 MB) never enter the site bundle.
import { useEffect, useRef } from 'react';

export const AR_V = 1;

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ArStageApi = {
  show: (url: string, opts?: Record<string, unknown>) => Promise<boolean>;
  play: (clip: string, opts?: { reverse?: boolean; fade?: number; speed?: number }) => Promise<boolean>;
  pose: (clip: string, atStart?: boolean) => void;
  setLayout: (l: Record<string, unknown>) => void;
};

type Props = {
  mode: 'ar' | 'viewer';
  mind: string;
  targets: { layout?: Record<string, unknown> }[];
  viewerLayout?: Record<string, unknown>;
  className?: string;
  onReady: (stage: ArStageApi) => void;
  onFound?: (i: number) => void;
  onLost?: (i: number) => void;
  onError: (e: unknown) => void;
};

let enginePromise: Promise<any> | null = null;
export function loadEngine() {
  if (!enginePromise) {
    enginePromise = import(/* webpackIgnore: true */ `/ar/engine.js?v=${AR_V}` as string).catch((e) => {
      enginePromise = null;
      throw e;
    });
  }
  return enginePromise;
}

export default function ArStage({ mode, mind, targets, viewerLayout, className, onReady, onFound, onLost, onError }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef({ onReady, onFound, onLost, onError });
  cb.current = { onReady, onFound, onLost, onError };

  useEffect(() => {
    let alive = true;
    let handle: { stop: () => void } | null = null;
    const el = box.current!;
    (async () => {
      try {
        const eng = await loadEngine();
        if (!alive) return;
        const h =
          mode === 'ar'
            ? await eng.startAR({
                container: el,
                mind,
                targets,
                onFound: (i: number) => cb.current.onFound?.(i),
                onLost: (i: number) => cb.current.onLost?.(i),
              })
            : eng.startViewer({ container: el, layout: viewerLayout });
        if (!alive) { h.stop(); return; }
        handle = h;
        const s = h.stage;
        cb.current.onReady({
          show: (u, o) => s.show(u, o),
          play: (c, o) => s.play(c, o),
          pose: (c, at) => s.pose(c, at),
          setLayout: (l) => s.setLayout(l),
        });
      } catch (e) {
        if (alive) cb.current.onError(e);
      }
    })();
    return () => {
      alive = false;
      handle?.stop();
    };
    // targets/viewerLayout are static per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, mind]);

  return <div ref={box} className={className} />;
}
