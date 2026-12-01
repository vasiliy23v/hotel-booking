'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { AuthShell } from '@/components/AuthShell';
import { AuthTabs } from '@/components/AuthTabs';
import { api } from '@/lib/api';
import { normalizePhone, isValidPhone } from '@/lib/phone';

export default function RegistrationPage() {
  const router = useRouter();
  const params = useParams();
  const token = params?.token as string;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [nameError, setNameError] = useState('');
  const [nameTouched, setNameTouched] = useState(false);

  // Проверка на латинские буквы, пробелы и дефисы
  const isValidLatinName = (name: string): boolean => {
    return /^[A-Za-z\s-]*$/.test(name);
  };

  // Валидация имени: обязательно и только латиница
  const validateName = (nameValue: string): string => {
    if (!nameValue.trim()) {
      return 'Имя обязательно';
    }
    if (!isValidLatinName(nameValue.trim())) {
      return 'Используйте только латинские буквы, пробелы и дефисы';
    }
    return '';
  };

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

  // Проверка токена при загрузке страницы
  useEffect(() => {
    const validateToken = async () => {
      const actualToken = (params?.token as string) || token;
      
      if (!actualToken) {
        setError('Токен регистрации не найден');
        setValidating(false);
        return;
      }

      // Токен уже проверялся раньше (человек пришёл со входа) — показываем форму сразу,
      // а актуальность перепроверяем в фоне, не заставляя ждать ответа сервера
      let optimistic = false;
      try {
        if (localStorage.getItem('registrationToken') === actualToken) {
          optimistic = true;
          setTokenValid(true);
          setValidating(false);
        }
      } catch {}

      try {
        const response = await fetch(`/api/registration-token?verify=true&token=${encodeURIComponent(actualToken)}`);
        
        if (!response.ok) {
          // Сбой сервера в фоне не должен прятать уже открытую форму
          if (optimistic) return;
          const errorData = await response.json().catch(() => ({ error: 'Ошибка сервера' }));
          setError(errorData.error || 'Ошибка при проверке токена');
          setTokenValid(false);
          setValidating(false);
          return;
        }
        
        const data = await response.json();

        if (data.valid) {
          setTokenValid(true);
          try {
            localStorage.setItem('registrationToken', actualToken);
          } catch {}
        } else {
          setError('Токен регистрации недействителен');
          setTokenValid(false);
          try {
            localStorage.removeItem('registrationToken');
          } catch {}
        }
      } catch (error) {
        console.error('Ошибка при проверке токена:', error);
        if (!optimistic) {
          setError('Ошибка при проверке токена');
          setTokenValid(false);
        }
      } finally {
        setValidating(false);
      }
    };

    if (params) {
      validateToken();
    }
  }, [token, params]);

  const handleRegister = async () => {
    if (!token) {
      setError('Токен регистрации отсутствует');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Валидация имени
      const nameValidationError = validateName(name);
      if (nameValidationError) {
        setNameTouched(true);
        setNameError(nameValidationError);
        setError(nameValidationError);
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

      // Проверяем, что указан телефон (обязателен)
      if (!phone.trim()) {
        setPhoneTouched(true);
        setPhoneError('Телефон обязателен');
        setError('Телефон обязателен');
        setLoading(false);
        return;
      }

      // Проверяем формат телефона
      const normalized = normalizePhone(phone);
      if (!normalized || !isValidPhone(normalized)) {
        setPhoneTouched(true);
        setPhoneError('Неверный формат телефона. Используйте формат: +7XXXXXXXXXX');
        setError('Неверный формат телефона');
        setLoading(false);
        return;
      }

      // Регистрация с общим токеном
      const newUser = await api.createUser({
        email: email.trim() || undefined,
        name: name.trim(), // Имя теперь обязательно
        phone: phone.trim() || undefined,
        password,
        role: 'guest',
        inviteToken: token, // Передаем токен регистрации
      });

      localStorage.setItem('currentUser', JSON.stringify(newUser));
      
      // Сбрасываем состояние загрузки перед редиректом
      setLoading(false);
      
      // Проверяем, заполнен ли телефон (обязателен)
      if (!newUser.phone) {
        router.push('/complete-profile');
        return;
      }
      
      // Менеджеры перенаправляются на CMS, гости - на обычный dashboard
      if (newUser.role === 'manager' || newUser.role === 'developer') {
        router.push('/cms/dashboard');
      } else {
        router.push('/dashboard');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ошибка при регистрации');
      setLoading(false);
    }
  };

  const inputClass = (invalid: boolean) =>
    `h-14 w-full rounded-full bg-[#f1ece6] px-6 text-lg text-[#2a1d15] placeholder:text-[#7d7068] focus:bg-white focus:outline-none focus:ring-2 ${
      invalid ? 'ring-2 ring-[#c4622d] focus:ring-[#c4622d]' : 'focus:ring-[#6b4a36]'
    }`;

  const fieldError = (message: string, show: boolean) =>
    show && message ? <p className="mt-2 px-4 text-sm text-[#a8431f]">{message}</p> : null;

  const validatePhoneValue = (value: string): string => {
    if (!value.trim()) return 'Введите телефон';
    const normalized = normalizePhone(value);
    if (!normalized || !isValidPhone(normalized)) return 'Формат: +491234567890';
    return '';
  };

  if (validating) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-[#e3d5c6] border-t-[#6b4a36]" />
          <p className="text-lg text-[#6f625a]">Проверяем приглашение…</p>
        </div>
      </div>
    );
  }

  if (!tokenValid) {
    return (
      <AuthShell title="Ссылка устарела" subtitle="Попросите новую ссылку у администратора">
        <p className="text-center text-lg">
          <a
            href="https://t.me/vasiliy_shef"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#6b4a36] hover:underline"
          >
            Написать в Telegram
          </a>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Добро пожаловать"
      subtitle="Создайте аккаунт за минуту, чтобы выбрать комнату"
      tabs={<AuthTabs active="register" onLogin={() => router.push('/')} onRegister={() => {}} />}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleRegister();
        }}
      >
        <div>
          <label htmlFor="reg-name" className="sr-only">Имя</label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              const value = e.target.value;
              setName(value);
              setError('');
              if (nameTouched || value.length > 0) setNameError(validateName(value));
            }}
            onBlur={() => {
              setNameTouched(true);
              setNameError(validateName(name));
            }}
            placeholder="Имя латиницей, напр. Muller Felix"
            className={inputClass(!!nameError && nameTouched)}
          />
          {fieldError(nameError, nameTouched)}
        </div>

        <div>
          <label htmlFor="reg-phone" className="sr-only">Телефон</label>
          <input
            id="reg-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              const value = e.target.value;
              setPhone(value);
              setError('');
              if (phoneTouched || value.length > 0) setPhoneError(validatePhoneValue(value));
            }}
            onBlur={() => {
              setPhoneTouched(true);
              setPhoneError(validatePhoneValue(phone));
            }}
            placeholder="Телефон, напр. +491234567890"
            className={inputClass(!!phoneError && phoneTouched)}
          />
          {fieldError(phoneError, phoneTouched)}
        </div>

        <div>
          <label htmlFor="reg-email" className="sr-only">Email</label>
          <input
            id="reg-email"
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
            <label htmlFor="reg-password" className="sr-only">Пароль</label>
            <input
              id="reg-password"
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
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 h-10 -translate-y-1/2 rounded-full px-4 text-base font-medium text-[#6b4a36] hover:bg-[#e8dfd6] focus:outline-none focus:ring-2 focus:ring-[#6b4a36]"
              aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
            >
              {showPassword ? 'Скрыть' : 'Показать'}
            </button>
          </div>
          {fieldError(passwordError, passwordTouched)}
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
          {loading ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
        </button>
      </form>
    </AuthShell>
  );
}
