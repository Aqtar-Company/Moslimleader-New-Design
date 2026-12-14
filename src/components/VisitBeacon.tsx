'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Counts the site's visits for «أرقام مسلم ليدر» (/numbers): one small POST per page view, and
 * a heartbeat every 60 s while the tab is in front (for «متصل الآن»). A crawler runs no
 * JavaScript and is never counted; the admin panel is not counted. Nothing personal is sent —
 * a random id for this tab and the day this browser was last counted.
 */
const LAST = 'ml-visit-day';
function tabId(): string {
  try {
    let id = sessionStorage.getItem('ml-sid');
    if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('ml-sid', id); }
    return id;
  } catch { return ''; }
}
function send(view: boolean) {
  let last: string | null = null;
  try { last = localStorage.getItem(LAST); } catch { /* private mode */ }
  void fetch('/api/stats/hit', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
    body: JSON.stringify({ sid: tabId(), view, last }),
    signal: AbortSignal.timeout(8000),
  }).then(r => (r.ok ? r.json() : null)).then(d => {
    if (d?.day) try { localStorage.setItem(LAST, d.day); } catch { /* private mode */ }
  }).catch(() => {});
}

export default function VisitBeacon() {
  const path = usePathname();
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    if (!path || path.startsWith('/admin') || path === lastPath.current) return;
    lastPath.current = path;
    send(true);
  }, [path]);
  useEffect(() => {
    const iv = setInterval(() => { if (document.visibilityState === 'visible' && !location.pathname.startsWith('/admin')) send(false); }, 60_000);
    return () => clearInterval(iv);
  }, []);
  return null;
}
