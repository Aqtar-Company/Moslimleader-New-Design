'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/context/LanguageContext';

/**
 * The blue verification mark beside a name in طريق. Granted only by an admin
 * (tareeq-admin → the member's page), so it tells the real account of an organisation or a
 * known person from one pretending to be it.
 *
 * One map for the whole page, fetched once and kept for 10 minutes in sessionStorage: every
 * mark on a feed of fifty cards reads the same request.
 */
type Map = Record<string, string>;
const KEY = 'tareeq-verified';
const TTL = 10 * 60_000;
let map: Map | null = null;
let pending: Promise<Map> | null = null;
const listeners = new Set<() => void>();

function load(): Promise<Map> {
  if (map) return Promise.resolve(map);
  if (pending) return pending;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) { const v = JSON.parse(raw) as { at: number; map: Map }; if (Date.now() - v.at < TTL) { map = v.map; return Promise.resolve(map); } }
  } catch { /* private mode */ }
  pending = fetch('/api/tareeq/verified', { signal: AbortSignal.timeout(10_000) })
    .then(r => (r.ok ? r.json() : { map: {} }))
    .then((d: { map?: Map }) => {
      map = d.map ?? {};
      try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), map })); } catch { /* full */ }
      listeners.forEach(l => l());
      return map;
    })
    .catch(() => { pending = null; return {} as Map; });
  return pending;
}

/** Forget the cached map (after an admin changes a mark in this browser). */
export function refreshVerified() {
  map = null; pending = null;
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  void load().then(() => listeners.forEach(l => l()));
}

export function useVerified(userId: string | null | undefined): { verified: boolean; label: string } {
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick(n => n + 1);
    listeners.add(l);
    if (!map) void load();
    return () => { listeners.delete(l); };
  }, []);
  const label = userId && map ? map[userId] : undefined;
  return { verified: label !== undefined, label: label ?? '' };
}

export default function TareeqVerifiedMark({ userId, size = 15, className = '' }: {
  userId: string | null | undefined; size?: number; className?: string;
}) {
  const { lang } = useLang();
  const isEn = lang === 'en';
  const { verified, label } = useVerified(userId);
  if (!verified) return null;
  const title = label || (isEn ? 'Verified account' : 'حساب موثّق');
  return (
    <span role="img" aria-label={title} title={title} className={`inline-flex shrink-0 align-middle ${className}`} style={{ color: '#1d9bf0' }}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.491 4.491 0 01-3.497-1.307 4.491 4.491 0 01-1.307-3.497A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
      </svg>
    </span>
  );
}
