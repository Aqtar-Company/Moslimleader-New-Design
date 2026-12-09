export const dynamic = 'force-dynamic';

import { verifiedMap } from '@/lib/tareeq-verified';

/** GET /api/tareeq/verified → { map: { userId: label } }. Public: the mark is public too. */
export async function GET() {
  try {
    const map = await verifiedMap();
    return Response.json({ map }, { headers: { 'Cache-Control': 'public, max-age=120' } });
  } catch (err) {
    console.error('[tareeq/verified]', err);
    return Response.json({ map: {} });
  }
}
