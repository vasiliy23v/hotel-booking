'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Room, User, Guest } from '@/types';
import { MultiStepForm } from '@/components/booking/MultiStepForm';
import { DatesStep } from '@/components/booking/steps/DatesStep';
import { GuestsStep } from '@/components/booking/steps/GuestsStep';
import { ContactStep } from '@/components/booking/steps/ContactStep';
import { NotesStep } from '@/components/booking/steps/NotesStep';
import { RoomUnavailableDialog } from '@/components/booking/RoomUnavailableDialog';

export default function BookingPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const roomId = params.id as string;

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  // Загружаем даты из URL параметров или localStorage
  const [checkIn, setCheckIn] = useState(() => {
    if (typeof window !== 'undefined') {
      const urlCheckIn = searchParams?.get('checkIn');
      if (urlCheckIn) return urlCheckIn;
      const savedCheckIn = localStorage.getItem('dashboard_checkInDate');
      // Прошедшие даты из памяти браузера игнорируем (для менеджера подставятся даты фестиваля)
      if (savedCheckIn && new Date(savedCheckIn) < new Date(new Date().toDateString())) return '';
      return savedCheckIn || '';
    }
    return '';
  });
  const [checkOut, setCheckOut] = useState(() => {
    if (typeof window !== 'undefined') {
      const urlCheckOut = searchParams?.get('checkOut');
      if (urlCheckOut) return urlCheckOut;
      const savedCheckOut = localStorage.getItem('dashboard_checkOutDate');
      const savedIn = localStorage.getItem('dashboard_checkInDate');
      if (savedIn && new Date(savedIn) < new Date(new Date().toDateString())) return '';
      return savedCheckOut || '';
    }
    return '';
  });
  
  // Преобразуем строки в Date объекты для DatePicker
  // const _checkInDate = checkIn ? new Date(checkIn) : undefined;
  // const _checkOutDate = checkOut ? new Date(checkOut) : undefined;
  const [guests, setGuests] = useState<Guest[]>([]);
  const staffGuestPrefilled = useRef(false);
  const [notes, setNotes] = useState('');
  const [manualUserName, setManualUserName] = useState('');
  const [manualUserPhone, setManualUserPhone] = useState('');
  const [includeManager, setIncludeManager] = useState(false);
  const [withContacts, setWithContacts] = useState(false);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [showUnavailableDialog, setShowUnavailableDialog] = useState(false);
  const [unavailableMessage, setUnavailableMessage] = useState('');

  const loadRoom = useCallback(async () => {
    try {
      setLoading(true);
      const roomData = await api.getRoom(roomId);
      setRoom(roomData);

      // Обычные пользователи могут бронировать комнату, даже если есть другие бронирования
      // Проверка доступности будет происходить при выборе дат
      // Менеджер может бронировать любую комнату на любые даты (с проверкой пересечений)
    } catch (error) {
      console.error('Error loading room:', error);
      router.push('/dashboard');
    } finally {
      setLoading(false);
    }
  }, [roomId, router]);

  useEffect(() => {
    const loadUserAndRoom = async () => {
      const userStr = localStorage.getItem('currentUser');
      if (!userStr) {
        router.push('/');
        return;
      }

      const user = JSON.parse(userStr);
      
      // Загружаем актуальные данные пользователя из базы данных
      try {
        if (user.id) {
          const updatedUser = await api.getUser(user.id);
          // Обновляем localStorage актуальными данными
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { password: _password, ...userWithoutPassword } = updatedUser;
          localStorage.setItem('currentUser', JSON.stringify(userWithoutPassword));
          
          setCurrentUser(userWithoutPassword);
          setEmail(updatedUser.email || '');
          setPhone(updatedUser.phone || '');
        } else {
          // Если нет ID, используем данные из localStorage
          setCurrentUser(user);
          setEmail(user.email || '');
          setPhone(user.phone || '');
        }
      } catch (error) {
        console.error('Error loading user data:', error);
        // В случае ошибки используем данные из localStorage
        setCurrentUser(user);
        setEmail(user.email || '');
        setPhone(user.phone || '');
      }
      
      loadRoom();
    };

    loadUserAndRoom();
  }, [router, roomId, loadRoom]);

  // Проверка доступности комнаты при изменении дат
  useEffect(() => {
    const checkAvailability = async () => {
      if (!checkIn || !checkOut || !roomId) {
        setIsAvailable(null);
        setAvailabilityError(null);
        return;
      }

      const checkInDate = new Date(checkIn);
      const checkOutDate = new Date(checkOut);

      if (checkInDate >= checkOutDate) {
        setIsAvailable(false);
        setAvailabilityError('Дата заезда должна быть раньше даты выезда');
        return;
      }

      setCheckingAvailability(true);
      setAvailabilityError(null);

      try {
        const availability = await api.checkRoomsAvailability([roomId], checkIn, checkOut);
        const available = availability[roomId] === true;
        setIsAvailable(available);
        
        if (!available) {
          // Получаем информацию о конфликтующих бронированиях
          if (room?.bookings && room.bookings.length > 0) {
            const conflicting = room.bookings.find(b => {
              const bCheckIn = new Date(b.checkIn);
              const bCheckOut = new Date(b.checkOut);
              return bCheckIn < checkOutDate && bCheckOut > checkInDate;
            });
            
            if (conflicting) {
              const existingCheckIn = new Date(conflicting.checkIn).toLocaleDateString('ru-RU');
              const existingCheckOut = new Date(conflicting.checkOut).toLocaleDateString('ru-RU');
              setAvailabilityError(`К сожалению, кто-то забронировал эту комнату раньше вас на период ${existingCheckIn} - ${existingCheckOut}`);
            } else {
              setAvailabilityError('Комната недоступна на выбранные даты');
            }
          } else {
            setAvailabilityError('Комната недоступна на выбранные даты');
          }
        }
      } catch (error) {
        console.error('Error checking availability:', error);
        setIsAvailable(false);
        setAvailabilityError('Ошибка при проверке доступности');
      } finally {
        setCheckingAvailability(false);
      }
    };

    // Debounce проверки доступности
    const timeoutId = setTimeout(() => {
      checkAvailability();
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [checkIn, checkOut, roomId, room]);


  // const _addGuest = () => {
  //   if (guests.length < (room?.maxCapacity || 4)) {
  //     setGuests([...guests, { name: '', email: '', phone: '', image: '' }]);
  //   }
  // };

  // const _removeGuest = (index: number) => {
  //   setGuests(guests.filter((_, i) => i !== index));
  // };

  const updateGuest = (index: number, field: keyof Guest, value: string) => {
    const updatedGuests = [...guests];
    updatedGuests[index] = { ...updatedGuests[index], [field]: value };
    setGuests(updatedGuests);
  };

  const handleGuestImageUpload = async (index: number, file: File) => {
    // Проверка типа файла
    if (!file.type.startsWith('image/')) {
      alert('Пожалуйста, выберите изображение');
      return;
    }

    // Проверка размера (5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('Размер файла должен быть меньше 5MB');
      return;
    }

    try {
      const uploadFormData = new FormData();
      uploadFormData.append('file', file);

      const response = await fetch('/api/hotels/upload', {
        method: 'POST',
        body: uploadFormData,
      });

      if (!response.ok) {
        throw new Error('Ошибка при загрузке изображения');
      }

      const data = await response.json();
      updateGuest(index, 'image', data.path);
    } catch (error) {
      console.error('Upload error:', error);
      alert('Ошибка при загрузке изображения');
    }
  };

  const handleCheckInChange = (date: string) => {
    setCheckIn(date);
    // Если даты одинаковые - автоматически добавляем +1 день к дате выезда
    if (checkOut && date === checkOut) {
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);
      setCheckOut(`${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(2, '0')}-${String(nextDay.getDate()).padStart(2, '0')}`);
    }
  };

  const handleCheckOutChange = (date: string) => {
    // Если даты одинаковые - автоматически добавляем +1 день
    if (checkIn && date === checkIn) {
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);
      setCheckOut(`${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(2, '0')}-${String(nextDay.getDate()).padStart(2, '0')}`);
    } else {
      setCheckOut(date);
    }
  };

  const STAFF_GUEST_ERROR = 'Добавьте хотя бы одного гостя или отметьте «Указать контакты гостя» и введите имя';
  const hasGuestOrContact = () =>
    guests.some((g) => g.name.trim()) || (withContacts && !!manualUserName.trim());

  const handleSubmit = async () => {
    const isStaff = currentUser?.role === 'manager' || currentUser?.role === 'developer';

    if ((!isStaff && !phone) || !checkIn || !checkOut) {
      alert('Пожалуйста, заполните все обязательные поля');
      return;
    }

    // Менеджер: нужен хотя бы один гость, либо галочка и имя на шаге «Контакты»
    if (isStaff && !hasGuestOrContact()) {
      alert(STAFF_GUEST_ERROR);
      return;
    }

    // Проверяем, что если есть гости, их количество не превышает максимум
    const validGuests = guests.filter(g => g.name.trim());
    if (validGuests.length > (room?.maxCapacity || 4)) {
      alert(`Превышена вместимость комнаты! Максимум: ${room?.maxCapacity}`);
      return;
    }

    if (new Date(checkIn) >= new Date(checkOut)) {
      alert('Дата заезда должна быть раньше даты выезда!');
      return;
    }

    // Проверяем доступность перед отправкой
    if (isAvailable === false) {
      setUnavailableMessage(availabilityError || 'Комната недоступна на выбранные даты. Пожалуйста, выберите другие даты.');
      setShowUnavailableDialog(true);
      return;
    }

    if (checkingAvailability) {
      alert('Пожалуйста, дождитесь завершения проверки доступности');
      return;
    }

    setSubmitting(true);

    try {
      // Определяем имя того, кто бронирует
      let bookedByName: string;
      let bookingEmail: string;
      let bookingPhone: string;
      
      if (isStaff) {
        // Имя и телефон необязательны; без имени бронь записывается на менеджера
        bookedByName = (withContacts && manualUserName.trim()) || currentUser!.name;
        bookingEmail = email;
        bookingPhone = withContacts ? manualUserPhone.trim() : '';
      } else {
        // Обычный пользователь
        bookedByName = currentUser!.name;
        bookingEmail = email;
        bookingPhone = phone;
      }

      // Очищаем телефон от пробелов
      const cleanPhone = bookingPhone.replace(/\s/g, '');

      // Добавляем основного пользователя в гости, если его там нет
      // ВАЖНО: Менеджер/разработчик учитывается ТОЛЬКО если отмечен чекбокс
      let finalGuests = validGuests;
      const mainUserName = bookedByName;
      const mainUserInGuests = validGuests.some(g => g.name === mainUserName);
      
      if (currentUser!.role === 'guest' && !mainUserInGuests) {
        // Для обычного пользователя добавляем ЕГО в список гостей
        // Он сам является одним из проживающих
        finalGuests = [{ 
          name: mainUserName, 
          email: bookingEmail, 
          phone: cleanPhone 
        }, ...validGuests];
      } else if ((currentUser!.role === 'manager' || currentUser!.role === 'developer') && includeManager && !mainUserInGuests) {
        // Для менеджера/разработчика учитываем его только если отмечен чекбокс
        finalGuests = [{ 
          name: currentUser!.name, 
          email: currentUser!.email || '', 
          phone: currentUser!.phone || '' 
        }, ...validGuests];
      }

      // Рассчитываем сумму с учётом perPerson
      const booking = {
        roomId: roomId,
        bookedBy: bookedByName,
        email: bookingEmail || undefined,
        phone: cleanPhone,
        checkIn,
        checkOut,
        guests: finalGuests.length > 0 ? finalGuests.map(g => ({ name: g.name })) : [],
        notes: notes.trim() || undefined,
      };

      await api.createBooking(booking);
      // Сохраняем даты в фильтр перед показом попапа успеха
      // Сохраняем даты только если они заполнены
      if (typeof window !== 'undefined') {
        localStorage.setItem('dashboard_dateFilterEnabled', 'true');
        if (checkIn) {
          localStorage.setItem('dashboard_checkInDate', checkIn);
        }
        if (checkOut) {
          localStorage.setItem('dashboard_checkOutDate', checkOut);
        }
      }
      // Страница подтверждения брони
      let hotelName = '';
      try {
        if (room?.hotelId) hotelName = (await api.getHotel(room.hotelId)).name;
      } catch {
        // название отеля не критично для страницы подтверждения
      }
      const confirmParams = new URLSearchParams({
        room: room?.number || '',
        in: checkIn,
        out: checkOut,
        guests: String(booking.guests.length),
      });
      if (hotelName) confirmParams.set('hotel', hotelName);
      router.push(`/booking/confirmed?${confirmParams.toString()}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Неизвестная ошибка';
      // Показываем дружелюбное сообщение об ошибке
      if (message.includes('забронировал эту комнату раньше')) {
        setUnavailableMessage(message);
        setShowUnavailableDialog(true);
      } else {
        alert('Ошибка при создании бронирования: ' + message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Только для менеджера/админа: первое поле гостя открыто сразу, как будто нажали «Добавить гостя»
  useEffect(() => {
    if (!currentUser || staffGuestPrefilled.current) return;
    staffGuestPrefilled.current = true;
    if (currentUser.role === 'manager' || currentUser.role === 'developer') {
      setGuests((prev) => (prev.length > 0 ? prev : [{ name: '', email: '', phone: '' }]));
    }
  }, [currentUser]);

  if (loading || !currentUser || !room) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg text-gray-900">Загрузка...</div>
      </div>
    );
  }

  // const _today = new Date().toISOString().split('T')[0];
  const nights = checkIn && checkOut 
    ? Math.ceil((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24))
    : 0;
  // const _total = nights * room.price;

  const validateDates = () => {
    if (!checkIn || !checkOut) return false;
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    return checkOutDate > checkInDate && isAvailable !== false;
  };

  const validateContact = () => {
    if (currentUser?.role === 'manager' || currentUser?.role === 'developer') {
      // Шаг показан по галочке: имя обязательно (латиницей), телефон и Email — нет
      return !!manualUserName.trim() && /^[A-Za-z\s-]+$/.test(manualUserName.trim());
    }
    return !!phone;
  };

  const isStaffUser = currentUser?.role === 'manager' || currentUser?.role === 'developer';

  const allSteps = [
    {
      title: 'Даты',
      description: 'Выберите даты',
      content: (
        <DatesStep
          checkIn={checkIn}
          checkOut={checkOut}
          onCheckInChange={handleCheckInChange}
          onCheckOutChange={handleCheckOutChange}
          availabilityError={availabilityError}
          isAvailable={isAvailable}
          checkingAvailability={checkingAvailability}
          minDate={new Date()}
          currentUser={currentUser}
        />
      ),
      validate: validateDates,
      errorMessage: 'Выберите даты заезда и выезда (комната должна быть свободна)',
    },
    {
      title: 'Контакты',
      description: 'Контактная информация',
      content: (
        <ContactStep
          email={email}
          phone={phone}
          onEmailChange={setEmail}
          onPhoneChange={setPhone}
          currentUser={currentUser}
          manualUserName={manualUserName}
          manualUserPhone={manualUserPhone}
          onManualUserNameChange={setManualUserName}
          onManualUserPhoneChange={setManualUserPhone}
        />
      ),
      validate: validateContact,
      errorMessage: currentUser?.role === 'guest' ? 'Укажите телефон' : 'Введите имя гостя латинскими буквами',
    },
    {
      title: 'Гости',
      description: 'Добавьте гостей',
      content: (
        <>
          <GuestsStep
            guests={guests}
            onGuestsChange={setGuests}
            maxCapacity={room?.maxCapacity || 4}
            onGuestImageUpload={handleGuestImageUpload}
            currentUser={currentUser}
            includeManager={includeManager}
            onIncludeManagerChange={setIncludeManager}
          />
          {isStaffUser && (
            <label className="mt-6 flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={withContacts}
                onChange={(e) => setWithContacts(e.target.checked)}
                className="w-5 h-5 rounded border-gray-300 accent-[#6b4a36]"
              />
              <span className="text-sm text-gray-700 dark:text-foreground">Указать контакты гостя (имя обязательно)</span>
            </label>
          )}
        </>
      ),
      validate: () => {
        // Проверяем, что все гости с именем имеют валидное имя (только латинские буквы)
        const namesOk = guests.every(g => !g.name || /^[A-Za-z\s-]+$/.test(g.name.trim()));
        if (!namesOk) return false;
        // Если отмечено «Указать контакты», имя проверит следующий шаг
        return !isStaffUser || withContacts || guests.some((g) => g.name.trim());
      },
      errorMessage: isStaffUser
        ? STAFF_GUEST_ERROR
        : 'Имена гостей — только латинскими буквами, пробелами и дефисами',
    },
    {
      title: 'Примечания',
      description: 'Дополнительная информация',
      content: (
        <NotesStep
          notes={notes}
          onNotesChange={setNotes}
          roomNumber={room?.number}
          checkIn={checkIn}
          checkOut={checkOut}
          nights={nights}
          roomPrice={room?.price}
          pricePerPerson={room?.pricePerPerson}
          guestsCount={room?.pricePerPerson ? (guests.filter((g) => g.name.trim()).length + (currentUser?.role === 'guest' ? 1 : (includeManager ? 1 : 0))) : undefined}
        />
      ),
    },
  ];

  // Менеджеру шаг «Контакты» идёт после «Гостей» и только если отмечена галочка на шаге «Гости»
  const byTitle = (title: string) => allSteps.find((step) => step.title === title)!;
  const steps = isStaffUser
    ? [
        byTitle('Даты'),
        byTitle('Гости'),
        ...(withContacts ? [byTitle('Контакты')] : []),
        byTitle('Примечания'),
      ]
    : allSteps;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white dark:bg-card rounded-lg shadow-lg p-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-foreground mb-2">
            Бронирование комнаты #{room.number}
          </h1>
          <p className="text-gray-600 dark:text-muted-foreground mb-6">
            {room.type === 'FZ' ? 'FZ' : room.type === 'DZ' ? 'DZ' : room.type === 'EZ' ? 'EZ' : room.type === 'MZ' ? 'MZ' : room.type === 'App' ? 'App' : 'Комната'} · {room.capacity} · {room.price}€{room.pricePerPerson ? ' p.P.' : ''}/ночь
          </p>

          <MultiStepForm
            steps={steps}
            onSubmit={handleSubmit}
            onCancel={() => {
              // Сохраняем даты в фильтр перед возвратом на dashboard
              if (typeof window !== 'undefined') {
                localStorage.setItem('dashboard_dateFilterEnabled', 'true');
                if (checkIn) {
                  localStorage.setItem('dashboard_checkInDate', checkIn);
                }
                if (checkOut) {
                  localStorage.setItem('dashboard_checkOutDate', checkOut);
                }
              }
              router.push('/dashboard');
            }}
            submitLabel="Забронировать"
            cancelLabel="Отмена"
            isSubmitting={submitting}
          />
        </div>
      </div>
      
      <RoomUnavailableDialog
        isOpen={showUnavailableDialog}
        onClose={() => setShowUnavailableDialog(false)}
        message={unavailableMessage}
      />
      
    </div>
  );
}

