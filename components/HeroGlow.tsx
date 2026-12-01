/* eslint-disable @next/next/no-img-element */
'use client';

interface HeroGlowProps {
  className: string;
}

/**
 * Слой поверх фото: тот же кадр, но с усиленным тёплым светом в окнах (файл /login-hero-v3-lit.jpg).
 * Плавно проступает и гаснет, создавая эффект «живого» дома. Если файла нет — ничего не показывается.
 */
export function HeroGlow({ className }: HeroGlowProps) {
  return (
    <img
      src="/login-hero-v3-lit.jpg"
      alt=""
      aria-hidden="true"
      className={`hero-glow ${className}`}
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  );
}
