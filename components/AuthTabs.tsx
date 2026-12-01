'use client';

interface AuthTabsProps {
  active: 'login' | 'register';
  onLogin: () => void;
  onRegister: () => void;
}

/** Переключатель «Войти / Регистрация» для страниц входа и регистрации. */
export function AuthTabs({ active, onLogin, onRegister }: AuthTabsProps) {
  const base =
    'relative z-10 h-12 flex-1 rounded-full text-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#6b4a36]';
  const on = 'text-[#2a1d15]';
  const off = 'text-[#6f5a4c] hover:text-[#2a1d15]';
  return (
    <div role="tablist" className="relative mb-8 flex gap-1 rounded-full bg-[#f1ece6] p-1">
      <span aria-hidden="true" className={`tab-pill ${active === 'login' ? 'tab-pill--login' : 'tab-pill--register'}`} />
      <button
        type="button"
        role="tab"
        aria-selected={active === 'login'}
        onClick={onLogin}
        className={`${base} ${active === 'login' ? on : off}`}
      >
        Войти
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === 'register'}
        onClick={onRegister}
        className={`${base} ${active === 'register' ? on : off}`}
      >
        Регистрация
      </button>
    </div>
  );
}
