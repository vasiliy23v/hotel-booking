// Какие комнаты реально видны на плане и учитываются в счётчиках.
// «Удалённые» комнаты не стираются из базы, а уводятся в координаты (-1000, -1000),
// а комнаты на этажах, которых нет у отеля (по hotel.floors / hasEGFloor), на плане не показываются.

type PositionLike = { x?: number | null; y?: number | null } | null | undefined;

// Prisma отдаёт этаж как enum-ключ (oneOG, twoOG, ...), а в приложении используются '1OG', '2OG', ...
const FLOOR_ALIASES: Record<string, string> = {
  oneOG: '1OG', twoOG: '2OG', threeOG: '3OG', fourOG: '4OG', fiveOG: '5OG', sixOG: '6OG',
};
export function normalizeFloor(floor: string): string {
  return FLOOR_ALIASES[floor] ?? floor;
}

export function isRoomOnPlan(room: { position?: unknown }): boolean {
  const p = room.position as PositionLike;
  if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') return true;
  return p.x > -500 && p.y > -500;
}

export function getHotelFloors(hotel: { floors?: number | null; hasEGFloor?: boolean | null }): string[] {
  const totalFloors = hotel.floors || 3;
  const floors: string[] = [];
  if (hotel.hasEGFloor !== false) {
    floors.push('EG');
    for (let i = 1; i < totalFloors; i++) floors.push(`${i}OG`);
  } else {
    for (let i = 1; i <= totalFloors; i++) floors.push(`${i}OG`);
  }
  return floors;
}

// Комната учитывается в счётчиках: не общая, не «удалена» и лежит на существующем этаже отеля
export function isRoomCountable(
  room: { isCommon?: boolean; position?: unknown; floor: string },
  hotelFloors: string[]
): boolean {
  return !room.isCommon && isRoomOnPlan(room) && hotelFloors.includes(normalizeFloor(room.floor));
}
