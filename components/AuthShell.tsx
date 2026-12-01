/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from 'react';
import { serif } from '@/lib/fonts';
import { FloatingNotes } from '@/components/FloatingNotes';
import { WalkingCat } from '@/components/WalkingCat';
import { HeroGlow } from '@/components/HeroGlow';

interface AuthShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  tabs?: ReactNode;
}

/** Общий каркас страниц входа/регистрации: форма слева, фото справа. */
export function AuthShell({ title, subtitle, children, footer, tabs }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-[#faf8f5] lg:flex">
      <div className="relative flex min-h-screen w-full flex-col overflow-hidden lg:w-[42%] lg:shrink-0">
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#ffd9c2]/50 blur-3xl" aria-hidden="true" />
        <FloatingNotes />
        <WalkingCat />

        <div className="relative h-52 w-full shrink-0 lg:hidden">
          <img src="/login-hero-v2.jpg" alt="" className="h-full w-full object-cover object-[30%_45%]" />
          <HeroGlow className="absolute inset-0 h-full w-full object-cover object-[30%_45%]" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#faf8f5] to-transparent" />
        </div>

        <div className="relative flex w-full flex-1 items-center justify-center px-6 pb-12 pt-6 lg:px-14 lg:py-12">
          <div className="auth-stagger w-full max-w-sm">
            <img src="/brand-hotel-v2.png" alt="Hotel Drei Bären" className="mx-auto mb-4 hidden w-40 lg:block" />
            {tabs}
            <h1 className={`${serif.className} text-center text-4xl font-semibold tracking-tight text-[#2a1d15]`}>
              {title}
            </h1>
            {subtitle && <p className="mt-3 mb-9 text-center text-lg text-[#6f625a]">{subtitle}</p>}
            {!subtitle && <div className="mb-9" />}
            {children}
            {footer && <div className="mt-8 text-center text-base text-[#6f625a]">{footer}</div>}
          </div>
        </div>
      </div>

      <div className="relative hidden lg:block lg:flex-1">
        <img
          src="/login-hero-v2.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[35%_50%]"
        />
        <HeroGlow className="absolute inset-0 h-full w-full object-cover object-[35%_50%]" />
        <div className="absolute inset-y-0 left-0 w-40 bg-gradient-to-r from-[#faf8f5] to-transparent" />
        <div className="absolute bottom-10 left-16 max-w-sm rounded-3xl bg-white/55 px-7 py-5 backdrop-blur-md">
          <p className={`${serif.className} text-2xl font-semibold leading-snug text-[#3a281d]`}>
            Тепло, уют и тишина.
          </p>
          <p className="mt-1 text-base text-[#5d4c42]">Ждём вас на фестивале.</p>
        </div>
      </div>
    </div>
  );
}
