import { Skeleton } from '@/components/ui/skeleton';

const tone = 'bg-[#efe3d6] dark:bg-white/10';

// Скелетон сетки карточек отелей (повторяет размеры настоящих карточек)
export function HotelCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="mx-auto max-w-[1400px]" aria-busy="true" aria-label="Загрузка">
      <div className="mb-5 flex justify-end gap-2">
        <Skeleton className={`h-12 w-28 rounded-full ${tone}`} />
        <Skeleton className={`h-12 w-36 rounded-full ${tone}`} />
      </div>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex flex-col">
            <Skeleton className={`aspect-[3/2] w-full rounded-2xl ${tone}`} />
            <Skeleton className={`mt-4 h-7 w-3/5 ${tone}`} />
            <Skeleton className={`mt-3 h-5 w-4/5 ${tone}`} />
            <Skeleton className={`mt-3 h-9 w-48 rounded-full ${tone}`} />
            <div className="mt-4 flex gap-3">
              <Skeleton className={`h-12 w-28 rounded-full ${tone}`} />
              <Skeleton className={`h-12 w-28 rounded-full ${tone}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Скелетон списка/таблицы (пользователи, брони, фестивали и т.п.)
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-3" aria-busy="true" aria-label="Загрузка">
      <Skeleton className={`h-12 w-full rounded-full ${tone}`} />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-2xl border border-[#eadfd3] bg-white p-4 dark:border-white/10 dark:bg-card">
          <Skeleton className={`h-12 w-12 shrink-0 rounded-full ${tone}`} />
          <div className="flex-1 space-y-2">
            <Skeleton className={`h-5 w-2/5 ${tone}`} />
            <Skeleton className={`h-4 w-3/5 ${tone}`} />
          </div>
          <Skeleton className={`hidden h-9 w-24 rounded-full sm:block ${tone}`} />
        </div>
      ))}
    </div>
  );
}

// Скелетон страницы одного объекта (отель, пользователь): шапка + блок + план/контент
export function DetailSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-5" aria-busy="true" aria-label="Загрузка">
      <Skeleton className={`h-6 w-28 ${tone}`} />
      <div className="grid gap-6 md:grid-cols-2">
        <Skeleton className={`aspect-[3/2] w-full rounded-2xl ${tone}`} />
        <div className="space-y-3">
          <Skeleton className={`h-9 w-2/3 ${tone}`} />
          <Skeleton className={`h-5 w-1/2 ${tone}`} />
          <Skeleton className={`h-4 w-full ${tone}`} />
          <Skeleton className={`h-4 w-11/12 ${tone}`} />
          <Skeleton className={`h-4 w-4/5 ${tone}`} />
        </div>
      </div>
      <Skeleton className={`h-64 w-full rounded-2xl ${tone}`} />
    </div>
  );
}

// Скелетон всей CMS: боковое меню + шапка + карточки (пока проверяется вход)
export function CmsPageSkeleton() {
  return (
    <div className="flex min-h-screen bg-[#faf8f5]" aria-busy="true" aria-label="Загрузка">
      <aside className="hidden w-64 shrink-0 space-y-3 border-r border-[#eadfd3] bg-white p-4 lg:block">
        <Skeleton className={`mx-auto mb-6 h-14 w-28 ${tone}`} />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className={`h-11 w-full rounded-xl ${tone}`} />
        ))}
      </aside>
      <div className="flex-1">
        <div className="border-b border-[#eadfd3] px-6 py-4">
          <Skeleton className={`h-9 w-40 ${tone}`} />
        </div>
        <div className="px-4 py-6 sm:px-6">
          <HotelCardsSkeleton />
        </div>
      </div>
    </div>
  );
}

// Скелетон страницы бронирования: шаги слева, сводка справа
export function BookingPageSkeleton() {
  return (
    <div className="mx-auto min-h-screen w-full max-w-5xl space-y-6 bg-[#faf8f5] px-4 py-8" aria-busy="true" aria-label="Загрузка">
      <Skeleton className={`h-8 w-56 ${tone}`} />
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Skeleton className={`h-12 w-full rounded-full ${tone}`} />
          <Skeleton className={`h-48 w-full rounded-2xl ${tone}`} />
          <Skeleton className={`h-32 w-full rounded-2xl ${tone}`} />
        </div>
        <Skeleton className={`h-72 w-full rounded-2xl ${tone}`} />
      </div>
    </div>
  );
}

// Скелетон карточки с формой по центру (вход по приглашению, регистрация, завершение профиля)
export function AuthCardSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] px-6" aria-busy="true" aria-label="Загрузка">
      <div className="w-full max-w-sm space-y-4">
        <Skeleton className={`mx-auto h-16 w-40 ${tone}`} />
        <Skeleton className={`mx-auto h-9 w-3/4 ${tone}`} />
        <Skeleton className={`mx-auto h-5 w-2/3 ${tone}`} />
        <Skeleton className={`h-14 w-full rounded-full ${tone}`} />
        <Skeleton className={`h-14 w-full rounded-full ${tone}`} />
        <Skeleton className={`h-14 w-full rounded-full ${tone}`} />
      </div>
    </div>
  );
}

// Скелетон списка карточек отзывов / логов
export function FeedSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-3 py-2" aria-busy="true" aria-label="Загрузка">
      <div className="flex gap-2">
        <Skeleton className={`h-10 w-28 rounded-full ${tone}`} />
        <Skeleton className={`h-10 w-28 rounded-full ${tone}`} />
        <Skeleton className={`h-10 w-28 rounded-full ${tone}`} />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className={`h-20 w-full rounded-2xl ${tone}`} />
      ))}
    </div>
  );
}

// Заглушка плана этажа: показываем, пока не пришла реальная доступность комнат на выбранные даты
export function PlanSkeleton() {
  return (
    <div
      className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-border dark:bg-card"
      aria-busy="true"
      aria-label="Проверяем свободные комнаты"
    >
      <div className="grid h-full grid-cols-3 gap-4 p-6 sm:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className={`h-24 w-full rounded-xl ${tone}`} />
        ))}
      </div>
      <div className="absolute inset-0 flex items-end justify-center pb-6">
        <span className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-medium text-[#6b4a36] shadow dark:bg-card/90">
          Проверяем свободные комнаты…
        </span>
      </div>
    </div>
  );
}
