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

export function LogoutDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-sm gap-0 rounded-3xl border-0 bg-[#faf8f5] p-7 text-center shadow-2xl sm:rounded-3xl sm:p-9">
        {/* оригинальная иллюстрация: чашка с паром между двумя ёлочками */}
        <svg viewBox="0 0 160 100" className="mx-auto h-20 w-auto" aria-hidden="true">
          <ellipse cx="80" cy="90" rx="62" ry="6" fill="#efe4d8" />
          <rect x="30" y="72" width="7" height="16" rx="1.5" fill="#6b4a36" />
          <path d="M33.5 10 L46 36 H21 Z" fill="#7d8a5a" />
          <path d="M33.5 24 L50 54 H17 Z" fill="#6f7c4e" />
          <path d="M33.5 40 L54 74 H13 Z" fill="#7d8a5a" />
          <rect x="124" y="76" width="6" height="12" rx="1.5" fill="#6b4a36" />
          <path d="M127 32 L138 52 H116 Z" fill="#9aa577" />
          <path d="M127 44 L141 66 H113 Z" fill="#8b9868" />
          <path d="M127 56 L144 78 H110 Z" fill="#9aa577" />
          <path d="M70 52 C64 44 76 40 70 30" fill="none" stroke="#d9a88a" strokeWidth="3" strokeLinecap="round" />
          <path d="M84 52 C78 44 90 40 84 30" fill="none" stroke="#d9a88a" strokeWidth="3" strokeLinecap="round" />
          <path d="M58 58 H98 V70 C98 80 90 86 78 86 C66 86 58 80 58 70 Z" fill="#faf8f5" stroke="#6b4a36" strokeWidth="3" strokeLinejoin="round" />
          <path d="M98 63 C108 63 108 78 98 78" fill="none" stroke="#6b4a36" strokeWidth="3" />
        </svg>

        <AlertDialogHeader className="mt-5 space-y-3 text-center sm:text-center">
          <AlertDialogTitle
            className={`${serif.className} text-center text-3xl font-semibold tracking-tight text-[#2a1d15]`}
          >
            Уже уходите?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center text-lg text-[#6f625a]">
            Будем ждать вас снова.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-7 flex-col gap-3 sm:flex-col sm:justify-center sm:space-x-0">
          <AlertDialogAction
            onClick={onConfirm}
            className="h-14 w-full rounded-full bg-[#7a5136] text-lg font-medium text-white hover:bg-[#633f2a]"
          >
            Выйти
          </AlertDialogAction>
          <AlertDialogCancel className="mt-0 h-14 w-full rounded-full border border-[#e3cdb4] bg-[#f6eee4] text-lg font-medium text-[#6b4a36] hover:bg-[#efe3d3]">
            Остаться
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
