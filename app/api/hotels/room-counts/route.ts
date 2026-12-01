import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getHotelFloors, isRoomCountable } from '@/lib/room-visibility';

export const dynamic = 'force-dynamic';

// GET /api/hotels/room-counts — сколько комнат в каждом отеле и сколько из них свободно
// на время ближайшего (или идущего сейчас) фестиваля
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const qIn = searchParams.get('checkIn');
    const qOut = searchParams.get('checkOut');

    let rangeStart: Date;
    let rangeEnd: Date;
    let festival: { name: string | null; startDate: string; endDate: string } | null = null;

    const customIn = qIn ? new Date(qIn) : null;
    const customOut = qOut ? new Date(qOut) : null;
    if (customIn && customOut && !isNaN(customIn.getTime()) && !isNaN(customOut.getTime()) && customOut > customIn) {
      // Конкретные даты, выбранные пользователем
      rangeStart = customIn;
      rangeEnd = customOut;
    } else {
      // Даты ближайшего (или идущего сейчас) фестиваля
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const f = await prisma.bookingDateRange.findFirst({
        where: { isActive: true, endDate: { gte: today } },
        orderBy: { startDate: 'asc' },
      });
      if (!f) {
        return NextResponse.json({ festival: null, counts: {} });
      }
      rangeStart = f.startDate;
      rangeEnd = f.endDate;
      festival = {
        name: f.name,
        startDate: f.startDate.toISOString().slice(0, 10),
        endDate: f.endDate.toISOString().slice(0, 10),
      };
    }

    const [hotels, allRooms, busy] = await Promise.all([
      prisma.hotel.findMany({ select: { id: true, floors: true, hasEGFloor: true } }),
      prisma.room.findMany({
        where: { isCommon: false },
        select: { id: true, hotelId: true, floor: true, position: true },
      }),
      // Комната занята на фестиваль, если есть бронь, пересекающаяся с его датами
      prisma.booking.findMany({
        // Те же правила пересечения, что и в проверке доступности комнат на плане
        where: { checkIn: { lt: rangeEnd }, checkOut: { gt: rangeStart } },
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

    return NextResponse.json({ festival, counts });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
