/* eslint-disable @next/next/no-img-element */
'use client';

interface HeroGlowProps {
  className: string;
}

/**
 * Необязательный слой поверх фото: тот же кадр, но с тёплым светом в окнах (файл /login-hero-v2-lit.jpg).
 * Плавно проступает и гаснет, создавая эффект «живого» дома. Если файла нет — ничего не показывается.
 */
export function HeroGlow({ className }: HeroGlowProps) {
  return (
    <img
      src="/login-hero-v2-lit.jpg"
      alt=""
      aria-hidden="true"
      className={`hero-glow ${className}`}
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );
}
