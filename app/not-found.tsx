import Link from 'next/link';
import { serif } from '@/lib/fonts';

/** Оригинальная иллюстрация: приоткрытая дверь номера с табличкой 404 и ключом на крючке. */
function DoorIllustration() {
  return (
    <svg
      viewBox="0 0 320 300"
      role="img"
      aria-label="Приоткрытая дверь номера с табличкой 404"
      className="mx-auto h-auto w-full max-w-[280px]"
    >
      {/* мягкое пятно света на полу */}
      <ellipse cx="160" cy="276" rx="118" ry="14" fill="#efe4d8" />
      <path d="M118 276 L196 276 L238 262 L96 262 Z" fill="#ffd9c2" opacity="0.7" />

      {/* дверная коробка */}
      <rect x="82" y="26" width="156" height="250" rx="10" fill="#e3d5c6" />
      {/* проём с тёплым светом */}
      <rect x="94" y="38" width="132" height="238" rx="4" fill="#ffe9d6" />

      {/* полотно двери, открытое под углом */}
      <path d="M94 38 L196 52 L196 262 L94 276 Z" fill="#8a6045" />
      <path d="M94 38 L196 52 L196 262 L94 276 Z" fill="none" stroke="#6b4a36" strokeWidth="3" strokeLinejoin="round" />
      {/* панели двери */}
      <path d="M110 66 L180 74 L180 138 L110 144 Z" fill="none" stroke="#6b4a36" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M110 164 L180 170 L180 242 L110 250 Z" fill="none" stroke="#6b4a36" strokeWidth="2.5" strokeLinejoin="round" />
      {/* ручка */}
      <circle cx="184" cy="160" r="6" fill="#f2c9a0" stroke="#6b4a36" strokeWidth="2" />

      {/* табличка с номером */}
      <rect x="116" y="88" width="56" height="30" rx="6" fill="#faf8f5" stroke="#6b4a36" strokeWidth="2" transform="skewY(4)" />
      <text
        x="144"
        y="115"
        textAnchor="middle"
        fontSize="19"
        fontWeight="700"
        fill="#6b4a36"
        transform="skewY(4)"
        style={{ fontFamily: 'Georgia, serif' }}
      >
        404
      </text>

      {/* крючок и ключ справа от двери */}
      <circle cx="262" cy="86" r="4" fill="#6b4a36" />
      <path d="M262 90 L262 118" stroke="#6b4a36" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="262" cy="128" r="10" fill="none" stroke="#c4622d" strokeWidth="4" />
      <path d="M262 138 L262 176 M262 160 L272 160 M262 170 L270 170" stroke="#c4622d" strokeWidth="4" strokeLinecap="round" />

      {/* пар от чашки на ковре */}
      <path d="M52 232 C46 222 58 218 52 208" fill="none" stroke="#d9a88a" strokeWidth="3" strokeLinecap="round" />
      <path d="M64 234 C58 224 70 220 64 210" fill="none" stroke="#d9a88a" strokeWidth="3" strokeLinecap="round" />
      <path d="M42 238 H76 V252 C76 262 68 268 59 268 C50 268 42 262 42 252 Z" fill="#faf8f5" stroke="#6b4a36" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M76 244 C86 244 86 258 76 258" fill="none" stroke="#6b4a36" strokeWidth="2.5" />
    </svg>
  );
}

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#faf8f5] px-6 py-12">
      <div
        className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#ffd9c2]/50 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 -right-24 h-80 w-80 rounded-full bg-[#e8dfd6]/70 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md text-center">
        <DoorIllustration />

        <h1 className={`${serif.className} mt-8 text-4xl font-semibold tracking-tight text-[#2a1d15]`}>
          Этой комнаты нет
        </h1>
        <p className="mt-3 text-lg text-[#6f625a]">
          Страница не найдена. Возможно, ссылка устарела или в адресе опечатка.
        </p>

        <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="flex h-14 w-full items-center justify-center rounded-full bg-[#6b4a36] px-8 text-lg font-medium text-white transition-colors hover:bg-[#573b2b] focus:outline-none focus:ring-2 focus:ring-[#6b4a36] focus:ring-offset-2 sm:w-auto"
          >
            На главную
          </Link>
          <Link
            href="/dashboard"
            className="flex h-14 w-full items-center justify-center rounded-full bg-[#f1ece6] px-8 text-lg font-medium text-[#6b4a36] transition-colors hover:bg-[#e8dfd6] focus:outline-none focus:ring-2 focus:ring-[#6b4a36] sm:w-auto"
          >
            В кабинет
          </Link>
        </div>

        <p className="mt-10 text-base text-[#6f625a]">
          Что-то не так?{' '}
          <a
            href="https://t.me/vasiliy_shef"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#6b4a36] hover:underline"
          >
            Напишите нам в Telegram
          </a>
        </p>
      </div>
    </div>
  );
}
