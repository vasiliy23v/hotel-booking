'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { AuthShell } from '@/components/AuthShell';
import { api } from '@/lib/api';
import { normalizePhone, isValidPhone } from '@/lib/phone';

export default function InviteRegistrationPage() {
  const router = useRouter();
  const params = useParams();
  const token = params?.token as string;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(true);
  const [inviteValid, setInviteValid] = useState(false);
  const [inviteName, setInviteName] = useState<string | null>(null);
  const [userExists, setUserExists] = useState(false); // Режим: регистрация или сброс пароля
  const [phoneError, setPhoneError] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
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

  // Проверка токена при загрузке страницы
  useEffect(() => {
    const validateToken = async () => {
      // Получаем токен из параметров (динамический маршрут [token])
      const actualToken = (params?.token as string) || token;
      
      if (!actualToken) {
        setError('Токен приглашения не найден');
        setValidating(false);
        return;
      }

      try {
        const response = await fetch(`/api/invites/verify?token=${encodeURIComponent(actualToken)}`);
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Ошибка сервера' }));
          setError(errorData.error || 'Ошибка при проверке приглашения');
          setInviteValid(false);
          setValidating(false);
          return;
        }
        
        const data = await response.json();

        if (data.valid) {
          setInviteValid(true);
          setUserExists(data.userExists || false); // Определяем режим работы
          if (data.invite?.name) {
            setInviteName(data.invite.name);
            setName(data.invite.name);
          }
        } else {
          setError(data.error || 'Приглашение недействительно');
          setInviteValid(false);
        }
      } catch (error) {
        console.error('Ошибка при проверке приглашения:', error);
        setError('Ошибка при проверке приглашения');
        setInviteValid(false);
      } finally {
        setValidating(false);
      }
    };

    if (params) {
      validateToken();
    }
  }, [token, params]);

  // Проверка существующего пользователя - только после проверки токена
  // Не редиректим автоматически, так как пользователь может использовать приглашение
  // для регистрации нового аккаунта или сброса пароля даже если он залогинен

  const handleRegister = async () => {
    if (!token) {
      setError('Токен приглашения отсутствует');
      return;
    }

    setLoading(true);
    setError('');

    try {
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

      // Регистрация с токеном приглашения
      // Имя опционально - используем из приглашения, если не указано, или пустую строку
      const newUser = await api.createUser({
        email: email.trim() || undefined,
        name: name.trim() || inviteName || '',
        phone: phone.trim() || undefined,
        password,
        role: 'guest',
        inviteToken: token, // Передаем токен приглашения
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

  const handleResetPassword = async () => {
    if (!token) {
      setError('Токен приглашения отсутствует');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (!password || !confirmPassword) {
        setError('Заполните все обязательные поля');
        setLoading(false);
        return;
      }

      if (password !== confirmPassword) {
        setError('Пароли не совпадают');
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

      // Сброс пароля с токеном приглашения
      const user = await api.resetPassword(token, password, confirmPassword, name);

      // Автоматический вход после сброса пароля
      const loginResponse = await api.login(user.email || user.phone || '', password);
      localStorage.setItem('currentUser', JSON.stringify(loginResponse));
      
      // Сбрасываем состояние загрузки перед редиректом
      setLoading(false);
      
      // Проверяем, заполнен ли телефон (обязателен)
      if (!loginResponse.phone) {
        router.push('/complete-profile');
        return;
      }
      
      // Менеджеры перенаправляются на CMS, гости - на обычный dashboard
      if (loginResponse.role === 'manager' || loginResponse.role === 'developer') {
        router.push('/cms/dashboard');
      } else {
        router.push('/dashboard');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ошибка при сбросе пароля');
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

  if (!inviteValid) {
    return (
      <AuthShell title="Приглашение недействительно" subtitle={error || 'Попросите новую ссылку у администратора'}>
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
      title={userExists ? 'Новый пароль' : 'Добро пожаловать'}
      subtitle={userExists ? 'Установите новый пароль для вашего аккаунта' : 'Создайте аккаунт за минуту'}
      footer={
        !userExists ? (
          <button type="button" onClick={() => router.push('/')} className="font-medium text-[#6b4a36] hover:underline">
            Уже есть аккаунт? Войти
          </button>
        ) : undefined
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (userExists) handleResetPassword();
          else handleRegister();
        }}
      >
        <div>
          <label htmlFor="inv-name" className="sr-only">Имя</label>
          <input
            id="inv-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={inviteName ? 'Имя (из приглашения, можно изменить)' : 'Имя, напр. Muller Felix'}
            className={inputClass(false)}
          />
        </div>

        {!userExists && (
          <>
            <div>
              <label htmlFor="inv-phone" className="sr-only">Телефон</label>
              <input
                id="inv-phone"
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
              <label htmlFor="inv-email" className="sr-only">Email</label>
              <input
                id="inv-email"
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
          </>
        )}

        <div>
          <div className="relative">
            <label htmlFor="inv-password" className="sr-only">{userExists ? 'Новый пароль' : 'Пароль'}</label>
            <input
              id="inv-password"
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
              placeholder={userExists ? 'Новый пароль (от 6 символов)' : 'Пароль (от 6 символов)'}
              className={`${inputClass(!!passwordError && passwordTouched)} pr-28`}
            />
            {showToggle(showPassword, () => setShowPassword(!showPassword))}
          </div>
          {fieldError(passwordError, passwordTouched)}
        </div>

        {userExists && (
          <div>
            <div className="relative">
              <label htmlFor="inv-confirm" className="sr-only">Подтвердите пароль</label>
              <input
                id="inv-confirm"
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
            {fieldError('Пароли не совпадают', !!confirmPassword && password !== confirmPassword)}
          </div>
        )}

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
          {loading
            ? userExists ? 'Сохраняем…' : 'Создаём аккаунт…'
            : userExists ? 'Сохранить пароль' : 'Зарегистрироваться'}
        </button>
      </form>
    </AuthShell>
  );
}
