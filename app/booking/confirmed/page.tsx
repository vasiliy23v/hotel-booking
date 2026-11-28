'use client';
/* eslint-disable @next/next/no-img-element */

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { serif } from '@/lib/fonts';

const MONTHS = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

function formatDay(value: string | null): string {
  const m = value?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}`;
}

function guestsLabel(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} гость`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} гостя`;
  return `${n} гостей`;
}

function ConfirmedContent() {
  const params = useSearchParams();
  const room = params.get('room');
  const hotel = params.get('hotel');
  const checkIn = formatDay(params.get('in'));
  const checkOut = formatDay(params.get('out'));
  const guests = Number(params.get('guests') || 0);

  const rows: { label: string; value: string }[] = [];
  if (hotel) rows.push({ label: 'Отель', value: hotel });
  if (room) rows.push({ label: 'Комната', value: `№ ${room}` });
  if (checkIn && checkOut) rows.push({ label: 'Даты', value: `${checkIn} — ${checkOut}` });
  if (guests > 0) rows.push({ label: 'Проживают', value: guestsLabel(guests) });

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] px-6 py-10">
      <div className="w-full max-w-xl text-center">
        <img
          src="/booking-success.webp"
          alt="Уютный отель в снегу"
          width={610}
          height={409}
          className="mx-auto h-auto w-full max-w-md"
        />

        <h1
          className={`${serif.className} mt-6 text-4xl font-semibold leading-tight tracking-tight text-[#2a1d15] sm:text-5xl`}
        >
          Комната забронирована
        </h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-[#6f625a] sm:text-xl">
          Всё готово. Ждём вас на фестивале.
        </p>

        {rows.length > 0 && (
          <dl className="mx-auto mt-8 max-w-md divide-y divide-[#eadfd2] rounded-3xl bg-white px-6 py-2 text-left shadow-[0_8px_30px_rgba(107,74,54,0.08)]">
            {rows.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-4 py-4">
                <dt className="text-base text-[#8a7b71]">{row.label}</dt>
                <dd className="text-right text-lg font-medium text-[#2a1d15]">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/dashboard?tab=bookings"
            onClick={() => {
              try {
                sessionStorage.setItem('dashboard_openTab', 'bookings');
              } catch {}
            }}
            className="flex h-14 w-full items-center justify-center rounded-full bg-[#7a5136] px-9 text-lg font-medium text-white transition-colors hover:bg-[#633f2a] focus:outline-none focus:ring-2 focus:ring-[#6b4a36] focus:ring-offset-2 sm:w-auto"
          >
            Мои бронирования
          </Link>
          <Link
            href="/dashboard"
            className="flex h-14 w-full items-center justify-center rounded-full border border-[#e3cdb4] bg-[#f6eee4] px-9 text-lg font-medium text-[#6b4a36] transition-colors hover:bg-[#efe3d3] focus:outline-none focus:ring-2 focus:ring-[#6b4a36] sm:w-auto"
          >
            Забронировать ещё
          </Link>
        </div>

        <div className="mx-auto mt-10 flex max-w-sm items-center gap-4 text-[#c08b5c]" aria-hidden="true">
          <span className="h-px flex-1 bg-[#e8d9c6]" />
          <span className="text-xl">♪</span>
          <span className="h-px flex-1 bg-[#e8d9c6]" />
        </div>
        <p className="mt-5 text-base text-[#6f625a]">
          Вопросы по брони?{' '}
          <a
            href="https://t.me/vasiliy_shef"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#3a281d] underline decoration-[#c9b8a5] underline-offset-4 hover:decoration-[#6b4a36]"
          >
            Напишите нам в Telegram
          </a>
        </p>
      </div>
    </div>
  );
}

export default function BookingConfirmedPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf8f5]" />}>
      <ConfirmedContent />
    </Suspense>
  );
}
