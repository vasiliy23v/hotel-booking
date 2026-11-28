'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthShell } from '@/components/AuthShell';
import { api } from '@/lib/api';
import type { User } from '@/types';

export default function CompleteProfilePage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [passwordError, setPasswordError] = useState('');
  const [passwordTouched, setPasswordTouched] = useState(false);

  // Валидация пароля: только латинские символы, минимум 6 символов
  const validatePassword = (pwd: string): string => {
    if (!pwd) {
      return 'Пароль обязателен';
    }
    if (pwd.length < 6) {
      return 'Пароль должен содержать минимум 6 символов';
    }
    // Проверка на латинские символы, цифры и базовые спецсимволы
    if (!/^[a-zA-Z0-9!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]*$/.test(pwd)) {
      return 'Пароль может содержать только латинские буквы, цифры и специальные символы';
    }
    return '';
  };

  useEffect(() => {
    const userStr = localStorage.getItem('currentUser');
    if (!userStr) {
      router.push('/');
      return;
    }

    try {
      const user = JSON.parse(userStr);
      
      // Если телефон уже заполнен, перенаправляем
      if (user.phone) {
        if (user.role === 'manager' || user.role === 'developer') {
          router.push('/cms/dashboard');
        } else {
          router.push('/dashboard');
        }
        return;
      }
      
      setCurrentUser(user);
      setEmail(user.email || '');
      setPhone(user.phone || '');
      setChecking(false);
    } catch {
      router.push('/');
    }
  }, [router]);

  const handleSubmit = async () => {
    setLoading(true);
    setError('');

    try {
      // Проверка: телефон обязателен
      if (!phone.trim()) {
        setError('Телефон обязателен');
        setLoading(false);
        return;
      }

      // Валидация пароля
      const passwordValidationError = validatePassword(password);
      if (passwordValidationError) {
        setPasswordTouched(true);
        setPasswordError(passwordValidationError);
        setError(passwordValidationError);
        setLoading(false);
        return;
      }

      if (password !== confirmPassword) {
        setError('Пароли не совпадают');
        setLoading(false);
        return;
      }

      if (!currentUser?.id) {
        setError('Ошибка: пользователь не найден');
        setLoading(false);
        return;
      }

      // Обновляем данные пользователя
      const updatedUser = await api.updateUser(currentUser.id, {
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        password: password,
      });

      // Обновляем пользователя в localStorage
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: _password, ...userWithoutPassword } = updatedUser;
      localStorage.setItem('currentUser', JSON.stringify(userWithoutPassword));

      // Перенаправляем в зависимости от роли
      if (updatedUser.role === 'manager' || updatedUser.role === 'developer') {
        router.push('/cms/dashboard');
      } else {
        router.push('/dashboard');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ошибка при сохранении данных');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = (invalid: boolean) =>
    `h-14 w-full rounded-full bg-[#f1ece6] px-6 text-lg text-[#2a1d15] placeholder:text-[#7d7068] focus:bg-white focus:outline-none focus:ring-2 ${
      invalid ? 'ring-2 ring-[#c4622d] focus:ring-[#c4622d]' : 'focus:ring-[#6b4a36]'
    }`;

  const showToggle = (shown: boolean, toggle: () => void) => (
    <button
      type="button"
      onClick={toggle}
      className="absolute right-3 top-1/2 h-10 -translate-y-1/2 rounded-full px-4 text-base font-medium text-[#6b4a36] hover:bg-[#e8dfd6] focus:outline-none focus:ring-2 focus:ring-[#6b4a36]"
      aria-label={shown ? 'Скрыть пароль' : 'Показать пароль'}
    >
      {shown ? 'Скрыть' : 'Показать'}
    </button>
  );

  if (checking || !currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-[#e3d5c6] border-t-[#6b4a36]" />
          <p className="text-lg text-[#6f625a]">Загрузка…</p>
        </div>
      </div>
    );
  }

  return (
    <AuthShell title="Почти готово" subtitle="Укажите телефон и задайте пароль, чтобы продолжить">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <div>
          <label htmlFor="cp-phone" className="sr-only">Телефон</label>
          <input
            id="cp-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setError('');
            }}
            placeholder="Телефон, напр. +491234567890"
            className={inputClass(false)}
          />
        </div>

        <div>
          <label htmlFor="cp-email" className="sr-only">Email</label>
          <input
            id="cp-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
            placeholder="Email (необязательно)"
            className={inputClass(false)}
          />
        </div>

        <div>
          <div className="relative">
            <label htmlFor="cp-password" className="sr-only">Пароль</label>
            <input
              id="cp-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                const value = e.target.value;
                setPassword(value);
                setError('');
                if (passwordTouched || value.length > 0) setPasswordError(validatePassword(value));
              }}
              onBlur={() => {
                setPasswordTouched(true);
                setPasswordError(validatePassword(password));
              }}
              placeholder="Пароль (от 6 символов)"
              className={`${inputClass(!!passwordError && passwordTouched)} pr-28`}
            />
            {showToggle(showPassword, () => setShowPassword(!showPassword))}
          </div>
          {passwordError && passwordTouched && (
            <p className="mt-2 px-4 text-sm text-[#a8431f]">{passwordError}</p>
          )}
        </div>

        <div>
          <div className="relative">
            <label htmlFor="cp-confirm" className="sr-only">Подтвердите пароль</label>
            <input
              id="cp-confirm"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError('');
              }}
              placeholder="Повторите пароль"
              className={`${inputClass(!!confirmPassword && password !== confirmPassword)} pr-28`}
            />
            {showToggle(showConfirmPassword, () => setShowConfirmPassword(!showConfirmPassword))}
          </div>
          {confirmPassword && password !== confirmPassword && (
            <p className="mt-2 px-4 text-sm text-[#a8431f]">Пароли не совпадают</p>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-2xl bg-[#fde8e4] px-5 py-3 text-base text-[#9b2c1f]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 h-14 w-full rounded-full bg-[#6b4a36] text-lg font-medium text-white transition-colors hover:bg-[#573b2b] focus:outline-none focus:ring-2 focus:ring-[#6b4a36] focus:ring-offset-2 disabled:opacity-60"
        >
          {loading ? 'Сохраняем…' : 'Сохранить и продолжить'}
        </button>
      </form>
    </AuthShell>
  );
}
