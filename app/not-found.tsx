/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { serif } from '@/lib/fonts';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] px-6 py-10">
      <div className="w-full max-w-2xl text-center">
        <img
          src="/not-found-forest.webp"
          alt="Лесной отель с табличкой 404"
          width={1200}
          height={800}
          className="mx-auto h-auto w-full max-w-xl"
        />

        <h1
          className={`${serif.className} mx-auto mt-6 max-w-md text-4xl font-semibold leading-tight tracking-tight text-[#2a1d15] sm:text-5xl`}
        >
          Кажется, мы заблудились в лесу
        </h1>
        <p className="mx-auto mt-5 max-w-md text-lg text-[#6f625a] sm:text-xl">
          Такой страницы нет. Возможно, ссылка устарела или адрес указан неверно.
        </p>

        <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="flex h-14 w-full items-center justify-center rounded-full bg-[#7a5136] px-9 text-lg font-medium text-white transition-colors hover:bg-[#633f2a] focus:outline-none focus:ring-2 focus:ring-[#6b4a36] focus:ring-offset-2 sm:w-auto"
          >
            На главную
          </Link>
          <Link
            href="/dashboard"
            className="flex h-14 w-full items-center justify-center rounded-full border border-[#e3cdb4] bg-[#f6eee4] px-9 text-lg font-medium text-[#6b4a36] transition-colors hover:bg-[#efe3d3] focus:outline-none focus:ring-2 focus:ring-[#6b4a36] sm:w-auto"
          >
            Мои бронирования
          </Link>
        </div>

        <div className="mx-auto mt-10 flex max-w-sm items-center gap-4 text-[#c08b5c]" aria-hidden="true">
          <span className="h-px flex-1 bg-[#e8d9c6]" />
          <span className="text-xl">♪</span>
          <span className="h-px flex-1 bg-[#e8d9c6]" />
        </div>

        <p className="mt-5 text-base text-[#6f625a]">
          Нужна помощь?{' '}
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
