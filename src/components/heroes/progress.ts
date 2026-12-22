'use client';

import { useCallback, useEffect, useState } from 'react';

/** What one child has done with one hero. Kept on this device only: nothing is sent anywhere. */
export interface Progress {
  name: string; stage: number; done: Record<string, boolean>;
  identity: string[]; mapStep: number; timeline: number; words: number[]; detective: number;
  apply: { home: string; school: string; friends: string };
  challenge: boolean[]; promise: string; rating: number; drawing: string;
}
export const EMPTY: Progress = {
  name: '', stage: 0, done: {}, identity: [], mapStep: 0, timeline: 0, words: [], detective: 0,
  apply: { home: '', school: '', friends: '' }, challenge: [], promise: '', rating: 0, drawing: '',
};
const key = (slug: string) => `ml-hero:${slug}`;

export function readProgress(slug: string): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(key(slug)) || '{}');
    return { ...EMPTY, ...p, apply: { ...EMPTY.apply, ...p.apply } };
  } catch { return EMPTY; }
}

export function useProgress(slug: string) {
  const [p, setP] = useState<Progress>(EMPTY);
  const [ready, setReady] = useState(false);
  useEffect(() => { setP(readProgress(slug)); setReady(true); }, [slug]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(key(slug), JSON.stringify(p)); } catch { /* private mode or full: play on */ }
  }, [p, ready, slug]);
  const update = useCallback((patch: Partial<Progress> | ((q: Progress) => Partial<Progress>)) =>
    setP(q => ({ ...q, ...(typeof patch === 'function' ? patch(q) : patch) })), []);
  const finish = useCallback((id: string) => setP(q => (q.done[id] ? q : { ...q, done: { ...q.done, [id]: true } })), []);
  const reset = useCallback(() => setP(EMPTY), []);
  return { p, ready, update, finish, reset };
}

/** Same order on the server and in the browser, and never the data's own order. */
export function shuffled<T>(arr: T[], seed: number): T[] {
  const a = arr.map((v, i) => ({ v, k: Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453 % 1 })).sort((x, y) => x.k - y.k).map(x => x.v);
  return a.length > 1 && a.every((v, i) => v === arr[i]) ? [...a.slice(1), a[0]] : a;
}
