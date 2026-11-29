// ============================================
// Добавляет "кто бронировал" как гостя в брони, где гостей нет.
//
// По умолчанию — СУХОЙ ПРОГОН (ничего не пишет, только показывает список).
// Запись:  npx tsx scripts/add-booker-as-guest.ts --apply
//
// Безопасность:
//  - трогает только поле guests и только у броней с пустым списком гостей;
//  - даты, комнаты, оплата и существующие гости не меняются;
//  - перед записью сохраняет JSON-копию в scripts/backups/;
//  - все обновления в одной транзакции (ошибка = откат всего);
//  - повторный запуск ничего не дублирует.
// ============================================

import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient } from '../lib/generated/prisma';
import { PrismaNeon } from '@prisma/adapter-neon';

dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local', override: true });

const APPLY = process.argv.includes('--apply');

type GuestJson = { name?: string; email?: string; phone?: string; image?: string };

function namedGuests(value: unknown): GuestJson[] {
  if (!Array.isArray(value)) return [];
  return (value as GuestJson[]).filter(
    (g) => g && typeof g.name === 'string' && g.name.trim() !== ''
  );
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL не задана');

  const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });

  try {
    const bookings = await prisma.booking.findMany({ orderBy: { createdAt: 'asc' } });
    console.log(`Всего броней: ${bookings.length}`);

    const targets = bookings.filter(
      (b) => namedGuests(b.guests).length === 0 && (b.bookedBy || '').trim() !== ''
    );
    const skipped = bookings.length - targets.length;

    console.log(`Без гостей (будут обновлены): ${targets.length}`);
    console.log(`Пропущено (гости уже есть): ${skipped}\n`);
    for (const b of targets) {
      console.log(
        `  ${b.id}  комната ${b.roomId}  ${b.checkIn.toISOString().slice(0, 10)} → ` +
          `${b.checkOut.toISOString().slice(0, 10)}  гость будет: "${b.bookedBy}"`
      );
    }

    if (!APPLY) {
      console.log('\nСУХОЙ ПРОГОН: в базу ничего не записано. Для записи добавьте --apply');
      return;
    }
    if (targets.length === 0) {
      console.log('\nОбновлять нечего.');
      return;
    }

    // Резервная копия до записи
    const dir = path.join(process.cwd(), 'scripts', 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `bookings-before-add-booker-${Date.now()}.json`);
    fs.writeFileSync(file, JSON.stringify(bookings, null, 2));
    console.log(`\nКопия броней сохранена: ${file}`);

    const result = await prisma.$transaction(
      targets.map((b) =>
        prisma.booking.update({
          where: { id: b.id },
          data: { guests: [{ name: b.bookedBy.trim() }] },
        })
      )
    );
    console.log(`Обновлено броней: ${result.length}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error('Ошибка:', e instanceof Error ? e.message : e);
  process.exit(1);
});
