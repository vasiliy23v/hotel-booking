'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { serif } from '@/lib/fonts';

interface ConfirmCancelBookingDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  roomNumber?: string;
  bookedBy?: string;
  isSubmitting?: boolean;
}

export function ConfirmCancelBookingDialog({
  isOpen,
  onClose,
  onConfirm,
  roomNumber,
  bookedBy,
  isSubmitting = false,
}: ConfirmCancelBookingDialogProps) {
  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-md gap-0 rounded-3xl border-0 bg-[#faf8f5] p-7 text-center shadow-2xl sm:rounded-3xl sm:p-9">
        {/* оригинальная иллюстрация: ключ от номера на крючке и две ёлочки */}
        <svg viewBox="0 0 160 110" className="mx-auto h-24 w-auto" aria-hidden="true">
          <ellipse cx="80" cy="100" rx="64" ry="7" fill="#efe4d8" />
          {/* левая ёлочка */}
          <rect x="42" y="82" width="8" height="16" rx="1.5" fill="#6b4a36" />
          <path d="M46 14 L61 42 H31 Z" fill="#7d8a5a" />
          <path d="M46 28 L65 60 H27 Z" fill="#6f7c4e" />
          <path d="M46 44 L69 84 H23 Z" fill="#7d8a5a" />
          {/* правая ёлочка */}
          <rect x="120" y="86" width="6" height="12" rx="1.5" fill="#6b4a36" />
          <path d="M123 38 L135 60 H111 Z" fill="#9aa577" />
          <path d="M123 50 L138 74 H108 Z" fill="#8b9868" />
          <path d="M123 62 L141 88 H105 Z" fill="#9aa577" />
          <circle cx="82" cy="12" r="4" fill="#6b4a36" />
          <path d="M82 16 L82 34" stroke="#6b4a36" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="82" cy="44" r="10" fill="none" stroke="#c4622d" strokeWidth="4" />
          <path d="M82 54 L82 88 M82 72 L91 72 M82 81 L89 81" stroke="#c4622d" strokeWidth="4" strokeLinecap="round" fill="none" />
        </svg>

        <AlertDialogHeader className="mt-5 space-y-4 text-center sm:text-center">
          <AlertDialogTitle
            className={`${serif.className} text-center text-3xl font-semibold tracking-tight text-[#2a1d15]`}
          >
            Отменить бронь?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-center">
              <p className="inline-block rounded-full bg-[#f1ece6] px-5 py-2 text-lg font-medium text-[#5a3b28]">
                {roomNumber ? `Комната ${roomNumber}` : 'Бронирование'}
                {bookedBy ? ` · ${bookedBy}` : ''}
              </p>
              <p className="text-lg leading-relaxed text-[#6f625a]">
                Комната освободится, вернуть бронь будет нельзя.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-8 flex-col gap-3 sm:flex-col sm:justify-center sm:space-x-0">
          <AlertDialogCancel
            disabled={isSubmitting}
            className="mt-0 h-14 w-full rounded-full border-0 bg-[#7a5136] text-lg font-medium text-white hover:bg-[#633f2a] hover:text-white"
          >
            Оставить бронь
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            disabled={isSubmitting}
            className="h-14 w-full rounded-full border border-[#e3cdb4] bg-transparent text-lg font-medium text-[#a8431f] hover:bg-[#fde9da]"
          >
            {isSubmitting ? 'Отменяем…' : 'Да, отменить'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
