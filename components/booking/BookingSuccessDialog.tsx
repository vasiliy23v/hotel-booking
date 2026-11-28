'use client';
/* eslint-disable @next/next/no-img-element */

import { useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { serif } from '@/lib/fonts';

interface BookingSuccessDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BookingSuccessDialog({
  isOpen,
  onClose,
}: BookingSuccessDialogProps) {
  const router = useRouter();
  const isNavigatingRef = useRef(false);

  // Сбрасываем флаг при открытии диалога
  useEffect(() => {
    if (isOpen) {
      isNavigatingRef.current = false;
    }
  }, [isOpen]);

  const handleGoToBookings = () => {
    // Устанавливаем флаг синхронно, чтобы предотвратить вызов onClose при закрытии диалога
    isNavigatingRef.current = true;
    // Используем router.push для навигации без полной перезагрузки страницы
    try {
      sessionStorage.setItem('dashboard_openTab', 'bookings');
    } catch {}
    router.push('/dashboard?tab=bookings');
  };

  const handleOpenChange = (open: boolean) => {
    // Если диалог закрывается и мы не делаем переход в bookings, вызываем onClose
    if (!open && !isNavigatingRef.current) {
      onClose();
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="max-w-md gap-0 rounded-3xl border-0 bg-[#faf8f5] p-6 text-center shadow-2xl sm:rounded-3xl sm:p-8">
        <img
          src="/booking-success.webp"
          alt="Уютный отель в снегу"
          width={610}
          height={409}
          className="mx-auto -mt-2 h-auto w-full max-w-xs"
        />
        <AlertDialogHeader className="mt-4 space-y-3 text-center sm:text-center">
          <AlertDialogTitle
            className={`${serif.className} text-center text-3xl font-semibold tracking-tight text-[#2a1d15]`}
          >
            Комната забронирована
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center text-lg leading-relaxed text-[#6f625a]">
            Ждём вас на фестивале. Все свои брони можно посмотреть в разделе «Мои бронирования».
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-7 flex-col gap-3 sm:flex-col sm:justify-center sm:space-x-0">
          <AlertDialogAction
            onClick={handleGoToBookings}
            className="h-14 w-full rounded-full bg-[#7a5136] text-lg font-medium text-white hover:bg-[#633f2a]"
          >
            Мои бронирования
          </AlertDialogAction>
          <AlertDialogAction
            onClick={onClose}
            className="mt-0 h-14 w-full rounded-full border border-[#e3cdb4] bg-[#f6eee4] text-lg font-medium text-[#6b4a36] hover:bg-[#efe3d3]"
          >
            Закрыть
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
