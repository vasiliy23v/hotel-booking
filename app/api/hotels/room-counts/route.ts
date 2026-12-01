import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getHotelFloors, isRoomCountable } from '@/lib/room-visibility';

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

    const [hotels, allRooms, busy] = await Promise.all([
      prisma.hotel.findMany({ select: { id: true, floors: true, hasEGFloor: true } }),
      prisma.room.findMany({
        where: { isCommon: false },
        select: { id: true, hotelId: true, floor: true, position: true },
      }),
      // Комната занята на фестиваль, если есть бронь, пересекающаяся с его датами
      prisma.booking.findMany({
        where: { checkIn: { lte: festival.endDate }, checkOut: { gt: festival.startDate } },
        select: { roomId: true },
      }),
    ]);

    // Считаем только комнаты, которые видны на плане (без «удалённых» и без несуществующих этажей)
    const floorsByHotel = new Map(hotels.map((h) => [h.id, getHotelFloors(h)]));
    const rooms = allRooms.filter((r) => isRoomCountable(r, floorsByHotel.get(r.hotelId) ?? []));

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
