import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// GET /api/hotels/room-counts — сколько комнат в каждом отеле и сколько из них свободно
// на время ближайшего (или идущего сейчас) фестиваля
export async function GET() {
  try {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const festival = await prisma.bookingDateRange.findFirst({
      where: { isActive: true, endDate: { gte: today } },
      orderBy: { startDate: 'asc' },
    });

    if (!festival) {
      return NextResponse.json({ festival: null, counts: {} });
    }

    const [rooms, busy] = await Promise.all([
      prisma.room.findMany({
        where: { isCommon: false },
        select: { id: true, hotelId: true },
      }),
      // Комната занята на фестиваль, если есть бронь, пересекающаяся с его датами
      prisma.booking.findMany({
        where: { checkIn: { lte: festival.endDate }, checkOut: { gt: festival.startDate } },
        select: { roomId: true },
      }),
    ]);

    const busyIds = new Set(busy.map((b) => b.roomId));
    const counts: Record<string, { total: number; free: number }> = {};
    for (const room of rooms) {
      const c = (counts[room.hotelId] ||= { total: 0, free: 0 });
      c.total += 1;
      if (!busyIds.has(room.id)) c.free += 1;
    }

    return NextResponse.json({
      festival: {
        name: festival.name,
        startDate: festival.startDate.toISOString().slice(0, 10),
        endDate: festival.endDate.toISOString().slice(0, 10),
      },
      counts,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
