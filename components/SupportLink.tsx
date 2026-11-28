const TELEGRAM_URL = 'https://t.me/vasiliy_shef';

/** Иконка чата с двумя ёлочками внутри. */
export function FirChatIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      {/* облачко диалога */}
      <path
        d="M6 5h20a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H15l-6 5v-5H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* большая ёлочка */}
      <path d="M12 8.5 8.6 13h2L8 17h2.4L7.6 20.2h8.8L13.6 17H16l-2.6-4h2L12 8.5Z" fill="currentColor" />
      {/* маленькая ёлочка */}
      <path d="M21 11.5 18.8 14.4h1.3l-1.7 2.6h1.5L18 19.2h6l-1.9-2.2h1.5l-1.7-2.6h1.3L21 11.5Z" fill="currentColor" opacity="0.7" />
    </svg>
  );
}

/** Кнопка поддержки: ведёт в Telegram. */
export function SupportLink({ className = '' }: { className?: string }) {
  return (
    <a
      href={TELEGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      title="Поддержка в Telegram"
      aria-label="Поддержка в Telegram"
      className={className}
    >
      <FirChatIcon />
      <span className="hidden md:inline">Поддержка</span>
    </a>
  );
}

export { TELEGRAM_URL };
