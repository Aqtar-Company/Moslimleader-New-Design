export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { getSiteStats } from '@/lib/site-stats';

/** GET — «أرقام مسلم ليدر»: counts only, public (the /numbers page polls it). */
export async function GET() {
  try {
    const s = await getSiteStats();
    return NextResponse.json(s, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[stats]', err);
    return NextResponse.json({ error: 'تعذّر حساب الأرقام' }, { status: 500 });
  }
}
