export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { governorates } from '@/lib/shipping';
import { requirePerm } from '@/lib/permissions';


// GET /api/shipping-rates — get all shipping rates
export async function GET() {
  try {
    const dbRates = await prisma.shippingRate.findMany();

    // Merge DB rates with static governorates
    const ratesMap: Record<string, number> = {};
    dbRates.forEach(r => { ratesMap[r.governorateId] = r.rate; });

    const rates = governorates.map(g => ({
      id: g.id,
      name: g.name,
      rate: ratesMap[g.id] ?? g.shipping,
    }));

    return NextResponse.json({ rates });
  } catch (err) {
    console.error('[shipping-rates GET]', err);
    // Fallback to static
    const rates = governorates.map(g => ({ id: g.id, name: g.name, rate: g.shipping }));
    return NextResponse.json({ rates });
  }
}

// PUT /api/shipping-rates — update a rate (admin only)
export async function PUT(req: NextRequest) {
  try {
    // Staff with the shipping permission may edit too — this used to accept only role 'admin',
    // so an assistant's save was refused while the page said «تم حفظ السعر».
    const guard = await requirePerm('shipping.write');
    if ('response' in guard) return guard.response;

    const { governorateId, rate } = await req.json();
    if (typeof governorateId !== 'string' || !governorates.some(g => g.id === governorateId)
      || typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0) {
      return NextResponse.json({ error: 'بيانات غير صحيحة' }, { status: 400 });
    }
    const updated = await prisma.shippingRate.upsert({
      where: { governorateId },
      create: { governorateId, rate, updatedAt: new Date() },
      update: { rate, updatedAt: new Date() },
    });

    return NextResponse.json({ rate: updated });
  } catch (err) {
    console.error('[shipping-rates PUT]', err);
    return NextResponse.json({ error: 'حدث خطأ في الخادم' }, { status: 500 });
  }
}
