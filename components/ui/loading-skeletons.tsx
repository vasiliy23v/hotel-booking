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
