import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// GET /api/hotels/room-counts — сколько комнат в каждом отеле и сколько из них свободно сегодня
export async function GET() {
  try {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

    const [rooms, busy] = await Promise.all([
      prisma.room.findMany({
        where: { isCommon: false },
        select: { id: true, hotelId: true },
      }),
      // Комната занята сегодня, если заезд раньше завтра и выезд позже сегодня
      prisma.booking.findMany({
        where: { checkIn: { lt: tomorrow }, checkOut: { gt: today } },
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

    return NextResponse.json(counts);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
