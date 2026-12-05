export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { buildId } from '@/lib/build-id';

/** The build the server runs now — زئير asks this to know whether an update is waiting. */
export async function GET() {
  return NextResponse.json({ version: buildId() }, { headers: { 'Cache-Control': 'no-store' } });
}
