"use client";
/* eslint-disable @next/next/no-img-element */

import { ListSkeleton, PlanSkeleton } from "@/components/ui/loading-skeletons";
import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { LogoutDialog } from "@/components/LogoutDialog";
import {
  Building2,
  Bed,
  Users,
  BarChart3,
  LogOut,
  Plus,
  Edit,
  Trash2,
  LayoutGrid,
  Filter,
  Calendar,
  Euro,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  DollarSign,
  Mail,
  Copy,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Clock,
  KeyRound,
  ArrowRight,
  Phone,
  BookOpen,
  List,
  Eye,
  EyeOff,
  CreditCard,
  MoreVertical,
  Send,
} from "lucide-react";
import { api } from "@/lib/api";
import { getNearestFestivalDates } from "@/lib/festival-dates";
import { isRoomOnPlan, getHotelFloors, isRoomCountable } from "@/lib/room-visibility";
import { DatePicker } from "@/components/ui/date-picker";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type {
  User,
  Room,
  Hotel,
  Stairs,
  Statistics,
  CashMonitoring,
  Invite,
  BookingInfo,
} from "@/types";
import FloorPlan from "@/components/FloorPlan";
import Link from "next/link";
import { SupportLink } from "@/components/SupportLink";
import { BookingFormModal, type BookingFormData, getBookedByAndPhoneFromFormData } from "@/components/booking/BookingFormModal";
import { ConfirmCancelBookingDialog } from "@/components/booking/ConfirmCancelBookingDialog";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/navigation/AppSidebar";
import { MobileNav } from "@/components/navigation/MobileNav";
import { Button } from "@/components/ui/button";

// Вспомогательная функция для проверки прав менеджера или разработчика
const isManagerOrDeveloper = (user: User | null): boolean => {
  return user?.role === "manager" || user?.role === "developer";
};

export default function Dashboard() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  // Состояние будет восстановлено после загрузки данных
  const [selectedHotel, setSelectedHotel] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [dataLoaded, setDataLoaded] = useState(false); // Флаг загрузки данных
  const [isRefreshing, setIsRefreshing] = useState(false); // Тихая перезагрузка без скелетона
  const [error, setError] = useState<string | null>(null); // Состояние ошибки
  const [viewMode, setViewMode] = useState<"plan" | "list">("plan");
  const [selectedFloor, setSelectedFloor] = useState<
    "EG" | "1OG" | "2OG" | "3OG" | "4OG" | "5OG" | "6OG"
  >("EG");
  const [stairs, setStairs] = useState<Stairs[]>([]);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

  // Фильтры и сортировка
  const [filterType, setFilterType] = useState<
    "all" | "FZ" | "DZ" | "EZ" | "MZ" | "App"
  >("all");
  const [filterPriceMin, setFilterPriceMin] = useState(0);
  const [filterPriceMax, setFilterPriceMax] = useState(1000);
  const [filterCapacity, setFilterCapacity] = useState(0);
  const [filterAvailableOnly, setFilterAvailableOnly] = useState(false); // По умолчанию показываем все комнаты
  const [sortBy, setSortBy] = useState<
    "floor" | "number" | "type" | "price" | "capacity" | "status"
  >("floor");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [showFilters, setShowFilters] = useState(false);

  // Фильтр по датам (общий с планом) - сохраняется в localStorage, по умолчанию включен
  const [dateFilterEnabled, setDateFilterEnabled] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("dashboard_dateFilterEnabled");
      // Если значение не сохранено, по умолчанию включаем фильтр
      return saved === null ? true : saved === "true";
    }
    return true; // По умолчанию включен
  });
  const [checkInDate, setCheckInDate] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("dashboard_checkInDate") || "";
    }
    return "";
  });
  const [checkOutDate, setCheckOutDate] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("dashboard_checkOutDate") || "";
    }
    return "";
  });
  const [roomsAvailability, setRoomsAvailability] = useState<
    Record<string, boolean>
  >({});
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [availKey, setAvailKey] = useState('');
  // Свободные комнаты по отелям на выбранные даты (для карточек на экране выбора отеля)
  const [hotelCounts, setHotelCounts] = useState<{ key: string; counts: Record<string, { total: number; free: number }> } | null>(null);
  const [allowedDateRanges, setAllowedDateRanges] = useState<Array<{ startDate: string; endDate: string }>>([]);

  // Состояние для бронирований
  const [bookings, setBookings] = useState<
    (BookingInfo & { roomNumber?: string; hotelName?: string })[]
  >([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [filterBookedBy, setFilterBookedBy] = useState<string>("");
  const [filterRoomNumber, setFilterRoomNumber] = useState<string>("");
  const [filterDateFrom, setFilterDateFrom] = useState<string>("");
  const [filterDateTo, setFilterDateTo] = useState<string>("");
  const [showBookingsFilters, setShowBookingsFilters] = useState(false);
  const [bookingsSortBy, setBookingsSortBy] = useState<
    "checkIn" | "checkOut" | "bookedDate" | "bookedBy" | "roomNumber"
  >("checkIn");
  const [bookingsSortDirection, setBookingsSortDirection] = useState<
    "asc" | "desc"
  >("desc");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [bookingStats, setBookingStats] = useState({
    unconfirmed: 0,
    unpaid: 0,
  });

  // Состояние для активной вкладки в мобильном меню (только для обычных пользователей)
  // При переходе внутри сайта window.location ещё может указывать на прошлую страницу,
  // поэтому вкладку «Бронирования» можно запросить и через sessionStorage.
  const [activeTab, setActiveTab] = useState<"hotels" | "bookings">(() => {
    if (typeof window === "undefined") return "hotels";
    let wantsBookings =
      new URLSearchParams(window.location.search).get("tab") === "bookings";
    try {
      if (sessionStorage.getItem("dashboard_openTab") === "bookings") {
        wantsBookings = true;
      }
    } catch {}
    return wantsBookings ? "bookings" : "hotels";
  });

  useEffect(() => {
    try {
      sessionStorage.removeItem("dashboard_openTab");
    } catch {}
  }, []);

  // Ref для отслеживания предыдущего значения выбранного отеля
  const prevSelectedHotelRef = useRef<string | null>(null);
  const lastAvailKeyRef = useRef('');

  // Автоматически выбираем первый доступный этаж при изменении отеля
  useEffect(() => {
    if (selectedHotel && rooms.length > 0) {
      const hotelRooms = rooms.filter((r) => r.hotelId === selectedHotel);
      if (hotelRooms.length > 0) {
        // Показываем все этажи, на которых есть комнаты
        const floorsSet = new Set(hotelRooms.map((r) => r.floor));
        const allFloorsFromRooms = Array.from(floorsSet) as (
          | "EG"
          | "1OG"
          | "2OG"
          | "3OG"
          | "4OG"
          | "5OG"
          | "6OG"
        )[];

        // Определяем порядок сортировки этажей
        const floorOrder: { [key: string]: number } = {
          EG: 0,
          "1OG": 1,
          "2OG": 2,
          "3OG": 3,
          "4OG": 4,
          "5OG": 5,
          "6OG": 6,
        };

        // Сортируем этажи в правильном порядке (EG первый, если существует)
        const sortedFloors = allFloorsFromRooms.sort((a, b) => {
          // Если один из этажей - EG, он должен быть первым
          if (a === 'EG' && b !== 'EG') return -1;
          if (b === 'EG' && a !== 'EG') return 1;
          
          const orderA = floorOrder[a] ?? 999;
          const orderB = floorOrder[b] ?? 999;
          return orderA - orderB;
        });

        if (sortedFloors.length > 0 && !sortedFloors.includes(selectedFloor)) {
          setSelectedFloor(sortedFloors[0]);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHotel, rooms.length]);

  useEffect(() => {
    const userStr = localStorage.getItem("currentUser");
    if (!userStr) {
      router.push("/");
      return;
    }

    const user = JSON.parse(userStr);

    // Проверяем, заполнен ли телефон (обязателен)
    if (!user.phone) {
      router.push("/complete-profile");
      return;
    }

    // Менеджеры и разработчики работают в CMS
    if (user.role === "manager" || user.role === "developer") {
      router.push("/cms/dashboard");
      return;
    }

    setCurrentUser(user);
    loadData();
    loadBookings(); // Загружаем бронирования при загрузке страницы
    loadBookingStats();

    // Загружаем активные диапазоны дат (только для обычных пользователей)
    const loadDateRanges = async () => {
      if (user.role === 'developer' || user.role === 'manager') {
        // Developer и manager не ограничены диапазонами
        setAllowedDateRanges([]);
        return;
      }
      
      try {
        const ranges = await api.getBookingDateRanges(true);
        const dateRanges = ranges.map((r) => ({
          startDate: r.startDate instanceof Date ? r.startDate.toISOString().split('T')[0] : r.startDate,
          endDate: r.endDate instanceof Date ? r.endDate.toISOString().split('T')[0] : r.endDate,
        }));
        setAllowedDateRanges(dateRanges);

        // Если сохранённые даты уже прошли (или не выбраны) — подставляем даты ближайшего фестиваля,
        // как в админ-панели, чтобы число свободных комнат совпадало
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const savedOut = localStorage.getItem('dashboard_checkOutDate');
        if (!savedOut || savedOut < todayStr) {
          const nearest = getNearestFestivalDates(ranges);
          if (nearest) {
            setCheckInDate(nearest.checkIn);
            setCheckOutDate(nearest.checkOut);
            setDateFilterEnabled(true);
            localStorage.setItem('dashboard_checkInDate', nearest.checkIn);
            localStorage.setItem('dashboard_checkOutDate', nearest.checkOut);
            localStorage.setItem('dashboard_dateFilterEnabled', 'true');
          }
        }
      } catch (error) {
        console.error('Error loading date ranges:', error);
        setAllowedDateRanges([]);
      }
    };
    loadDateRanges();

    // Обновляем статистику каждые 30 секунд
    const interval = setInterval(() => {
      loadBookingStats();
    }, 30000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  // Восстанавливаем даты из localStorage при возврате на страницу (например, после выхода с формы бронирования)
  useEffect(() => {
    const checkAndUpdateDates = () => {
      const savedCheckInDate = localStorage.getItem("dashboard_checkInDate");
      const savedCheckOutDate = localStorage.getItem("dashboard_checkOutDate");
      const savedDateFilterEnabled = localStorage.getItem(
        "dashboard_dateFilterEnabled"
      );

      // Используем функциональное обновление состояния, чтобы избежать зависимости от текущих значений
      setCheckInDate((prev) => {
        if (savedCheckInDate && savedCheckInDate !== prev) {
          return savedCheckInDate;
        }
        return prev;
      });

      setCheckOutDate((prev) => {
        if (savedCheckOutDate && savedCheckOutDate !== prev) {
          return savedCheckOutDate;
        }
        return prev;
      });

      setDateFilterEnabled((prev) => {
        if (savedDateFilterEnabled === "true" && !prev) {
          return true;
        }
        return prev;
      });
    };

    // Проверяем при монтировании компонента
    checkAndUpdateDates();

    // Проверяем при возврате фокуса на окно (возврат с другой страницы)
    const handleFocus = () => {
      checkAndUpdateDates();
    };

    window.addEventListener("focus", handleFocus);
    // Также проверяем периодически (на случай, если событие focus не сработало)
    const interval = setInterval(checkAndUpdateDates, 2000); // Увеличиваем интервал до 2 секунд

    return () => {
      window.removeEventListener("focus", handleFocus);
      clearInterval(interval);
    };
  }, []); // Убираем зависимости, чтобы избежать бесконечного цикла

  // Сохраняем состояние в localStorage при изменении (только после загрузки данных)
  useEffect(() => {
    if (dataLoaded) {
      if (selectedHotel) {
        localStorage.setItem("dashboard_selectedHotel", selectedHotel);
      } else {
        localStorage.removeItem("dashboard_selectedHotel");
      }
    }
  }, [selectedHotel, dataLoaded]);

  useEffect(() => {
    if (dataLoaded) {
      localStorage.setItem("dashboard_viewMode", viewMode);
    }
  }, [viewMode, dataLoaded]);

  useEffect(() => {
    if (dataLoaded) {
      localStorage.setItem("dashboard_selectedFloor", selectedFloor);
    }
  }, [selectedFloor, dataLoaded]);

  useEffect(() => {
    localStorage.setItem("dashboard_viewMode", viewMode);
  }, [viewMode]);

  useEffect(() => {
    localStorage.setItem("dashboard_selectedFloor", selectedFloor);
  }, [selectedFloor]);

  // Сохраняем состояние фильтра по датам в localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(
        "dashboard_dateFilterEnabled",
        String(dateFilterEnabled)
      );
    }
  }, [dateFilterEnabled]);

  useEffect(() => {
    if (typeof window !== "undefined" && dataLoaded) {
      // Сохраняем даты в localStorage только если они заполнены
      // Если даты пустые, не удаляем их из localStorage (сохраняем предыдущие значения)
      if (checkInDate) {
        localStorage.setItem("dashboard_checkInDate", checkInDate);
      }
      // Не удаляем дату из localStorage при очистке, чтобы сохранить предыдущее значение
    }
  }, [checkInDate, dataLoaded]);

  useEffect(() => {
    if (typeof window !== "undefined" && dataLoaded) {
      // Сохраняем даты в localStorage только если они заполнены
      // Если даты пустые, не удаляем их из localStorage (сохраняем предыдущие значения)
      if (checkOutDate) {
        localStorage.setItem("dashboard_checkOutDate", checkOutDate);
      }
      // Не удаляем дату из localStorage при очистке, чтобы сохранить предыдущее значение
    }
  }, [checkOutDate, dataLoaded]);

  // Обновление максимальной цены при загрузке комнат
  useEffect(() => {
    if (rooms.length > 0 && selectedHotel) {
      const hotelRooms = rooms.filter((r) => r.hotelId === selectedHotel);
      const roomsWithPrice = hotelRooms.filter(
        (r) => !r.isCommon && r.price > 0
      );
      if (roomsWithPrice.length > 0) {
        const maxPrice = Math.max(...roomsWithPrice.map((r) => r.price));
        if (maxPrice > 0 && filterPriceMax === 1000) {
          setFilterPriceMax(maxPrice);
        }
      }
    }
  }, [rooms, selectedHotel, filterPriceMax]);

  // Перезагрузка данных при смене отеля
  useEffect(() => {
    // Пропускаем первоначальную загрузку и пустые значения
    if (!dataLoaded) {
      prevSelectedHotelRef.current = selectedHotel;
      return;
    }

    // Проверяем, действительно ли изменился отель
    if (prevSelectedHotelRef.current !== selectedHotel && selectedHotel) {
      console.log("Hotel changed, reloading data for:", selectedHotel);
      loadData(true); // Тихая перезагрузка без скелетона
      loadBookings();
    }

    // Обновляем предыдущее значение
    prevSelectedHotelRef.current = selectedHotel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHotel, dataLoaded]);

  const loadData = async (silent = false) => {
    try {
      // При тихой перезагрузке не показываем скелетон
      if (silent) {
        setIsRefreshing(true);
      } else {
        setLoading(true);
      }

      const [hotelsData, roomsData, stairsData] = await Promise.all([
        api.getHotels(),
        api.getRooms(),
        api.getStairs(),
      ]);

      setHotels(hotelsData);
      setRooms(roomsData);
      setStairs(stairsData || []);

      // Восстанавливаем состояние из localStorage только после загрузки данных
      if (!dataLoaded) {
        // Восстанавливаем все состояния синхронно в одном батче
        const savedViewMode = localStorage.getItem("dashboard_viewMode");
        const savedFloor = localStorage.getItem("dashboard_selectedFloor");
        const savedHotel = localStorage.getItem("dashboard_selectedHotel");
        const savedDateFilterEnabled = localStorage.getItem(
          "dashboard_dateFilterEnabled"
        );
        const savedCheckInDate = localStorage.getItem("dashboard_checkInDate");
        const savedCheckOutDate = localStorage.getItem(
          "dashboard_checkOutDate"
        );

        // Применяем все изменения состояния одновременно
        if (savedViewMode === "plan" || savedViewMode === "list") {
          setViewMode(savedViewMode);
        }
        // Проверяем, что сохраненный этаж валидный (EG или формат XOG, где X - число)
        if (savedFloor && (savedFloor === "EG" || /^\d+OG$/.test(savedFloor))) {
          setSelectedFloor(
            savedFloor as "EG" | "1OG" | "2OG" | "3OG" | "4OG" | "5OG" | "6OG"
          );
        }
        // Гость сначала попадает на список всех отелей — сохранённый отель не восстанавливаем
        if (savedHotel) {
          localStorage.removeItem("dashboard_selectedHotel");
        }
        // Восстанавливаем фильтр по датам
        // Если есть сохраненные даты, включаем фильтр автоматически
        if (savedCheckInDate || savedCheckOutDate) {
          setDateFilterEnabled(true);
          if (savedCheckInDate) {
            setCheckInDate(savedCheckInDate);
          }
          if (savedCheckOutDate) {
            setCheckOutDate(savedCheckOutDate);
          }
        } else if (savedDateFilterEnabled === "true") {
          // Если фильтр был включен, но дат нет - оставляем включенным
          setDateFilterEnabled(true);
        }
      } else {
        // Проверяем, что выбранный отель все еще существует (при обновлении данных)
        if (selectedHotel && !hotelsData.find((h) => h.id === selectedHotel)) {
          // Если отель был удален, сбрасываем выбор
          setSelectedHotel("");
          localStorage.removeItem("dashboard_selectedHotel");
        }
      }

      // Устанавливаем флаг только при успешной загрузке
      setDataLoaded(true);
      setError(null); // Очищаем ошибку при успешной загрузке
    } catch (error) {
      console.error("Error loading data:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Ошибка при загрузке данных";
      setError(errorMessage);
      // Не устанавливаем dataLoaded при ошибке, чтобы показать экран загрузки
      // и пользователь мог увидеть, что что-то пошло не так
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  const loadBookings = async () => {
    try {
      setBookingsLoading(true);
      const [bookingsData, roomsData, hotelsData] = await Promise.all([
        api.getBookings(),
        api.getRooms(),
        api.getHotels(),
      ]);

      // Обогащаем бронирования информацией о комнатах и отелях
      const enrichedBookings = bookingsData.map((booking) => {
        const room = roomsData.find((r: Room) => r.id === booking.roomId);
        const hotel = hotelsData.find((h: Hotel) => h.id === room?.hotelId);
        const convertDate = (date: Date | string | null | undefined): string | undefined => {
          if (!date) return undefined;
          if (date instanceof Date) return date.toISOString();
          return date;
        };
        return {
          ...booking,
          bookedDate: convertDate(booking.bookedDate) || '',
          checkIn: convertDate(booking.checkIn) || '',
          checkOut: convertDate(booking.checkOut) || '',
          createdAt: convertDate(booking.createdAt),
          updatedAt: convertDate(booking.updatedAt),
          confirmedDate: convertDate(booking.confirmedDate),
          paymentDate: convertDate(booking.paymentDate),
          email: booking.email ?? undefined,
          notes: booking.notes ?? undefined,
          amount: booking.amount ?? undefined,
          confirmedBy: booking.confirmedBy ?? undefined,
          paidBy: booking.paidBy ?? undefined,
          roomNumber: room?.number || "N/A",
          hotelName: hotel?.name || "N/A",
        } as BookingInfo & { roomNumber?: string; hotelName?: string };
      });

      setBookings(enrichedBookings);
    } catch (error) {
      console.error("Error loading bookings:", error);
      setBookings([]);
    } finally {
      setBookingsLoading(false);
    }
  };

  const loadBookingStats = async () => {
    try {
      const stats = await api.getBookingStats();
      setBookingStats(stats);
    } catch (error) {
      console.error("Error loading booking stats:", error);
    }
  };

  // Проверка доступности комнат по датам (общий фильтр с планом)
  useEffect(() => {
    if (!dateFilterEnabled || !checkInDate || !checkOutDate) {
      setRoomsAvailability({});
      setLoadingAvailability(false);
      return;
    }

    // Проверяем, что обе даты валидны
    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);

    // Если дата выезда раньше или равна дате заезда - это ошибка
    if (checkOut <= checkIn) {
      setRoomsAvailability({});
      setLoadingAvailability(false);
      return;
    }

    const availKeyNow = `${selectedHotel}|${checkInDate}|${checkOutDate}`;
    // Даты или отель сменились — старые данные о доступности больше не актуальны:
    // сбрасываем их сразу, чтобы план и счётчики не показывали прошлый результат
    if (lastAvailKeyRef.current !== availKeyNow) {
      lastAvailKeyRef.current = availKeyNow;
      setRoomsAvailability({});
    }

    let cancelled = false;

    const checkAvailability = async () => {
      const hotelRoomsList = rooms.filter((r) => r.hotelId === selectedHotel);
      const nonCommonRooms = hotelRoomsList.filter((r) => !r.isCommon);
      if (nonCommonRooms.length === 0) {
        setRoomsAvailability({});
        setLoadingAvailability(false);
        return;
      }

      setLoadingAvailability(true);
      try {
        const roomIds = nonCommonRooms.map((r) => r.id);
        const availability = await api.checkRoomsAvailability(
          roomIds,
          checkInDate,
          checkOutDate
        );
        if (cancelled) return; // пришёл ответ на уже устаревший запрос
        setRoomsAvailability(availability);
        setAvailKey(availKeyNow);
      } catch (error) {
        console.error("Error checking rooms availability:", error);
        if (cancelled) return;
        setRoomsAvailability({});
        // Ошибку помечаем отдельно, чтобы не выдавать «все комнаты свободны» за результат
        setAvailKey(`ERR|${availKeyNow}`);
      } finally {
        if (!cancelled) setLoadingAvailability(false);
      }
    };

    // Небольшая задержка для debounce при быстром изменении дат
    const timeoutId = setTimeout(() => {
      checkAvailability();
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [dateFilterEnabled, checkInDate, checkOutDate, rooms, selectedHotel]);

  // Свободные комнаты по каждому отелю на те же даты, что и на плане (иначе число на карточке не сходится с бейджами этажей)
  useEffect(() => {
    const valid = dateFilterEnabled && !!checkInDate && !!checkOutDate && checkOutDate > checkInDate;
    const key = valid ? `${checkInDate}|${checkOutDate}` : 'festival';
    let cancelled = false;
    const t = setTimeout(() => {
      api
        .getHotelRoomCounts(valid ? checkInDate : undefined, valid ? checkOutDate : undefined)
        .then((res) => { if (!cancelled) setHotelCounts({ key, counts: res.counts }); })
        .catch(() => { if (!cancelled) setHotelCounts(null); });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [dateFilterEnabled, checkInDate, checkOutDate]);

  const handleLogout = () => {
    setShowLogoutDialog(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem("currentUser");
    router.push("/");
  };

  const handleDeleteRoom = async (id: string) => {
    if (!confirm("Вы уверены, что хотите удалить эту комнату?")) return;

    try {
      await api.deleteRoom(id);
      setRooms(rooms.filter((r) => r.id !== id));
    } catch {
      alert("Ошибка при удалении комнаты");
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!confirm("Вы уверены, что хотите отменить бронирование?")) return;

    try {
      await api.deleteBooking(bookingId);
      // Перезагружаем данные для обновления списка бронирований
      await loadData(true);
    } catch (error) {
      console.error("Error canceling booking:", error);
      alert("Ошибка при отмене бронирования");
    }
  };

  const handleSaveRoom = async (
    roomData: Partial<Room> & {
      number: string;
      hotelId: string;
      type: Room["type"];
      floor: Room["floor"];
    }
  ) => {
    try {
      if (editingRoom) {
        const updateData = { 
          ...roomData, 
          name: roomData.name ?? undefined,
          width: roomData.width ?? undefined,
          height: roomData.height ?? undefined,
          description: roomData.description ?? undefined,
        };
        await api.updateRoom(editingRoom.id, updateData);
        setRooms(
          rooms.map((r) =>
            r.id === editingRoom.id ? { ...r, ...roomData } : r
          )
        );
      } else {
        const createData = { 
          number: roomData.number,
          hotelId: roomData.hotelId,
          type: roomData.type,
          floor: roomData.floor,
          capacity: roomData.capacity || '',
          maxCapacity: roomData.maxCapacity || 0,
          beds: roomData.beds || [],
          price: roomData.price || 0,
          name: roomData.name ?? undefined,
          width: roomData.width ?? undefined,
          height: roomData.height ?? undefined,
          description: roomData.description ?? undefined,
          position: roomData.position,
          isCommon: roomData.isCommon,
          zIndex: roomData.zIndex,
          hasShower: roomData.hasShower,
          hasToilet: roomData.hasToilet,
          pricePerPerson: roomData.pricePerPerson,
          textVertical: roomData.textVertical,
        };
        const newRoom = await api.createRoom(createData);
        setRooms([...rooms, newRoom]);
      }
      setShowRoomModal(false);
      setEditingRoom(null);
    } catch {
      alert("Ошибка при сохранении комнаты");
    }
  };

  const handleRoomUpdate = async (updatedRoom: Room) => {
    try {
      const updateData = {
        ...updatedRoom,
        name: updatedRoom.name ?? undefined,
        width: updatedRoom.width ?? undefined,
        height: updatedRoom.height ?? undefined,
        description: updatedRoom.description ?? undefined,
      };
      await api.updateRoom(updatedRoom.id, updateData);
      setRooms((prevRooms) =>
        prevRooms.map((r) => (r.id === updatedRoom.id ? updatedRoom : r))
      );
    } catch (error) {
      console.error("Error updating room:", error);
    }
  };

  const handleRoomCreate = async (newRoom: Room) => {
    try {
      const createData = {
        number: newRoom.number,
        hotelId: newRoom.hotelId,
        type: newRoom.type,
        floor: newRoom.floor,
        capacity: newRoom.capacity || '',
        maxCapacity: newRoom.maxCapacity || 0,
        beds: newRoom.beds || [],
        price: newRoom.price || 0,
        name: newRoom.name ?? undefined,
        width: newRoom.width ?? undefined,
        height: newRoom.height ?? undefined,
        description: newRoom.description ?? undefined,
        position: newRoom.position,
        isCommon: newRoom.isCommon,
        zIndex: newRoom.zIndex,
        hasShower: newRoom.hasShower,
        hasToilet: newRoom.hasToilet,
        pricePerPerson: newRoom.pricePerPerson,
        textVertical: newRoom.textVertical,
      };
      const created = await api.createRoom(createData);
      setRooms((prevRooms) => [...prevRooms, created]);
    } catch (error) {
      console.error("Error creating room:", error);
    }
  };

  const handleStairsUpdate = async (updatedStairs: Stairs[]) => {
    try {
      // Обновляем все ступени
      for (const stair of updatedStairs) {
        const stairData = {
          ...stair,
          targetFloor: stair.targetFloor ?? undefined,
        };
        const existing = stairs.find((s) => s.id === stair.id);
        if (existing) {
          await api.updateStairs(stair.id, stairData);
        } else {
          await api.createStairs(stairData);
        }
      }

      // Удаляем ступени, которых нет в обновленном списке
      const currentIds = updatedStairs.map((s) => s.id);
      const toDelete = stairs.filter((s) => !currentIds.includes(s.id));
      for (const stair of toDelete) {
        await api.deleteStairs(stair.id);
      }

      setStairs(updatedStairs);
    } catch (error) {
      console.error("Error updating stairs:", error);
    }
  };

  const handleRoomClick = (room: Room) => {
    if (room.isCommon) return;

    // Все пользователи могут бронировать любую комнату
    // Проверка доступности по датам будет происходить в форме бронирования
    // Передаем даты из фильтра в URL, если они установлены
    const params = new URLSearchParams();
    if (dateFilterEnabled && checkInDate && checkOutDate) {
      params.set("checkIn", checkInDate);
      params.set("checkOut", checkOutDate);
    }
    const queryString = params.toString();
    router.push(`/booking/${room.id}${queryString ? `?${queryString}` : ""}`);
  };

  // Показываем индикатор загрузки, пока пользователь не загружен или данные не получены
  if (!currentUser || loading || !dataLoaded) {
    // Если есть ошибка - показываем сообщение об ошибке
    if (error) {
      return (
        <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-background">
          <div className="text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <div className="text-lg text-gray-900 dark:text-foreground mb-4">
              Ошибка загрузки данных
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-4">{error}</div>
            <button
              onClick={() => {
                setError(null);
                setLoading(true);
                loadData();
              }}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
            >
              Попробовать снова
            </button>
          </div>
        </div>
      );
    }

    // Скелетон загрузки
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-background flex">
        {/* Skeleton Sidebar - только для десктопа */}
        <aside className="hidden lg:block w-64 bg-white dark:bg-card border-r border-gray-200 dark:border-border h-screen">
          <div className="h-full flex flex-col">
            {/* Sidebar Header */}
            <div className="p-4 border-b border-gray-200 dark:border-border">
              <div className="h-6 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
            </div>
            {/* Navigation skeleton */}
            <nav className="flex-1 p-4 space-y-2">
              <div className="h-3 w-16 bg-gray-100 dark:bg-gray-800 rounded mb-3"></div>
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-10 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse"
                ></div>
              ))}
              <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse mt-4"></div>
            </nav>
          </div>
        </aside>

        {/* Skeleton Main Content */}
        <main className="flex-1 p-4 lg:p-6">
          {/* Header skeleton */}
          <div className="flex items-center justify-between mb-6">
            <div className="h-8 w-48 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
            <div className="h-10 w-10 bg-gray-200 dark:bg-gray-700 rounded-full animate-pulse"></div>
          </div>

          {/* Cards skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white dark:bg-card rounded-xl p-5 border border-gray-100 dark:border-border"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse"></div>
                  <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
                </div>
                <div className="h-6 w-16 bg-gray-100 dark:bg-gray-800 rounded animate-pulse"></div>
              </div>
            ))}
          </div>

          {/* Rooms grid skeleton */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div
                key={i}
                className="bg-white dark:bg-card rounded-xl p-4 border border-gray-100 dark:border-border"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="h-4 w-12 bg-gray-200 dark:bg-gray-700 rounded animate-pulse mb-3"></div>
                <div className="h-3 w-16 bg-gray-100 dark:bg-gray-800 rounded animate-pulse mb-2"></div>
                <div className="h-5 w-14 bg-gray-100 dark:bg-gray-800 rounded animate-pulse"></div>
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  const hotelRooms = rooms.filter((r) => r.hotelId === selectedHotel);
  const currentHotel = hotels.find((h) => h.id === selectedHotel);
  const availableRooms = hotelRooms.filter(
    (r) => !r.booking && !r.isCommon && isRoomOnPlan(r)
  ).length;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const myBookingsCount = rooms.filter(
    (r) => r.booking?.bookedBy === currentUser.name
  ).length;

  // Числа на вкладках показываем только когда данные загружены (без «прыжков»)
  const filterActive =
    dateFilterEnabled && !!checkInDate && !!checkOutDate && checkOutDate > checkInDate;
  const countsFailed = filterActive && availKey === `ERR|${selectedHotel}|${checkInDate}|${checkOutDate}`;
  const countsReady =
    !loading &&
    (!filterActive || availKey === `${selectedHotel}|${checkInDate}|${checkOutDate}`);

  // Свободные комнаты по этажам (для бейджей на вкладках этажей)
  const freeByFloor: Record<string, number> = {};
  for (const r of hotelRooms) {
    if (r.isCommon || !isRoomOnPlan(r)) continue;
    const free =
      dateFilterEnabled && checkInDate && checkOutDate
        ? roomsAvailability[r.id] !== false
        : !r.booking;
    if (free) freeByFloor[r.floor] = (freeByFloor[r.floor] || 0) + 1;
  }

  // Определяем доступные этажи для отеля
  // Показываем ВСЕ этажи на основе hotel.floors и hasEGFloor, даже если на них еще нет комнат
  const getAvailableFloors: (
    | "EG"
    | "1OG"
    | "2OG"
    | "3OG"
    | "4OG"
    | "5OG"
    | "6OG"
  )[] = (() => {
    if (!selectedHotel || !currentHotel) {
      return ["EG", "1OG", "2OG", "3OG"];
    }

    const hasEG = currentHotel.hasEGFloor !== false;
    const totalFloors = currentHotel.floors || 3;

    // Генерируем все этажи на основе hotel.floors и hasEGFloor
    if (hasEG) {
      // С EG: EG, 1OG, 2OG, ... до totalFloors (EG считается первым этажом)
      const floors: ("EG" | "1OG" | "2OG" | "3OG" | "4OG" | "5OG" | "6OG")[] = [
        "EG",
      ];
      for (let i = 1; i < totalFloors; i++) {
        floors.push(`${i}OG` as "1OG" | "2OG" | "3OG" | "4OG" | "5OG" | "6OG");
      }
      return floors;
    } else {
      // Без EG: 1OG, 2OG, 3OG, ... до totalFloors (1OG считается первым этажом)
      const floors: ("EG" | "1OG" | "2OG" | "3OG" | "4OG" | "5OG" | "6OG")[] =
        [];
      for (let i = 1; i <= totalFloors; i++) {
        floors.push(`${i}OG` as "1OG" | "2OG" | "3OG" | "4OG" | "5OG" | "6OG");
      }
      return floors;
    }
  })();

  // Вычисляем минимальную цену для каждого отеля
  const getHotelMinPrice = (hotelId: string): number => {
    // Учитываем только видимые комнаты с указанной ценой: комната с ценой 0 («цена не указана»)
    // иначе обнуляла бы «от € …» у всего отеля
    const hotel = hotels.find((h) => h.id === hotelId);
    const floorList = hotel ? getHotelFloors(hotel) : [];
    const prices = rooms
      .filter(
        (r) => r.hotelId === hotelId && isRoomCountable(r, floorList) && Number(r.price) > 0
      )
      .map((r) => Number(r.price));
    if (prices.length === 0) return 0;
    return Math.min(...prices);
  };

  // Обработка сортировки по клику на заголовок
  const handleSort = (
    column: "floor" | "number" | "type" | "price" | "capacity" | "status"
  ) => {
    if (sortBy === column) {
      // Если кликнули на тот же столбец - меняем направление
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      // Если кликнули на другой столбец - устанавливаем его и направление по умолчанию
      setSortBy(column);
      setSortDirection("asc");
    }
  };

  // Фильтрация и сортировка комнат для таблицы
  const filteredAndSortedRooms = hotelRooms
    .filter((room) => {
      if (room.isCommon) return false;

      // Для гостя показываем комнаты, где есть свободные даты или свои бронирования
      if (currentUser.role === "guest") {
        const activeBookings =
          room.bookings || (room.booking ? [room.booking] : []);
        const hasMyBooking = activeBookings.some(
          (b) => b.bookedBy === currentUser.name
        );
        const hasOtherBookings = activeBookings.some(
          (b) => b.bookedBy !== currentUser.name
        );

        // Если есть чужие бронирования и нет своих - скрываем (но можно забронировать на другие даты)
        // Показываем комнату, если нет бронирований или есть свое бронирование
        // Или если фильтр по датам показывает, что комната доступна
        if (dateFilterEnabled && checkInDate && checkOutDate) {
          // При фильтре по датам показываем только доступные
          const isAvailable = roomsAvailability[room.id];
          if (isAvailable === false && !hasMyBooking) return false;
        } else if (
          hasOtherBookings &&
          !hasMyBooking &&
          activeBookings.length > 0
        ) {
          // Без фильтра - показываем только если есть свое бронирование или комната свободна
          // Но на самом деле можно показывать все комнаты, так как можно бронировать на другие даты
        }
      }

      // Фильтр по датам (общий с планом) - показываем только доступные комнаты
      if (dateFilterEnabled && checkInDate && checkOutDate) {
        const isAvailable = roomsAvailability[room.id];
        if (isAvailable === false) return false; // Скрываем недоступные комнаты
      }

      // Фильтр "только свободные" - комната считается свободной, если нет активных бронирований
      if (filterAvailableOnly) {
        const activeBookings =
          room.bookings || (room.booking ? [room.booking] : []);
        if (activeBookings.length > 0) return false;
      }
      // Остальные фильтры (применяются только если установлены)
      if (filterType !== "all" && room.type !== filterType) return false;
      if (filterPriceMin > 0 && room.price < filterPriceMin) return false;
      if (filterPriceMax < 1000 && room.price > filterPriceMax) return false;
      if (filterCapacity > 0 && room.maxCapacity < filterCapacity) return false;
      return true;
    })
    .sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case "floor":
          const floorOrder: { [key: string]: number } = {
            EG: 0,
            "1OG": 1,
            "2OG": 2,
            "3OG": 3,
            "4OG": 4,
            "5OG": 5,
            "6OG": 6,
          };
          comparison = (floorOrder[a.floor] || 0) - (floorOrder[b.floor] || 0);
          break;
        case "number":
          comparison = a.number.localeCompare(b.number);
          break;
        case "type":
          comparison = a.type.localeCompare(b.type);
          break;
        case "price":
          comparison = a.price - b.price;
          break;
        case "capacity":
          comparison = a.maxCapacity - b.maxCapacity;
          break;
        case "status":
          const aStatus = a.booking ? 1 : 0;
          const bStatus = b.booking ? 1 : 0;
          comparison = aStatus - bStatus;
          break;
        default:
          return 0;
      }

      return sortDirection === "asc" ? comparison : -comparison;
    });

  // Вычисление максимальной цены для сброса
  const getMaxPrice = () => {
    if (hotelRooms.length === 0) return 1000;
    const roomsWithPrice = hotelRooms.filter((r) => !r.isCommon && r.price > 0);
    if (roomsWithPrice.length === 0) return 1000;
    const maxPrice = Math.max(...roomsWithPrice.map((r) => r.price));
    return Math.ceil(maxPrice / 10) * 10; // Округляем до десятков
  };

  // Функция сброса фильтров
  const resetFilters = () => {
    setFilterType("all");
    setFilterPriceMin(0);
    setFilterPriceMax(getMaxPrice());
    setFilterCapacity(0);
    setFilterAvailableOnly(false);
    // При сбросе фильтра по датам - очищаем даты, но фильтр остается включенным (за весь период)
    // dateFilterEnabled остается true, но даты очищаются
    setCheckInDate("");
    setCheckOutDate("");
    setSortBy("floor");
    setSortDirection("asc");
  };

  // Проверка, применены ли фильтры
  const maxPrice = getMaxPrice();
  const hasActiveFilters =
    filterType !== "all" ||
    filterPriceMin > 0 ||
    filterPriceMax < maxPrice ||
    filterCapacity > 0 ||
    filterAvailableOnly ||
    dateFilterEnabled ||
    sortBy !== "floor" ||
    sortDirection !== "asc";

  const floorRooms = hotelRooms.filter((r) => r.floor === selectedFloor);

  return (
    <SidebarProvider className="min-h-screen bg-gray-50 dark:bg-background flex">
      {/* Sidebar */}
      {(currentUser.role === "guest" || isManagerOrDeveloper(currentUser)) && (
        <AppSidebar
          currentUser={currentUser}
          hotels={hotels}
          selectedHotel={selectedHotel}
          activeTab={activeTab}
          onHotelSelect={setSelectedHotel}
          onTabChange={(tab) => setActiveTab(tab as "hotels" | "bookings")}
          onLogout={handleLogout}
          onLoadBookings={loadBookings}
        />
      )}

      {/* Main Content */}
      <SidebarInset className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[#faf8f5]/95 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link
              href="/"
              prefetch={false}
              className="flex min-w-0 items-center gap-3 transition-opacity hover:opacity-80"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand-hotel-v2.png" alt="" className="h-12 w-auto shrink-0 sm:h-11" />
              <span className="sr-only truncate text-xl font-semibold tracking-tight text-[#2a1d15] sm:not-sr-only sm:text-2xl">
                Hotel Drei Bären
              </span>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3">
              {selectedHotel && (
                <div className="hidden items-center gap-2 rounded-full bg-[#e8f3e6] px-4 py-2 text-base text-[#2f6b3a] sm:flex">
                  Свободно
                  <span className="text-lg font-semibold">{availableRooms}</span>
                </div>
              )}

              <div className="hidden items-center gap-3 rounded-full bg-[#f1e4d6] py-1.5 pl-1.5 pr-4 lg:flex">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#6b4a36] text-base font-semibold text-white">
                  {currentUser.name?.charAt(0).toUpperCase()}
                </span>
                <span className="text-base font-medium text-[#5a3b28]">{currentUser.name}</span>
              </div>

              {currentUser.role === "guest" && (
                <SupportLink className="flex h-12 items-center gap-2 rounded-full border border-[#e3d5c6] bg-white px-3 text-base font-medium text-[#5a3b28] transition-colors hover:bg-[#f6ede2] md:px-4" />
              )}

              {isManagerOrDeveloper(currentUser) && (
                <Link
                  href="/cms/dashboard"
                  className="flex h-12 items-center gap-2 rounded-full bg-[#6b4a36] px-5 text-base font-semibold text-white transition-colors hover:bg-[#5a3b28]"
                  title="CMS - Управление"
                >
                  <Building2 className="h-5 w-5" />
                  <span className="hidden sm:inline">Управление</span>
                </Link>
              )}

              <button
                onClick={handleLogout}
                title="Выйти"
                className="flex h-12 items-center gap-2 rounded-full border border-[#e3d5c6] bg-white px-4 text-base font-medium text-[#5a3b28] transition-colors hover:bg-[#f6ede2]"
              >
                <LogOut className="h-5 w-5" />
                <span className="hidden md:inline">Выйти</span>
              </button>
            </div>
          </div>
        </header>

        {/* Выбранный отель */}
        {selectedHotel && currentHotel && (
          <div className="bg-[#faf8f5]">
            <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-5 sm:px-6">
              <button
                onClick={() => setSelectedHotel("")}
                className="flex h-12 shrink-0 items-center gap-2 rounded-full border border-[#e3d5c6] bg-white px-5 text-lg font-semibold text-[#5a3b28] transition-colors hover:bg-[#f6ede2]"
              >
                <ArrowLeft className="h-5 w-5" />
                <span className="hidden sm:inline">Все отели</span>
              </button>
              <div className={`min-w-0 transition-opacity ${isRefreshing ? "opacity-60" : ""}`}>
                <h1 className="truncate text-2xl font-semibold tracking-tight text-[#2a1d15] sm:text-3xl">
                  {currentHotel.name}
                </h1>
                <p className="truncate text-lg text-[#6f5a4c]">{currentHotel.address}</p>
              </div>
            </div>
          </div>
        )}

        {/* Общие компоненты навигации (только если выбран отель) */}
        {selectedHotel && (
          <div className="bg-[#faf8f5]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-4 space-y-3">
              {/* Выбор этажа (для обоих режимов) */}
              {currentHotel && getAvailableFloors.length > 0 && (
                <div className="flex gap-3 overflow-x-auto scrollbar-hide pt-2 pr-2">
                  {getAvailableFloors.map((floor) => (
                    <button
                      key={floor}
                      onClick={() => setSelectedFloor(floor)}
                      className={`relative h-12 min-w-14 shrink-0 whitespace-nowrap rounded-full px-5 text-lg font-semibold transition-colors ${
                        selectedFloor === floor
                          ? "bg-[#6b4a36] text-white"
                          : "border border-[#e3d5c6] bg-white text-[#5a3b28] hover:bg-[#f6ede2]"
                      }`}
                    >
                      {floor}
                      <span
                        className={`absolute -right-1.5 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm font-bold leading-none text-white shadow ${
                          !countsReady ? "bg-[#d8cabd]" : (freeByFloor[floor] || 0) > 0 ? "bg-[#2f8a3a]" : "bg-[#b9a79a]"
                        }`}
                        title="Свободных комнат на этаже"
                      >
                        {countsReady ? (freeByFloor[floor] || 0) : countsFailed ? "–" : (
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {dateFilterEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-base font-medium text-[#6f5a4c] mb-1.5 flex items-center gap-2">
                      Дата заезда
                      {loadingAvailability && checkInDate && checkOutDate && (
                        <div className="w-3 h-3 border-2 border-gray-400 dark:border-gray-500 border-t-transparent rounded-full animate-spin"></div>
                      )}
                    </label>
                    <DatePicker
                      date={checkInDate ? new Date(checkInDate) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          const newCheckInDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
                          setCheckInDate(newCheckInDate);

                          // Если дата выезда раньше новой даты заезда - сбрасываем дату выезда
                          if (
                            newCheckInDate &&
                            checkOutDate &&
                            newCheckInDate > checkOutDate
                          ) {
                            setCheckOutDate("");
                          }
                          // Если даты одинаковые - автоматически добавляем +1 день к дате выезда
                          else if (
                            newCheckInDate &&
                            checkOutDate &&
                            newCheckInDate === checkOutDate
                          ) {
                            const nextDay = new Date(date);
                            nextDay.setDate(nextDay.getDate() + 1);
                            setCheckOutDate(`${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(2, '0')}-${String(nextDay.getDate()).padStart(2, '0')}`);
                          }
                        } else {
                          setCheckInDate("");
                        }
                      }}
                      placeholder="Выберите дату заезда"
                      minDate={new Date()}
                      allowedDateRanges={currentUser && (currentUser.role === 'developer' || currentUser.role === 'manager') ? undefined : allowedDateRanges}
                      className="w-full text-base"
                    />
                  </div>

                  <div>
                    <label className="block text-base font-medium text-[#6f5a4c] mb-1.5">
                      Дата выезда
                    </label>
                    <DatePicker
                      date={checkOutDate ? new Date(checkOutDate) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          const newCheckOutDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
                          if (
                            newCheckOutDate &&
                            checkInDate &&
                            newCheckOutDate === checkInDate
                          ) {
                            // Если даты одинаковые - автоматически добавляем +1 день
                            const nextDay = new Date(date);
                            nextDay.setDate(nextDay.getDate() + 1);
                            setCheckOutDate(`${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(2, '0')}-${String(nextDay.getDate()).padStart(2, '0')}`);
                          } else {
                            setCheckOutDate(newCheckOutDate);
                          }
                        } else {
                          setCheckOutDate("");
                        }
                      }}
                      placeholder="Выберите дату выезда"
                      minDate={checkInDate ? new Date(new Date(checkInDate).getTime() + 86400000) : new Date()}
                      allowedDateRanges={currentUser && (currentUser.role === 'developer' || currentUser.role === 'manager') ? undefined : allowedDateRanges}
                      className="w-full text-base"
                    />
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* Content */}
        <main className="flex-1 px-3 sm:px-4 py-4 sm:py-6 lg:py-8 overflow-y-auto">
          {/* Бронирования и отели - показываем в зависимости от активной вкладки, когда отель не выбран */}
          {!selectedHotel &&
            (() => {
              // Для обычных пользователей используем активную вкладку, для менеджеров показываем все
              const showBookings =
                currentUser.role === "guest" ? activeTab === "bookings" : true;
              const showHotels =
                currentUser.role === "guest" ? activeTab === "hotels" : true;

              return (
                <div className="space-y-6">
                  {/* Мои бронирования - показываем в зависимости от вкладки */}
                  {showBookings && (
                    <BookingsView
                      currentUser={currentUser}
                      bookings={bookings}
                      bookingsLoading={bookingsLoading}
                      rooms={rooms}
                      hotels={hotels}
                      filterBookedBy={filterBookedBy}
                      setFilterBookedBy={setFilterBookedBy}
                      filterRoomNumber={filterRoomNumber}
                      setFilterRoomNumber={setFilterRoomNumber}
                      filterDateFrom={filterDateFrom}
                      setFilterDateFrom={setFilterDateFrom}
                      filterDateTo={filterDateTo}
                      setFilterDateTo={setFilterDateTo}
                      showBookingsFilters={showBookingsFilters}
                      setShowBookingsFilters={setShowBookingsFilters}
                      bookingsSortBy={bookingsSortBy}
                      setBookingsSortBy={setBookingsSortBy}
                      bookingsSortDirection={bookingsSortDirection}
                      setBookingsSortDirection={setBookingsSortDirection}
                      onCancelBooking={async (bookingId: string) => {
                        try {
                          await api.deleteBooking(bookingId);
                          await loadBookings();
                        } catch (error) {
                          console.error("Error canceling booking:", error);
                          alert("Ошибка при отмене бронирования");
                        }
                      }}
                      onUpdateBooking={async () => {
                        await loadBookings();
                      }}
                    />
                  )}

                  {/* Карточки отелей для выбора - показываем в зависимости от вкладки */}
                  {showHotels && hotels.length > 0 && (
                    <div className="mx-auto max-w-7xl space-y-8">
                      <div>
                        <h1 className="text-3xl font-semibold tracking-tight text-[#2a1d15] sm:text-4xl">
                          Выберите отель
                        </h1>
                        <p className="mt-2 text-lg text-[#6f5a4c]">
                          Где вы хотите остановиться?
                        </p>
                      </div>
                      <div className="grid grid-cols-1 items-stretch gap-8 md:grid-cols-2 xl:grid-cols-3">
                        {hotels.map((hotel) => {
                          const minPrice = getHotelMinPrice(hotel.id);
                          const hotelFloorList = getHotelFloors(hotel);
                          const hotelRoomsCount = rooms.filter(
                            (r) => r.hotelId === hotel.id && isRoomCountable(r, hotelFloorList)
                          ).length;
                          const countsKey =
                            dateFilterEnabled && checkInDate && checkOutDate && checkOutDate > checkInDate
                              ? `${checkInDate}|${checkOutDate}`
                              : 'festival';
                          // null — данные ещё грузятся (число не показываем, чтобы оно не «прыгало»)
                          const availableCount =
                            hotelCounts && hotelCounts.key === countsKey
                              ? (hotelCounts.counts[hotel.id]?.free ?? 0)
                              : null;

                          return (
                            <div
                              key={hotel.id}
                              onClick={() => setSelectedHotel(hotel.id)}
                              className="group flex h-full cursor-pointer flex-col"
                            >
                              <div className="aspect-[3/2] w-full overflow-hidden rounded-2xl bg-[#f1e4d6]">
                                {hotel.image ? (
                                  <img
                                    src={typeof hotel.image === 'string' ? hotel.image : ''}
                                    alt={hotel.name}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center">
                                    <Building2 className="h-14 w-14 text-[#c9b4a0]" />
                                  </div>
                                )}
                              </div>

                              <div className="mt-4 min-w-0">
                                <h3 className="text-2xl font-semibold text-[#2a1d15]">
                                  {hotel.name}
                                </h3>
                                <p className="mt-1 text-lg text-[#6f5a4c]">
                                  {hotel.address}
                                </p>
                              </div>

                              <div className="mt-2 flex items-baseline justify-between gap-3">
                                <p className="text-lg text-[#4a3a30]">
                                  {hotelRoomsCount}{" "}
                                  {hotelRoomsCount === 1 ? "номер" : hotelRoomsCount < 5 ? "номера" : "номеров"}
                                  {availableCount === null ? (
                                    <span className="ml-2 inline-block h-4 w-20 animate-pulse rounded bg-[#efe3d6] align-middle" />
                                  ) : (
                                    availableCount > 0 && (
                                      <span className="font-semibold text-[#2f6b3a]">
                                        {" · "}свободно {availableCount}
                                      </span>
                                    )
                                  )}
                                </p>
                                {minPrice > 0 && (
                                  <p className="shrink-0 whitespace-nowrap text-right text-lg text-[#8a7566]">
                                    <span className="font-semibold text-[#2a1d15]">от € {minPrice}</span> за ночь
                                  </p>
                                )}
                              </div>

                              <div className="mt-auto pt-4">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedHotel(hotel.id);
                                  }}
                                  className="h-14 w-full rounded-full bg-[#6b4a36] text-lg font-semibold text-white transition-colors hover:bg-[#5a3b28]"
                                >
                                  Выбрать
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

          {viewMode === "plan" && selectedHotel && (
            <div className="space-y-6">
              {/* План этажа */}
              <div>
                {filterActive && !countsReady && !countsFailed ? (
                  <PlanSkeleton />
                ) : (
                <FloorPlan
                  rooms={floorRooms}
                  floor={selectedFloor}
                  onRoomClick={handleRoomClick}
                  onRoomUpdate={
                    isManagerOrDeveloper(currentUser)
                      ? handleRoomUpdate
                      : undefined
                  }
                  onRoomCreate={
                    isManagerOrDeveloper(currentUser)
                      ? handleRoomCreate
                      : undefined
                  }
                  onCancelBooking={(bookingId) =>
                    handleCancelBooking(bookingId)
                  }
                  currentUser={currentUser.name}
                  isManager={isManagerOrDeveloper(currentUser)}
                  stairs={stairs.filter(
                    (s: Stairs) => s.hotelId === selectedHotel
                  )}
                  onStairsUpdate={
                    isManagerOrDeveloper(currentUser)
                      ? handleStairsUpdate
                      : undefined
                  }
                  hotelId={selectedHotel}
                  dateFilterEnabled={dateFilterEnabled}
                  checkInDate={checkInDate}
                  checkOutDate={checkOutDate}
                  loadingAvailability={loadingAvailability}
                  roomsAvailability={roomsAvailability}
                />
                )}
              </div>

              {/* Список комнат с фильтрами - только для менеджеров и разработчиков */}
              {isManagerOrDeveloper(currentUser) && (
                <div className="bg-white dark:bg-card rounded-lg border border-gray-200 dark:border-border p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4">
                    <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-foreground">
                      Комнаты этажа {selectedFloor}
                    </h2>

                    {isManagerOrDeveloper(currentUser) && (
                      <div className="flex gap-2 w-full sm:w-auto">
                        <button
                          onClick={() => setShowFilters(!showFilters)}
                          className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 ${
                            showFilters
                              ? "bg-gray-900 dark:bg-gray-700 text-white"
                              : "bg-white dark:bg-card text-gray-700 dark:text-foreground border border-gray-200 dark:border-border hover:bg-gray-50 dark:hover:bg-gray-800"
                          }`}
                        >
                          <Filter className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Фильтры</span>
                        </button>

                        <select
                          value={sortBy}
                          onChange={(e) =>
                            setSortBy(
                              e.target.value as "price" | "capacity" | "number"
                            )
                          }
                          className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border border-gray-200 bg-white text-gray-700 focus:outline-none focus:border-gray-900"
                        >
                          <option value="number">По номеру</option>
                          <option value="price">По цене</option>
                          <option value="capacity">По вместимости</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Панель фильтров */}
                  {showFilters && (
                    <div className="mb-4 p-3 sm:p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-200 dark:border-border">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                            Тип
                          </label>
                          <select
                            value={filterType}
                            onChange={(e) =>
                              setFilterType(
                                e.target.value as
                                  | "all"
                                  | "FZ"
                                  | "DZ"
                                  | "EZ"
                                  | "MZ"
                                  | "App"
                              )
                            }
                            className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                          >
                            <option value="all">Все</option>
                            <option value="FZ">FZ</option>
                            <option value="DZ">DZ</option>
                            <option value="EZ">EZ</option>
                            <option value="MZ">MZ</option>
                            <option value="App">App</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                            Цена от
                          </label>
                          <input
                            type="number"
                            value={filterPriceMin}
                            onChange={(e) =>
                              setFilterPriceMin(Number(e.target.value))
                            }
                            className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                            min="0"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                            Цена до
                          </label>
                          <input
                            type="number"
                            value={filterPriceMax}
                            onChange={(e) =>
                              setFilterPriceMax(Number(e.target.value))
                            }
                            className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                            min="0"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                            Вместимость мин.
                          </label>
                          <input
                            type="number"
                            value={filterCapacity}
                            onChange={(e) =>
                              setFilterCapacity(Number(e.target.value))
                            }
                            className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                            min="0"
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="availableOnly"
                          checked={filterAvailableOnly}
                          onChange={(e) =>
                            setFilterAvailableOnly(e.target.checked)
                          }
                          className="w-4 h-4 text-gray-700 border-gray-300 rounded focus:ring-gray-500"
                        />
                        <label
                          htmlFor="availableOnly"
                          className="text-xs sm:text-sm text-gray-700 cursor-pointer font-semibold"
                        >
                          Только свободные комнаты
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Список комнат */}
                  <div className="space-y-2">
                    {filterActive && !countsReady && !countsFailed ? (
                      <ListSkeleton rows={4} />
                    ) : filteredAndSortedRooms.filter(
                      (r) => r.floor === selectedFloor
                    ).length === 0 ? (
                      <div className="text-center py-8 text-gray-500 text-sm">
                        Комнаты не найдены
                      </div>
                    ) : (
                      filteredAndSortedRooms
                        .filter((r) => r.floor === selectedFloor)
                        .map((room) => (
                          <div
                            key={room.id}
                            className={`flex items-center justify-between p-3 sm:p-4 rounded-lg border transition-colors ${
                              (room.bookings && room.bookings.length > 0) ||
                              room.booking
                                ? (
                                    room.bookings ||
                                    (room.booking ? [room.booking] : [])
                                  ).some((b) => b.bookedBy === currentUser.name)
                                  ? "bg-emerald-50 border-emerald-200"
                                  : "bg-gray-50 border-gray-200"
                                : "bg-white border-gray-200 hover:border-gray-300"
                            }`}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 sm:gap-3">
                                <div className="text-lg sm:text-xl font-bold text-gray-900">
                                  {room.number}
                                </div>
                                {room.name && (
                                  <div className="text-sm font-semibold text-gray-700 truncate">
                                    {room.name}
                                  </div>
                                )}
                                <div className="text-xs text-gray-500">
                                  {room.type}
                                </div>
                              </div>
                              <div className="flex items-center gap-3 sm:gap-4 mt-1.5 text-xs sm:text-sm light:text-gray-600 dark:text-gray-600">
                                <span className="flex items-center gap-1">
                                  <Users className="w-3 h-3" />
                                  {room.capacity}
                                </span>
                                {!room.isCommon && room.price > 0 && (
                                  <span className="font-semibold text-gray-700">
                                    {room.price}€
                                    {room.pricePerPerson ? " p.P." : ""}/ночь
                                  </span>
                                )}
                              </div>
                              {room.bookings && room.bookings.length > 0 && (
                                <div className="mt-1.5 space-y-1">
                                  {room.bookings
                                    .slice(0, 2)
                                    .map((booking, idx) => (
                                      <div
                                        key={booking.id || idx}
                                        className="text-xs text-gray-500"
                                      >
                                        {booking.bookedBy} ·{" "}
                                        {new Date(
                                          booking.checkIn
                                        ).toLocaleDateString()}{" "}
                                        -{" "}
                                        {new Date(
                                          booking.checkOut
                                        ).toLocaleDateString()}
                                      </div>
                                    ))}
                                  {room.bookings.length > 2 && (
                                    <div className="text-xs text-gray-400">
                                      +{room.bookings.length - 2} еще
                                    </div>
                                  )}
                                </div>
                              )}
                              {!room.bookings && room.booking && (
                                <div className="mt-1.5 text-xs text-gray-500">
                                  {room.booking.bookedBy} ·{" "}
                                  {new Date(
                                    room.booking.checkIn
                                  ).toLocaleDateString()}{" "}
                                  -{" "}
                                  {new Date(
                                    room.booking.checkOut
                                  ).toLocaleDateString()}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 ml-4">
                              {!room.isCommon && (
                                <Link
                                  href={`/booking/${room.id}`}
                                  prefetch={false}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap"
                                >
                                  Забронировать
                                </Link>
                              )}
                              {/* Кнопка отмены бронирования теперь в FloorPlan, так как нужен bookingId */}
                              {isManagerOrDeveloper(currentUser) && (
                                <>
                                  <button
                                    onClick={() => {
                                      setEditingRoom(room);
                                      setShowRoomModal(true);
                                    }}
                                    className="p-1.5 light:text-gray-600 dark:text-gray-600 hover:text-gray-900"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteRoom(room.id)}
                                    className="p-1.5 text-red-500 hover:text-red-700"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Таблица всех комнат отеля - показывается только в режиме списка */}
          {viewMode === "list" && selectedHotel && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-card rounded-lg border border-gray-200 dark:border-border p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4">
                  <div>
                    {currentHotel && (
                      <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-1">
                        {currentHotel?.name}
                      </h2>
                    )}
                    <p className="text-sm light:text-gray-600 dark:text-gray-600">
                      {currentUser.role === "guest"
                        ? "Доступные комнаты"
                        : filterAvailableOnly
                        ? "Свободные комнаты"
                        : "Все комнаты отеля"}
                    </p>
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto flex-wrap">
                    {isManagerOrDeveloper(currentUser) && (
                      <>
                        <button
                          onClick={() => {
                            setEditingRoom(null);
                            setShowRoomModal(true);
                          }}
                          className="px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5"
                        >
                          <Plus className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Добавить</span>
                        </button>

                        {hasActiveFilters && (
                          <button
                            onClick={resetFilters}
                            className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 bg-white dark:bg-card text-gray-700 dark:text-foreground border border-gray-200 dark:border-border hover:bg-gray-50 dark:hover:bg-gray-800"
                            title="Сбросить фильтры"
                          >
                            <X className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Сбросить</span>
                          </button>
                        )}

                        <button
                          onClick={() => setShowFilters(!showFilters)}
                          className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 ${
                            showFilters
                              ? "bg-gray-900 dark:bg-gray-700 text-white"
                              : "bg-white dark:bg-card text-gray-700 dark:text-foreground border border-gray-200 dark:border-border hover:bg-gray-50 dark:hover:bg-gray-800"
                          }`}
                        >
                          <Filter className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Фильтры</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Панель фильтров (только для менеджера) */}
                {showFilters && isManagerOrDeveloper(currentUser) && (
                  <div className="mb-4 p-3 sm:p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-200 dark:border-border">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Тип
                        </label>
                        <select
                          value={filterType}
                          onChange={(e) =>
                            setFilterType(
                              e.target.value as
                                | "all"
                                | "FZ"
                                | "DZ"
                                | "EZ"
                                | "MZ"
                                | "App"
                            )
                          }
                          className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                        >
                          <option value="all">Все</option>
                          <option value="FZ">FZ</option>
                          <option value="DZ">DZ</option>
                          <option value="EZ">EZ</option>
                          <option value="MZ">MZ</option>
                          <option value="App">App</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Цена от
                        </label>
                        <input
                          type="number"
                          value={filterPriceMin}
                          onChange={(e) =>
                            setFilterPriceMin(Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                          min="0"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Цена до
                        </label>
                        <input
                          type="number"
                          value={filterPriceMax}
                          onChange={(e) =>
                            setFilterPriceMax(Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                          min="0"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Вместимость мин.
                        </label>
                        <input
                          type="number"
                          value={filterCapacity}
                          onChange={(e) =>
                            setFilterCapacity(Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                          min="0"
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="availableOnlyRooms"
                        checked={filterAvailableOnly}
                        onChange={(e) =>
                          setFilterAvailableOnly(e.target.checked)
                        }
                        className="w-4 h-4 text-gray-700 border-gray-300 rounded focus:ring-gray-500"
                      />
                      <label
                        htmlFor="availableOnlyRooms"
                        className="text-xs sm:text-sm text-gray-700 cursor-pointer font-semibold"
                      >
                        Только свободные комнаты
                      </label>
                    </div>
                  </div>
                )}

                {/* Таблица комнат */}
                <div className="overflow-x-auto">
                  {filteredAndSortedRooms.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 text-sm">
                      Комнаты не найдены
                      {isManagerOrDeveloper(currentUser) && (
                        <button
                          onClick={() => {
                            setEditingRoom(null);
                            setShowRoomModal(true);
                          }}
                          className="block mt-4 mx-auto bg-gray-900 hover:bg-gray-800 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                        >
                          Добавить первую комнату
                        </button>
                      )}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gray-50 hover:bg-transparent border-b border-gray-200">
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("number")}
                          >
                            <div className="flex items-center gap-1">
                              Номер
                              {sortBy === "number" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "number" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("floor")}
                          >
                            <div className="flex items-center gap-1">
                              Этаж
                              {sortBy === "floor" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "floor" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("type")}
                          >
                            <div className="flex items-center gap-1">
                              Тип
                              {sortBy === "type" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "type" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("capacity")}
                          >
                            <div className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              Вместимость
                              {sortBy === "capacity" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "capacity" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("price")}
                          >
                            <div className="flex items-center gap-1">
                              Цена
                              {sortBy === "price" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "price" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("status")}
                          >
                            <div className="flex items-center gap-1">
                              Статус
                              {sortBy === "status" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "status" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          {(isManagerOrDeveloper(currentUser) ||
                            filteredAndSortedRooms.some(
                              (r) =>
                                !r.isCommon &&
                                (!r.booking ||
                                  r.booking.bookedBy === currentUser?.name)
                            )) && (
                            <TableHead className="text-xs font-semibold text-gray-700">
                              Действия
                            </TableHead>
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAndSortedRooms.map((room) => (
                          <TableRow
                            key={room.id}
                            className={`${
                              room.booking
                                ? room.booking.bookedBy === currentUser?.name
                                  ? "bg-blue-50/50 hover:bg-blue-50"
                                  : "bg-gray-50/50 hover:bg-gray-50"
                                : ""
                            }`}
                          >
                            <TableCell className="py-2.5">
                              <div className="font-semibold text-gray-900 dark:text-foreground">
                                {room.number}
                              </div>
                              {room.name && (
                                <div className="text-xs light:text-gray-600 dark:text-gray-600 mt-0.5">
                                  {room.name}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="py-2.5 text-sm text-gray-700">
                              {room.floor}
                            </TableCell>
                            <TableCell className="py-2.5 text-sm text-gray-700">
                              {room.type}
                            </TableCell>
                            <TableCell className="py-2.5 text-sm text-gray-700">
                              {room.capacity}
                            </TableCell>
                            <TableCell className="py-2.5 text-sm font-semibold text-gray-700">
                              {!room.isCommon && room.price > 0
                                ? `${room.price}€${
                                    room.pricePerPerson ? " p.P." : ""
                                  }`
                                : "-"}
                            </TableCell>
                            <TableCell className="py-2.5">
                              {room.booking ? (
                                <div className="text-xs">
                                  {isManagerOrDeveloper(currentUser) && (
                                    <div className="font-semibold text-gray-700">
                                      {room.booking.bookedBy}
                                    </div>
                                  )}
                                  <div className="text-gray-500">
                                    {new Date(
                                      room.booking.checkIn
                                    ).toLocaleDateString("ru-RU")}{" "}
                                    -{" "}
                                    {new Date(
                                      room.booking.checkOut
                                    ).toLocaleDateString("ru-RU")}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-xs text-green-600 font-semibold">
                                  Свободна
                                </span>
                              )}
                            </TableCell>
                            {(isManagerOrDeveloper(currentUser) ||
                              (!room.isCommon &&
                                (!room.booking ||
                                  room.booking.bookedBy ===
                                    currentUser?.name))) && (
                              <TableCell className="py-2.5">
                                <div className="flex items-center gap-2">
                                  {!room.booking && !room.isCommon && (
                                    <Link
                                      href={`/booking/${room.id}`}
                                      prefetch={false}
                                      className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold whitespace-nowrap"
                                    >
                                      Забронировать
                                    </Link>
                                  )}
                                  {room.booking &&
                                    (room.booking.bookedBy ===
                                      currentUser?.name ||
                                      isManagerOrDeveloper(currentUser)) && (
                                      <button
                                        onClick={() =>
                                          handleCancelBooking(room.id)
                                        }
                                        className="px-2 py-1 bg-pink-900 hover:bg-pink-950 text-white rounded text-xs font-semibold whitespace-nowrap"
                                        title="Отменить бронирование"
                                      >
                                        Отменить
                                      </button>
                                    )}
                                  {isManagerOrDeveloper(currentUser) && (
                                    <>
                                      <button
                                        onClick={() => {
                                          setEditingRoom(room);
                                          setShowRoomModal(true);
                                        }}
                                        className="p-1 light:text-gray-600 dark:text-gray-600 hover:text-gray-900"
                                        title="Редактировать"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() =>
                                          handleDeleteRoom(room.id)
                                        }
                                        className="p-1 text-red-500 hover:text-red-700"
                                        title="Удалить"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Режим списка - показываем только таблицу всех комнат (дубликат удален) */}
          {false && viewMode === "list" && selectedHotel && (
            <div className="space-y-6">
              {/* Таблица всех комнат отеля */}
              <div className="bg-white dark:bg-card rounded-lg border border-gray-200 dark:border-border p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4">
                  <div>
                    {currentHotel && (
                      <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-1">
                        {currentHotel?.name}
                      </h2>
                    )}
                    <p className="text-sm light:text-gray-600 dark:text-gray-600">
                      {currentUser?.role === "guest"
                        ? "Доступные комнаты"
                        : filterAvailableOnly
                        ? "Свободные комнаты"
                        : "Все комнаты отеля"}
                    </p>
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto flex-wrap">
                    {isManagerOrDeveloper(currentUser) && (
                      <>
                        <button
                          onClick={() => {
                            setEditingRoom(null);
                            setShowRoomModal(true);
                          }}
                          className="px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5"
                        >
                          <Plus className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Добавить</span>
                        </button>

                        {hasActiveFilters && (
                          <button
                            onClick={resetFilters}
                            className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 bg-white dark:bg-card text-gray-700 dark:text-foreground border border-gray-200 dark:border-border hover:bg-gray-50 dark:hover:bg-gray-800"
                            title="Сбросить фильтры"
                          >
                            <X className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Сбросить</span>
                          </button>
                        )}

                        <button
                          onClick={() => setShowFilters(!showFilters)}
                          className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 ${
                            showFilters
                              ? "bg-gray-900 dark:bg-gray-700 text-white"
                              : "bg-white dark:bg-card text-gray-700 dark:text-foreground border border-gray-200 dark:border-border hover:bg-gray-50 dark:hover:bg-gray-800"
                          }`}
                        >
                          <Filter className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span className="hidden sm:inline">Фильтры</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Панель фильтров (только для менеджера) */}
                {showFilters && isManagerOrDeveloper(currentUser) && (
                  <div className="mb-4 p-3 sm:p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-200 dark:border-border">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Тип
                        </label>
                        <select
                          value={filterType}
                          onChange={(e) =>
                            setFilterType(
                              e.target.value as
                                | "all"
                                | "FZ"
                                | "DZ"
                                | "EZ"
                                | "MZ"
                                | "App"
                            )
                          }
                          className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                        >
                          <option value="all">Все</option>
                          <option value="FZ">FZ</option>
                          <option value="DZ">DZ</option>
                          <option value="EZ">EZ</option>
                          <option value="MZ">MZ</option>
                          <option value="App">App</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Цена от
                        </label>
                        <input
                          type="number"
                          value={filterPriceMin}
                          onChange={(e) =>
                            setFilterPriceMin(Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                          min="0"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Цена до
                        </label>
                        <input
                          type="number"
                          value={filterPriceMax}
                          onChange={(e) =>
                            setFilterPriceMax(Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                          min="0"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Вместимость мин.
                        </label>
                        <input
                          type="number"
                          value={filterCapacity}
                          onChange={(e) =>
                            setFilterCapacity(Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                          min="0"
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="availableOnlyRoomsList"
                        checked={filterAvailableOnly}
                        onChange={(e) =>
                          setFilterAvailableOnly(e.target.checked)
                        }
                        className="w-4 h-4 text-gray-700 border-gray-300 rounded focus:ring-gray-500"
                      />
                      <label
                        htmlFor="availableOnlyRoomsList"
                        className="text-xs sm:text-sm text-gray-700 cursor-pointer font-semibold"
                      >
                        Только свободные комнаты
                      </label>
                    </div>
                  </div>
                )}

                {/* Таблица комнат */}
                <div className="overflow-x-auto">
                  {filteredAndSortedRooms.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 text-sm">
                      Комнаты не найдены
                      {isManagerOrDeveloper(currentUser) && (
                        <button
                          onClick={() => {
                            setEditingRoom(null);
                            setShowRoomModal(true);
                          }}
                          className="block mt-4 mx-auto bg-gray-900 hover:bg-gray-800 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                        >
                          Добавить первую комнату
                        </button>
                      )}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gray-50 hover:bg-transparent border-b border-gray-200">
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("number")}
                          >
                            <div className="flex items-center gap-1">
                              Номер
                              {sortBy === "number" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "number" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("floor")}
                          >
                            <div className="flex items-center gap-1">
                              Этаж
                              {sortBy === "floor" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "floor" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("type")}
                          >
                            <div className="flex items-center gap-1">
                              Тип
                              {sortBy === "type" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "type" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("capacity")}
                          >
                            <div className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              Вместимость
                              {sortBy === "capacity" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "capacity" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("price")}
                          >
                            <div className="flex items-center gap-1">
                              Цена
                              {sortBy === "price" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "price" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          <TableHead
                            className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => handleSort("status")}
                          >
                            <div className="flex items-center gap-1">
                              Статус
                              {sortBy === "status" &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp className="w-3 h-3" />
                                ) : (
                                  <ArrowDown className="w-3 h-3" />
                                ))}
                              {sortBy !== "status" && (
                                <ArrowUpDown className="w-3 h-3 text-gray-400" />
                              )}
                            </div>
                          </TableHead>
                          {(isManagerOrDeveloper(currentUser) ||
                            filteredAndSortedRooms.some(
                              (r) =>
                                !r.isCommon &&
                                (!r.booking ||
                                  r.booking.bookedBy === currentUser?.name)
                            )) && (
                            <TableHead className="text-xs font-semibold text-gray-700">
                              Действия
                            </TableHead>
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAndSortedRooms.map((room) => (
                          <TableRow
                            key={room.id}
                            className={`${
                              room.booking
                                ? room.booking.bookedBy === currentUser?.name
                                  ? "bg-blue-50/50 hover:bg-blue-50"
                                  : "bg-gray-50/50 hover:bg-gray-50"
                                : ""
                            }`}
                          >
                            <TableCell className="py-2.5">
                              <div className="font-semibold text-gray-900 dark:text-foreground">
                                {room.number}
                              </div>
                              {room.name && (
                                <div className="text-xs light:text-gray-600 dark:text-gray-600 mt-0.5">
                                  {room.name}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="py-2.5 text-sm text-gray-700">
                              {room.floor}
                            </TableCell>
                            <TableCell className="py-2.5 text-sm text-gray-700">
                              {room.type}
                            </TableCell>
                            <TableCell className="py-2.5 text-sm text-gray-700">
                              {room.capacity}
                            </TableCell>
                            <TableCell className="py-2.5 text-sm font-semibold text-gray-700">
                              {!room.isCommon && room.price > 0
                                ? `${room.price}€${
                                    room.pricePerPerson ? " p.P." : ""
                                  }`
                                : "-"}
                            </TableCell>
                            <TableCell className="py-2.5">
                              {room.booking ? (
                                <div className="text-xs">
                                  {isManagerOrDeveloper(currentUser) && (
                                    <div className="font-semibold text-gray-700">
                                      {room.booking.bookedBy}
                                    </div>
                                  )}
                                  <div className="text-gray-500">
                                    {new Date(
                                      room.booking.checkIn
                                    ).toLocaleDateString("ru-RU")}{" "}
                                    -{" "}
                                    {new Date(
                                      room.booking.checkOut
                                    ).toLocaleDateString("ru-RU")}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-xs text-green-600 font-semibold">
                                  Свободна
                                </span>
                              )}
                            </TableCell>
                            {(isManagerOrDeveloper(currentUser) ||
                              (!room.isCommon &&
                                (!room.booking ||
                                  room.booking.bookedBy ===
                                    currentUser?.name))) && (
                              <TableCell className="py-2.5">
                                <div className="flex items-center gap-2">
                                  {!room.booking && !room.isCommon && (
                                    <Link
                                      href={`/booking/${room.id}`}
                                      prefetch={false}
                                      className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold whitespace-nowrap"
                                    >
                                      Забронировать
                                    </Link>
                                  )}
                                  {room.booking &&
                                    (room.booking.bookedBy ===
                                      currentUser?.name ||
                                      isManagerOrDeveloper(currentUser)) && (
                                      <button
                                        onClick={() =>
                                          handleCancelBooking(room.id)
                                        }
                                        className="px-2 py-1 bg-pink-900 hover:bg-pink-950 text-white rounded text-xs font-semibold whitespace-nowrap"
                                        title="Отменить бронирование"
                                      >
                                        Отменить
                                      </button>
                                    )}
                                  {isManagerOrDeveloper(currentUser) && (
                                    <>
                                      <button
                                        onClick={() => {
                                          setEditingRoom(room);
                                          setShowRoomModal(true);
                                        }}
                                        className="p-1 light:text-gray-600 dark:text-gray-600 hover:text-gray-900"
                                        title="Редактировать"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() =>
                                          handleDeleteRoom(room.id)
                                        }
                                        className="p-1 text-red-500 hover:text-red-700"
                                        title="Удалить"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Бронирования вынесены в отдельную страницу /bookings */}
        </main>

        {/* Room Modal */}
        {showRoomModal && (
          <RoomModal
            room={editingRoom}
            hotels={hotels}
            rooms={rooms}
            onSave={handleSaveRoom}
            onClose={() => {
              setShowRoomModal(false);
              setEditingRoom(null);
            }}
          />
        )}

          {/* Bottom Navigation Menu для мобильных устройств (только для гостей) */}
          {currentUser.role === "guest" && (
            <MobileNav
              items={[
                {
                  id: "hotels",
                  label: "Отели",
                  icon: Building2,
                  onClick: () => {
                    setSelectedHotel("");
                    setActiveTab("hotels");
                  },
                },
                {
                  id: "bookings",
                  label: "Бронирования",
                  icon: BookOpen,
                  onClick: () => {
                    setSelectedHotel("");
                    setActiveTab("bookings");
                  },
                },
                // {
                //   id: "feedback",
                //   label: "Обратная связь",
                //   icon: MessageSquare,
                //   onClick: () => setShowFeedbackForm(true),
                // },
                // {
                //   id: "logout",
                //   label: "Выйти",
                //   icon: LogOut,
                //   onClick: handleLogout,
                // },
              ]}
              activeId={!selectedHotel && activeTab ? activeTab : "hotels"}
            />
          )}

          {/* Диалог подтверждения выхода */}
          <LogoutDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog} onConfirm={() => { setShowLogoutDialog(false); confirmLogout(); }} />

          {/* Футер с контактами разработчика */}
          {currentUser.role === "guest" && (
            <footer className="hidden lg:block border-t border-gray-200 dark:border-border bg-white dark:bg-background px-4 py-3">
              <div className="flex items-center justify-center gap-4 text-xs text-gray-600 dark:text-muted-foreground">
                <span>Связаться с разработчиком:</span>
                <a
                  href="mailto:shevchuk.develop@gmail.com"
                  className="flex items-center gap-1 hover:text-gray-900 dark:hover:text-foreground transition-colors"
                  title="Email"
                >
                  <Mail className="w-3 h-3" />
                </a>
                <a
                  href="https://t.me/vasiliy_shef"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 hover:text-gray-900 dark:hover:text-foreground transition-colors"
                  title="Telegram"
                >
                  <Send className="w-3 h-3" />
                </a>
              </div>
            </footer>
          )}
      </SidebarInset>
    </SidebarProvider>
  );
}

// Компоненты модальных окон
interface RoomModalProps {
  room: Room | null;
  hotels: Hotel[];
  rooms: Room[];
  onSave: (
    roomData: Partial<Room> & {
      number: string;
      hotelId: string;
      type: Room["type"];
      floor: Room["floor"];
    }
  ) => void;
  onClose: () => void;
}

function RoomModal({ room, hotels, rooms, onSave, onClose }: RoomModalProps) {
  // Определяем доступные этажи для выбранного отеля на основе настройки hasEGFloor
  // Если hasEGFloor = true - показываем EG, 1OG, 2OG (EG - первый этаж)
  // Если hasEGFloor = false - показываем 1OG, 2OG, 3OG (1OG становится первым этажом)
  const getAvailableFloorsForHotel = (
    hotelId: string
  ): ("EG" | "1OG" | "2OG" | "3OG")[] => {
    const hotel = hotels.find((h) => h.id === hotelId);
    const hotelRooms = rooms.filter((r) => r.hotelId === hotelId);

    // Используем настройку отеля hasEGFloor, если она есть
    const hasEG = hotel?.hasEGFloor !== false;

    if (hasEG) {
      // Если есть EG, возвращаем EG, 1OG, 2OG
      if (hotelRooms.length > 0) {
        const floorsSet = new Set(hotelRooms.map((r) => r.floor));
        const floorOptions: ("EG" | "1OG" | "2OG")[] = ["EG", "1OG", "2OG"];
        const available = floorOptions.filter((f): f is "EG" | "1OG" | "2OG" =>
          floorsSet.has(f)
        );
        return available.length > 0 ? available : ["EG", "1OG", "2OG"];
      }
      return ["EG", "1OG", "2OG"];
    } else {
      // Если нет EG, возвращаем 1OG, 2OG, 3OG
      if (hotelRooms.length > 0) {
        const floorsSet = new Set(hotelRooms.map((r) => r.floor));
        const floorOptions: ("1OG" | "2OG" | "3OG")[] = ["1OG", "2OG", "3OG"];
        const available = floorOptions.filter((f): f is "1OG" | "2OG" | "3OG" =>
          floorsSet.has(f)
        );
        return available.length > 0 ? available : ["1OG", "2OG", "3OG"];
      }
      return ["1OG", "2OG", "3OG"];
    }
  };

  // Функция для нормализации кроватей в читаемый формат
  const normalizeBeds = (beds: string[] | undefined): string => {
    if (!beds || beds.length === 0) return '';
    
    // Стандартные типы кроватей (короткие коды)
    const standardBedTypes = ['DB', 'HB', 'EB', 'QB', 'KB', 'SB', 'TB', 'FB', 'DZ', 'EZ', 'MZ', 'FZ'];
    
    // Объединяем все элементы массива в одну строку для обработки
    const allBeds = beds.join(', ');
    
    // Разбиваем по запятым
    const bedItems = allBeds.split(',').map(b => b.trim()).filter(b => b);
    
    const result: string[] = [];
    const bedCounts: Record<string, number> = {};
    
    bedItems.forEach(item => {
      if (!item) return;
      
      // Проверяем формат "число-тип" (например, "2-HB" или "1-Sofa")
      const matchWithCount = item.match(/^(\d+)[-](.+)$/);
      if (matchWithCount) {
        const count = parseInt(matchWithCount[1]);
        const type = matchWithCount[2].trim();
        
        // Если это стандартный тип кровати - группируем
        if (standardBedTypes.includes(type.toUpperCase())) {
          const upperType = type.toUpperCase();
          bedCounts[upperType] = (bedCounts[upperType] || 0) + count;
        } else {
          // Если это описание (не стандартный тип) - добавляем без числа
          result.push(type);
        }
      } else {
        // Проверяем, является ли это стандартным типом без количества
        if (standardBedTypes.includes(item.toUpperCase())) {
          const upperType = item.toUpperCase();
          bedCounts[upperType] = (bedCounts[upperType] || 0) + 1;
        } else {
          // Это описание - добавляем как есть
          result.push(item);
        }
      }
    });
    
    // Форматируем сгруппированные стандартные типы кроватей
    const formattedBeds = Object.entries(bedCounts)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([type, count]) => `${count}-${type}`);
    
    // Объединяем стандартные типы и описания
    return [...formattedBeds, ...result].join(', ');
  };

  const [formData, setFormData] = useState({
    number: room?.number || "",
    name: room?.name || "",
    type: room?.type || "DZ",
    capacity: room?.capacity || "2 чел.",
    maxCapacity: room?.maxCapacity || 2,
    beds: normalizeBeds(room?.beds),
    floor:
      room?.floor ||
      (() => {
        const hotelId = room?.hotelId || hotels[0]?.id || "";
        const availableFloors = getAvailableFloorsForHotel(hotelId);
        return availableFloors.length > 0 ? availableFloors[0] : "1OG";
      })(),
    price: room?.price || 0,
    hotelId: room?.hotelId || hotels[0]?.id || "",
    description: room?.description || "",
    isCommon: room?.isCommon || false,
    pricePerPerson: room?.pricePerPerson || false,
    textVertical: room?.textVertical || false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const bedsArray = formData.beds
      .split(",")
      .map((b: string) => b.trim())
      .filter((b: string) => b);

    onSave({
      ...formData,
      beds: bedsArray,
      position: room?.position || { x: 0, y: 0 },
      width: room?.width || 120,
      height: room?.height || 100,
      textVertical: formData.type === "COMMON" ? formData.textVertical : false,
    });
  };

  return (
    <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-3 sm:p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <h2 className="text-xl sm:text-2xl font-bold mb-3 sm:mb-4">
            {room ? "Редактировать комнату" : "Создать комнату"}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
            <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Номер комнаты *
                </label>
                <input
                  type="text"
                  value={formData.number}
                  onChange={(e) =>
                    setFormData({ ...formData, number: e.target.value })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-gray-700 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Отель *
                </label>
                <select
                  value={formData.hotelId}
                  onChange={(e) =>
                    setFormData({ ...formData, hotelId: e.target.value })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-gray-700 focus:outline-none"
                  required
                >
                  {hotels.map((h: Hotel) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Тип комнаты *
                </label>
                <select
                  value={formData.type}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      type: e.target.value as Room["type"],
                    })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-gray-700 focus:outline-none"
                >
                  <option value="FZ">FZ</option>
                  <option value="DZ">DZ</option>
                  <option value="EZ">EZ</option>
                  <option value="MZ">MZ</option>
                  <option value="App">App</option>
                  <option value="COMMON">COMMON</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Этаж *
                </label>
                <select
                  value={formData.floor}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      floor: e.target.value as Room["floor"],
                    })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-gray-700 focus:outline-none"
                >
                  {(() => {
                    const availableFloors = getAvailableFloorsForHotel(
                      formData.hotelId
                    );
                    const floorLabels: Record<string, string> = {
                      EG: "EG (Первый этаж)",
                      "1OG": "1OG",
                      "2OG": "2OG",
                      "3OG": "3OG",
                    };
                    return availableFloors.map((floor) => (
                      <option key={floor} value={floor}>
                        {floorLabels[floor] || floor}
                      </option>
                    ));
                  })()}
                </select>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Вместимость
                </label>
                <input
                  type="text"
                  value={formData.capacity}
                  onChange={(e) =>
                    setFormData({ ...formData, capacity: e.target.value })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-gray-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2">
                  Максимальная вместимость
                </label>
                <input
                  type="number"
                  value={formData.maxCapacity}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      maxCapacity: parseInt(e.target.value) || 1,
                    })
                  }
                  min="1"
                  className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-gray-700 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Кровати (через запятую)
              </label>
              <input
                type="text"
                value={formData.beds}
                onChange={(e) =>
                  setFormData({ ...formData, beds: e.target.value })
                }
                placeholder="1-DB, 1-HB"
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Цена за ночь (€)
              </label>
              <input
                type="number"
                value={formData.price}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price: parseInt(e.target.value) || 0,
                  })
                }
                min="0"
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
              />
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="checkbox"
                  id="pricePerPerson"
                  checked={formData.pricePerPerson}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      pricePerPerson: e.target.checked,
                    })
                  }
                  className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label
                  htmlFor="pricePerPerson"
                  className="text-sm font-semibold cursor-pointer"
                >
                  Цена за одного человека
                </label>
              </div>
            </div>

            {formData.type === "COMMON" && (
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="textVertical"
                  checked={formData.textVertical}
                  onChange={(e) =>
                    setFormData({ ...formData, textVertical: e.target.checked })
                  }
                  className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label
                  htmlFor="textVertical"
                  className="text-sm font-semibold cursor-pointer"
                >
                  Расположить текст вертикально
                </label>
              </div>
            )}

            <div className="flex gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-2 sm:py-3 rounded-lg text-sm sm:text-base font-semibold"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="flex-1 bg-gray-700 hover:bg-gray-800 text-white py-2 sm:py-3 rounded-lg text-sm sm:text-base font-semibold"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

interface HotelModalProps {
  hotel: Hotel | null;
  onSave: (
    hotelData: Partial<Hotel> & { name: string; address: string }
  ) => void;
  onClose: () => void;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function HotelModal({ hotel, onSave, onClose }: HotelModalProps) {
  const [formData, setFormData] = useState({
    name: hotel?.name || "",
    address: hotel?.address || "",
    description: hotel?.description || "",
    floors: hotel?.floors || 3,
    image: hotel?.image || "",
  });
  const [imagePreview, setImagePreview] = useState<string | null>(
    (typeof hotel?.image === 'string' ? hotel.image : null) || null
  );
  const [uploading, setUploading] = useState(false);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Проверка типа файла
    if (!file.type.startsWith("image/")) {
      alert("Пожалуйста, выберите изображение");
      return;
    }

    // Проверка размера (5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert("Размер файла должен быть меньше 5MB");
      return;
    }

    setUploading(true);
    try {
      const uploadFormData = new FormData();
      uploadFormData.append("file", file);

      const response = await fetch("/api/hotels/upload", {
        method: "POST",
        body: uploadFormData,
      });

      if (!response.ok) {
        throw new Error("Ошибка при загрузке изображения");
      }

      const data = await response.json();
      setFormData({ ...formData, image: data.path });
      setImagePreview(data.path);
    } catch (error) {
      console.error("Upload error:", error);
      alert("Ошибка при загрузке изображения");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = () => {
    setFormData({ ...formData, image: "" });
    setImagePreview(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-3 sm:p-4 pb-20 lg:pb-4">
      <div className="bg-white rounded-lg max-w-md w-full max-h-[calc(90vh-80px)] lg:max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6">
          <h2 className="text-xl sm:text-2xl font-bold mb-3 sm:mb-4">
            {hotel ? "Редактировать отель" : "Создать отель"}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-2">
                Название *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2">
                Адрес *
              </label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) =>
                  setFormData({ ...formData, address: e.target.value })
                }
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2">
                Описание
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={3}
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2">
                Количество этажей <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.floors}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    floors: parseInt(e.target.value) || 3,
                  })
                }
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                required
              >
                <option value={1}>1 этаж</option>
                <option value={2}>2 этажа</option>
                <option value={3}>3 этажа</option>
                <option value={4}>4 этажа</option>
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Выберите количество этажей в отеле. Это определит доступные
                этажи для размещения комнат.
              </p>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2">
                Фото отеля
              </label>
              {imagePreview && (
                <div className="mb-3 relative">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-full h-48 object-cover rounded-lg border-2 border-gray-300"
                  />
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="absolute top-2 right-2 bg-pink-900 hover:bg-pink-950 text-white rounded-full p-1.5"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                disabled={uploading}
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none disabled:opacity-50"
              />
              {uploading && (
                <p className="text-xs text-gray-500 mt-1">
                  Загрузка изображения...
                </p>
              )}
              <p className="text-xs text-gray-500 mt-1">
                Максимальный размер файла: 5MB. Поддерживаемые форматы: JPG,
                PNG, GIF, WebP.
              </p>
            </div>
            <div className="flex gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-2 sm:py-3 rounded-lg text-sm sm:text-base font-semibold"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="flex-1 bg-gray-700 hover:bg-gray-800 text-white py-2 sm:py-3 rounded-lg text-sm sm:text-base font-semibold"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function StatisticsView({
  selectedHotel,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  hotels,
}: {
  selectedHotel: string;
  hotels: Hotel[];
}) {
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [filterHotelId, setFilterHotelId] = useState<string>(
    selectedHotel || ""
  );

  const loadStatistics = async (hotelId?: string) => {
    try {
      setLoading(true);
      const stats = await api.getStatistics(hotelId || undefined);
      setStatistics(stats);
    } catch (error) {
      console.error("Error loading statistics:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatistics(filterHotelId || undefined);
     
  }, [filterHotelId]);

  if (!statistics && !loading) return null;

  // Скелетон для загрузки
  if (loading) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 border border-gray-200">
          <div className="mb-4 sm:mb-6">
            <div className="h-8 w-48 bg-gray-200 rounded animate-pulse"></div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-4 sm:mb-6">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="bg-gray-50 rounded-lg p-4 border border-gray-200"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-5 h-5 bg-gray-300 rounded animate-pulse"></div>
                  <div className="h-4 w-24 bg-gray-300 rounded animate-pulse"></div>
                </div>
                <div className="h-8 w-16 bg-gray-300 rounded animate-pulse mt-2"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!statistics) return null;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 border border-gray-200">
        <div className="mb-4 sm:mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6" />
            Статистика
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-4 sm:mb-6">
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-5 h-5 text-gray-700" />
              <span className="text-sm text-gray-700 font-semibold">
                Всего комнат
              </span>
            </div>
            <div className="text-3xl font-bold text-gray-900">
              {statistics.totalRooms}
            </div>
          </div>

          <div className="bg-green-50 rounded-lg p-4 border border-green-200">
            <div className="flex items-center gap-2 mb-2">
              <Bed className="w-5 h-5 text-green-700" />
              <span className="text-sm text-green-700 font-semibold">
                Свободно
              </span>
            </div>
            <div className="text-3xl font-bold text-green-700">
              {statistics.availableRooms}
            </div>
          </div>

          <div className="bg-gray-100 rounded-lg p-4 border border-gray-300">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-5 h-5 text-gray-700" />
              <span className="text-sm text-gray-700 font-semibold">
                Забронировано
              </span>
            </div>
            <div className="text-3xl font-bold text-gray-700">
              {statistics.bookedRooms}
            </div>
          </div>

          <div className="bg-emerald-600 rounded-lg p-4 border border-emerald-700">
            <div className="flex items-center gap-2 mb-2">
              <Euro className="w-5 h-5 text-white" />
              <span className="text-sm text-white font-semibold">Доход</span>
            </div>
            <div className="text-3xl font-bold text-white">
              {statistics.revenue}€
            </div>
          </div>

          <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-5 h-5 text-orange-700" />
              <span className="text-sm text-orange-700 font-semibold">
                К оплате
              </span>
            </div>
            <div className="text-3xl font-bold text-orange-700">
              {statistics.amountToPay?.toFixed(2) || "0.00"}€
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function CashMonitoringView({ selectedHotel }: { selectedHotel: string }) {
  const [cashData, setCashData] = useState<CashMonitoring | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCashData = async () => {
    try {
      setLoading(true);
      const data = await api.getCashMonitoring(selectedHotel || undefined);
      setCashData(data);
    } catch (error) {
      console.error("Error loading cash monitoring:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCashData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHotel]);

  if (loading) {
    return <ListSkeleton rows={4} />;
  }

  if (!cashData) return null;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 border border-gray-200">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6 flex items-center gap-2">
          <DollarSign className="w-5 h-5 sm:w-6 sm:h-6" />
          Мониторинг наличных денег
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
          <div className="bg-green-50 rounded-lg p-4 border border-green-200">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="w-5 h-5 text-green-700" />
              <span className="text-sm text-green-700 font-semibold">
                Всего наличных
              </span>
            </div>
            <div className="text-3xl font-bold text-green-700">
              {cashData.totalCash.toFixed(2)}€
            </div>
          </div>

          <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-5 h-5 text-blue-700" />
              <span className="text-sm text-blue-700 font-semibold">
                Сегодня
              </span>
            </div>
            <div className="text-3xl font-bold text-blue-700">
              {cashData.cashToday.toFixed(2)}€
            </div>
          </div>

          <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-5 h-5 text-purple-700" />
              <span className="text-sm text-purple-700 font-semibold">
                За неделю
              </span>
            </div>
            <div className="text-3xl font-bold text-purple-700">
              {cashData.cashThisWeek.toFixed(2)}€
            </div>
          </div>

          <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-5 h-5 text-orange-700" />
              <span className="text-sm text-orange-700 font-semibold">
                За месяц
              </span>
            </div>
            <div className="text-3xl font-bold text-orange-700">
              {cashData.cashThisMonth.toFixed(2)}€
            </div>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            Последние платежи наличными
          </h3>
          {cashData.recentCashPayments.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              Нет платежей наличными
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50 hover:bg-gray-50">
                    <TableHead className="text-xs font-semibold text-gray-700">
                      Дата
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-gray-700">
                      Комната
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-gray-700">
                      Гость
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-gray-700">
                      Сумма
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cashData.recentCashPayments.map((payment, index) => (
                    <TableRow key={index} className="hover:bg-gray-100 transition-colors">
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {new Date(payment.date).toLocaleDateString("ru-RU", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </TableCell>
                      <TableCell className="py-2.5 text-sm font-semibold text-gray-900 dark:text-foreground">
                        #{payment.roomNumber}
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {payment.bookedBy}
                      </TableCell>
                      <TableCell className="py-2.5 text-sm font-bold text-green-700">
                        {payment.amount.toFixed(2)}€
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function InvitesView({ currentUser }: { currentUser: User }) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newInviteName, setNewInviteName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [newInviteToken, setNewInviteToken] = useState<string | null>(null);
  const [visibleInviteUrl, setVisibleInviteUrl] = useState<string | null>(null);
  const [inviteUrls, setInviteUrls] = useState<Record<string, string>>({});

  const loadInvites = async () => {
    try {
      setLoading(true);
      const data = await api.getInvites();
      // Сортируем приглашения: использованные внизу, остальные по дате создания (старые выше)
      const sortedData = [...data].sort((a, b) => {
        // Сначала разделяем на использованные и неиспользованные
        if (a.used && !b.used) return 1; // a (использованное) идет после b
        if (!a.used && b.used) return -1; // a (неиспользованное) идет перед b

        // Если оба использованы или оба не использованы, сортируем по дате создания
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();
        return dateA - dateB; // Старые выше (меньше дата = выше в списке)
      });
      setInvites(sortedData);
    } catch (error) {
      console.error("Error loading invites:", error);
      alert("Ошибка при загрузке приглашений");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvites();
  }, []);

  const getInviteStatus = (invite: Invite) => {
    if (invite.used) {
      return { label: "Использовано", color: "bg-gray-500", icon: CheckCircle };
    }
    const now = new Date();
    const expiresAt = new Date(invite.expiresAt);
    if (now > expiresAt) {
      return { label: "Истекло", color: "bg-red-500", icon: AlertCircle };
    }
    return { label: "Активно", color: "bg-green-500", icon: Clock };
  };

  const handleCreateInvite = async () => {
    if (!newInviteName.trim()) {
      alert("Введите имя пользователя");
      return;
    }

    try {
      const invite = await api.createInvite(
        newInviteName.trim(),
        expiresInDays,
        currentUser.id!
      );

      const inviteUrl = invite.inviteUrl || null;
      setNewInviteToken(inviteUrl);
      setNewInviteName("");
      // Автоматически копируем ссылку при создании
      if (inviteUrl) {
        await navigator.clipboard.writeText(inviteUrl);
        setCopiedToken(inviteUrl);
      }
      setTimeout(() => setCopiedToken(null), 2000);
      await loadInvites();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Ошибка при создании приглашения";
      alert(message);
    }
  };

  const handleRecreateInvite = async (name: string) => {
    if (
      !confirm(
        `Пересоздать приглашение для ${name}? Старое приглашение будет удалено.`
      )
    ) {
      return;
    }

    try {
      const invite = await api.recreateInvite(
        name,
        expiresInDays,
        currentUser.id!
      );

      // Сохраняем URL для этого приглашения
      const inviteUrl = invite.inviteUrl || '';
      await loadInvites();
      const updatedInvites = await api.getInvites();
      const inviteId = updatedInvites.find(
        (inv: Invite) => inv.name === name
      )?.id;
      if (inviteId && inviteUrl) {
        setInviteUrls((prev) => ({ ...prev, [inviteId]: inviteUrl }));
        // Автоматически показываем ссылку после регенерации
        setVisibleInviteUrl(inviteId);
      }

      setNewInviteToken(inviteUrl || null);
      // Автоматически копируем ссылку при регенерации
      if (inviteUrl) {
        await navigator.clipboard.writeText(inviteUrl);
        setCopiedToken(inviteUrl);
      }
      setTimeout(() => setCopiedToken(null), 2000);
      await loadInvites();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Ошибка при пересоздании приглашения";
      alert(message);
    }
  };

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedToken(url);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  if (loading) {
    return <ListSkeleton rows={4} />;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 border border-gray-200">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Mail className="w-5 h-5 sm:w-6 sm:h-6" />
            Управление приглашениями
          </h2>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-sm font-semibold flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Создать приглашение
          </button>
        </div>

        {invites.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Mail className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p>Нет созданных приглашений</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-sm font-semibold"
            >
              Создать первое приглашение
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 hover:bg-gray-50">
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Имя
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Статус
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Создано
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Истекает
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Использовано
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Действия
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invites.flatMap((invite) => {
                  const status = getInviteStatus(invite);
                  const StatusIcon = status.icon;

                  const rows = [
                    <TableRow key={invite.id} className="hover:bg-gray-100 transition-colors">
                      <TableCell className="py-2.5 text-sm text-gray-900 font-medium">
                        {invite.name || (
                          <span className="text-gray-400">Не указано</span>
                        )}
                      </TableCell>
                      <TableCell className="py-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-semibold text-white ${status.color}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          {status.label}
                        </span>
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {new Date(invite.createdAt).toLocaleDateString(
                          "ru-RU",
                          {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                          }
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {new Date(invite.expiresAt).toLocaleDateString(
                          "ru-RU",
                          {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                          }
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {invite.used ? (
                          invite.usedAt ? (
                            new Date(invite.usedAt).toLocaleDateString(
                              "ru-RU",
                              {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                              }
                            )
                          ) : (
                            "Да"
                          )
                        ) : (
                          <span className="text-gray-400">Нет</span>
                        )}
                      </TableCell>
                      <TableCell className="py-2.5">
                        <div className="flex items-center gap-2">
                          {/* Кнопка показать/скрыть ссылку */}
                          <button
                            onClick={() => {
                              if (visibleInviteUrl === invite.id) {
                                setVisibleInviteUrl(null);
                              } else {
                                // Если URL не сохранен, пытаемся получить его
                                const savedUrl = inviteUrls[invite.id];
                                if (savedUrl) {
                                  setVisibleInviteUrl(invite.id);
                                } else {
                                  // Показываем сообщение, что ссылка доступна только при создании/регенерации
                                  alert(
                                    "Ссылка доступна только при создании или регенерации приглашения. Используйте кнопку регенерации для получения новой ссылки."
                                  );
                                }
                              }
                            }}
                            className="p-1.5 light:text-gray-600 dark:text-gray-600 hover:text-gray-800 hover:bg-gray-50 rounded"
                            title={
                              visibleInviteUrl === invite.id
                                ? "Скрыть ссылку"
                                : "Показать ссылку"
                            }
                          >
                            {visibleInviteUrl === invite.id ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>

                          {/* Кнопка копирования ссылки */}
                          {inviteUrls[invite.id] && (
                            <button
                              onClick={() =>
                                handleCopyLink(inviteUrls[invite.id])
                              }
                              className="p-1.5 text-green-600 hover:text-green-800 hover:bg-green-50 rounded"
                              title="Копировать ссылку"
                            >
                              {copiedToken === inviteUrls[invite.id] ? (
                                <CheckCircle className="w-4 h-4" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          )}

                          {!invite.used && invite.name && (
                            <button
                              onClick={() => handleRecreateInvite(invite.name)}
                              className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
                              title="Пересоздать приглашение"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>,
                  ];

                  // Добавляем строку с инпутом для ссылки, если она видима
                  if (visibleInviteUrl === invite.id && inviteUrls[invite.id]) {
                    rows.push(
                      <TableRow key={`${invite.id}-url`} className="bg-gray-50">
                        <TableCell colSpan={6} className="py-3">
                          <div className="flex gap-2 items-center">
                            <input
                              type="text"
                              value={inviteUrls[invite.id] || ""}
                              readOnly
                              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                              onClick={(e) =>
                                (e.target as HTMLInputElement).select()
                              }
                            />
                            <button
                              onClick={() =>
                                inviteUrls[invite.id] &&
                                handleCopyLink(inviteUrls[invite.id])
                              }
                              className="px-3 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-lg flex items-center gap-2 text-sm"
                            >
                              {copiedToken === inviteUrls[invite.id] ? (
                                <>
                                  <CheckCircle className="w-4 h-4" />
                                  Скопировано
                                </>
                              ) : (
                                <>
                                  <Copy className="w-4 h-4" />
                                  Копировать
                                </>
                              )}
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  }

                  return rows;
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Модальное окно создания приглашения */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-transparent flex items-center justify-center z-50 p-3 sm:p-4">
          <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-4 sm:p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl sm:text-2xl font-bold">
                  Создать приглашение
                </h2>
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setNewInviteToken(null);
                  }}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {newInviteToken ? (
                <div className="space-y-4">
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <span className="font-semibold text-green-800">
                        Приглашение создано!
                      </span>
                    </div>
                    <p className="text-sm text-green-700 mb-3">
                      Отправьте эту ссылку пользователю:
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newInviteToken}
                        readOnly
                        className="flex-1 px-3 py-2 border border-green-300 rounded-lg bg-white text-sm"
                      />
                      <button
                        onClick={() => handleCopyLink(newInviteToken)}
                        className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg flex items-center gap-2"
                      >
                        {copiedToken === newInviteToken ? (
                          <>
                            <CheckCircle className="w-4 h-4" />
                            Скопировано
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            Копировать
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowCreateModal(false);
                      setNewInviteToken(null);
                    }}
                    className="w-full bg-gray-900 hover:bg-gray-800 text-white py-2 rounded-lg font-semibold"
                  >
                    Закрыть
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCreateInvite();
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Имя пользователя <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={newInviteName}
                      onChange={(e) => setNewInviteName(e.target.value)}
                      placeholder="Muller Felix"
                      className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-gray-900 focus:outline-none"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Приглашение будет привязано к этому имени. Email и пароль
                      пользователь введет сам при регистрации.
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">
                      Срок действия (дней)
                    </label>
                    <input
                      type="number"
                      value={expiresInDays}
                      onChange={(e) =>
                        setExpiresInDays(Number(e.target.value) || 7)
                      }
                      min="1"
                      max="365"
                      className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg focus:border-gray-900 focus:outline-none"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreateModal(false);
                        setNewInviteToken(null);
                      }}
                      className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-2 rounded-lg font-semibold"
                    >
                      Отмена
                    </button>
                    <button
                      type="submit"
                      className="flex-1 bg-gray-900 hover:bg-gray-800 text-white py-2 rounded-lg font-semibold"
                    >
                      Создать
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function UsersView({
  currentUser,
  selectedUserId,
  onSelectUser,
}: {
  currentUser: User;
  selectedUserId: string | null;
  onSelectUser: (userId: string | null) => void;
}) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const data = await api.getUsers();
      setUsers(data);
    } catch (error) {
      console.error("Error loading users:", error);
      alert("Ошибка при загрузке пользователей");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  if (loading) {
    return <ListSkeleton rows={4} />;
  }

  if (selectedUserId) {
    return (
      <UserDetailView
        userId={selectedUserId}
        currentUser={currentUser}
        onBack={() => onSelectUser(null)}
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 border border-gray-200">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="w-5 h-5 sm:w-6 sm:h-6" />
            Управление пользователями
          </h2>
        </div>

        {users.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Users className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p>Нет пользователей</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 hover:bg-gray-50">
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Имя
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Email
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Телефон
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Роль
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Действия
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id} className="hover:bg-gray-100 transition-colors">
                    <TableCell className="py-2.5 text-sm text-gray-900 font-medium">
                      {user.name}
                    </TableCell>
                    <TableCell className="py-2.5 text-sm text-gray-700">
                      {user.email}
                    </TableCell>
                    <TableCell className="py-2.5 text-sm text-gray-700">
                      {user.phone || <span className="text-gray-400">—</span>}
                    </TableCell>
                    <TableCell className="py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-semibold ${
                          isManagerOrDeveloper(user)
                            ? "bg-blue-100 text-blue-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {user.role === "developer"
                          ? "Разработчик"
                          : user.role === "manager"
                          ? "Менеджер"
                          : "Гость"}
                      </span>
                    </TableCell>
                    <TableCell className="py-2.5">
                      <button
                        onClick={() => onSelectUser(user.id!)}
                        className="px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                      >
                        <span>Подробнее</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}

function UserDetailView({
  userId,
  currentUser,
  onBack,
}: {
  userId: string;
  currentUser: User;
  onBack: () => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [bookings, setBookings] = useState<
    (BookingInfo & { roomNumber?: string; hotelName?: string })[]
  >([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [newInviteToken, setNewInviteToken] = useState<string | null>(null);
  const [expiresInDays] = useState(7);

  const loadUserData = async () => {
    try {
      setLoading(true);
      const [usersData, bookingsData, invitesData, roomsData, hotelsData] =
        await Promise.all([
          api.getUsers(),
          api.getBookings(),
          api.getInvites(),
          api.getRooms(),
          api.getHotels(),
        ]);

      const foundUser = usersData.find((u: User) => u.id === userId);
      if (!foundUser) {
        alert("Пользователь не найден");
        onBack();
        return;
      }

      setUser(foundUser);

      // Фильтруем бронирования по имени пользователя
      const userBookings = bookingsData
        .filter((b) => b.bookedBy === foundUser.name)
        .map((booking) => {
          const room = roomsData.find((r: Room) => r.id === booking.roomId);
          const hotel = hotelsData.find((h: Hotel) => h.id === room?.hotelId);
          const convertDate = (date: Date | string | null | undefined): string | undefined => {
            if (!date) return undefined;
            if (date instanceof Date) return date.toISOString();
            return date;
          };
          return {
            ...booking,
            bookedDate: convertDate(booking.bookedDate) || '',
            checkIn: convertDate(booking.checkIn) || '',
            checkOut: convertDate(booking.checkOut) || '',
            createdAt: convertDate(booking.createdAt),
            updatedAt: convertDate(booking.updatedAt),
            confirmedDate: convertDate(booking.confirmedDate),
            paymentDate: convertDate(booking.paymentDate),
            email: booking.email ?? undefined,
            notes: booking.notes ?? undefined,
            amount: booking.amount ?? undefined,
            confirmedBy: booking.confirmedBy ?? undefined,
            paidBy: booking.paidBy ?? undefined,
            roomNumber: room?.number || "N/A",
            hotelName: hotel?.name || "N/A",
          } as BookingInfo & { roomNumber?: string; hotelName?: string };
        });
      setBookings(userBookings);

      // Фильтруем приглашения по имени пользователя
      const userInvites = invitesData.filter(
        (inv: Invite) => inv.name === foundUser.name
      );
      setInvites(userInvites);
    } catch (error) {
      console.error("Error loading user data:", error);
      alert("Ошибка при загрузке данных пользователя");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUserData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleCreateInvite = async () => {
    if (!user) return;

    try {
      const invite = await api.createInvite(
        user.name,
        expiresInDays,
        currentUser.id!
      );

      setNewInviteToken(invite.inviteUrl || null);
      await loadUserData();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Ошибка при создании приглашения";
      alert(message);
    }
  };

  const handleRecreateInvite = async () => {
    if (!user) return;

    if (
      !confirm(
        `Пересоздать приглашение для ${user.name}? Старое приглашение будет удалено.`
      )
    ) {
      return;
    }

    try {
      const invite = await api.recreateInvite(
        user.name,
        expiresInDays,
        currentUser.id!
      );

      setNewInviteToken(invite.inviteUrl || null);
      await loadUserData();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Ошибка при пересоздании приглашения";
      alert(message);
    }
  };

  const handleResetPassword = async () => {
    if (!user) return;

    if (
      !confirm(
        `Создать ссылку для сброса пароля для ${user.name}? Пользователь сможет использовать её для входа или смены пароля.`
      )
    ) {
      return;
    }

    try {
      // Используем механизм приглашения для сброса пароля
      const invite = await api.recreateInvite(
        user.name,
        1, // Короткий срок для сброса пароля - 1 день
        currentUser.id!
      );

      setNewInviteToken(invite.inviteUrl || null);
      await loadUserData();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Ошибка при создании ссылки для сброса пароля";
      alert(message);
    }
  };

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedToken(url);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const getInviteStatus = (invite: Invite) => {
    if (invite.used) {
      return { label: "Использовано", color: "bg-gray-500", icon: CheckCircle };
    }
    const now = new Date();
    const expiresAt = new Date(invite.expiresAt);
    if (now > expiresAt) {
      return { label: "Истекло", color: "bg-red-500", icon: AlertCircle };
    }
    return { label: "Активно", color: "bg-green-500", icon: Clock };
  };

  const activeInvite = invites.find(
    (inv) => !inv.used && new Date(inv.expiresAt) > new Date()
  );

  if (loading) {
    return <ListSkeleton rows={4} />;
  }

  if (!user) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 mb-4">Пользователь не найден</p>
        <button
          onClick={onBack}
          className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-lg font-semibold"
        >
          Назад к списку
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Кнопка назад и информация о пользователе */}
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 border border-gray-200">
        <button
          onClick={onBack}
          className="mb-4 flex items-center gap-2 light:text-gray-600 dark:text-gray-600 hover:text-gray-900 font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Назад к списку
        </button>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
              {user.name}
            </h2>
            <div className="flex flex-wrap gap-4 text-sm light:text-gray-600 dark:text-gray-600">
              <div className="flex items-center gap-1">
                <Mail className="w-4 h-4" />
                <span>{user.email}</span>
              </div>
              {user.phone && (
                <div className="flex items-center gap-1">
                  <Phone className="w-4 h-4" />
                  <span>{user.phone}</span>
                </div>
              )}
              <span
                className={`px-2 py-1 rounded-full text-xs font-semibold ${
                  user.role === "manager"
                    ? "bg-blue-100 text-blue-800"
                    : "bg-gray-100 text-gray-800"
                }`}
              >
                {user.role === "manager" ? "Менеджер" : "Гость"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {activeInvite ? (
              <button
                onClick={handleRecreateInvite}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Пересоздать приглашение
              </button>
            ) : (
              <button
                onClick={handleCreateInvite}
                className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-sm font-semibold flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Создать приглашение
              </button>
            )}
            <button
              onClick={handleResetPassword}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-sm font-semibold flex items-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              Сброс пароля
            </button>
          </div>
        </div>

        {/* Показываем ссылку приглашения, если она создана */}
        {newInviteToken && (
          <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <span className="font-semibold text-green-800">
                Ссылка создана!
              </span>
            </div>
            <p className="text-sm text-green-700 mb-3">
              Отправьте эту ссылку пользователю:
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={newInviteToken}
                readOnly
                className="flex-1 px-3 py-2 border border-green-300 rounded-lg bg-white text-sm"
              />
              <button
                onClick={() => handleCopyLink(newInviteToken)}
                className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg flex items-center gap-2"
              >
                {copiedToken === newInviteToken ? (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Скопировано
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Копировать
                  </>
                )}
              </button>
              <button
                onClick={() => setNewInviteToken(null)}
                className="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Приглашения */}
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Mail className="w-5 h-5" />
          Приглашения
        </h3>
        {invites.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>Нет приглашений для этого пользователя</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 hover:bg-gray-50">
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Статус
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Создано
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Истекает
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Использовано
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invites.map((invite) => {
                  const status = getInviteStatus(invite);
                  const StatusIcon = status.icon;

                  return (
                    <TableRow key={invite.id}>
                      <TableCell className="py-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-semibold text-white ${status.color}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          {status.label}
                        </span>
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {new Date(invite.createdAt).toLocaleDateString(
                          "ru-RU",
                          {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                          }
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {new Date(invite.expiresAt).toLocaleDateString(
                          "ru-RU",
                          {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                          }
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {invite.used ? (
                          invite.usedAt ? (
                            new Date(invite.usedAt).toLocaleDateString(
                              "ru-RU",
                              {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                              }
                            )
                          ) : (
                            "Да"
                          )
                        ) : (
                          <span className="text-gray-400">Нет</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Бронирования */}
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 border border-gray-200">
        <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5" />
          Бронирования ({bookings.length})
        </h3>
        {bookings.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>Нет бронирований</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 hover:bg-gray-50">
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Отель
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Комната
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Заезд
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Выезд
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bookings.map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell className="py-2.5 text-sm text-gray-900 font-medium">
                      {booking.hotelName}
                    </TableCell>
                    <TableCell className="py-2.5 text-sm text-gray-700">
                      #{booking.roomNumber}
                    </TableCell>
                    <TableCell className="py-2.5 text-sm text-gray-700">
                      {new Date(booking.checkIn).toLocaleDateString("ru-RU", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell className="py-2.5 text-sm text-gray-700">
                      {new Date(booking.checkOut).toLocaleDateString("ru-RU", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}

// Компонент для отображения бронирований в dashboard
function BookingsView({
  currentUser,
  bookings,
  bookingsLoading,
  rooms,
  hotels,
  filterBookedBy,
  setFilterBookedBy,
  filterRoomNumber,
  setFilterRoomNumber,
  filterDateFrom,
  setFilterDateFrom,
  filterDateTo,
  setFilterDateTo,
  showBookingsFilters,
  setShowBookingsFilters,
  bookingsSortBy,
  setBookingsSortBy,
  bookingsSortDirection,
  setBookingsSortDirection,
  onCancelBooking,
  onUpdateBooking,
}: {
  currentUser: User;
  bookings: (BookingInfo & { roomNumber?: string; hotelName?: string })[];
  bookingsLoading: boolean;
  rooms: Room[];
  hotels: Hotel[];
  filterBookedBy: string;
  setFilterBookedBy: (value: string) => void;
  filterRoomNumber: string;
  setFilterRoomNumber: (value: string) => void;
  filterDateFrom: string;
  setFilterDateFrom: (value: string) => void;
  filterDateTo: string;
  setFilterDateTo: (value: string) => void;
  showBookingsFilters: boolean;
  setShowBookingsFilters: (value: boolean) => void;
  bookingsSortBy:
    | "checkIn"
    | "checkOut"
    | "bookedDate"
    | "bookedBy"
    | "roomNumber";
  setBookingsSortBy: (
    value: "checkIn" | "checkOut" | "bookedDate" | "bookedBy" | "roomNumber"
  ) => void;
  bookingsSortDirection: "asc" | "desc";
  setBookingsSortDirection: (value: "asc" | "desc") => void;
  onCancelBooking: (bookingId: string) => void;
  onUpdateBooking: () => Promise<void>;
}) {
  // Фильтруем бронирования: менеджер видит все, гость - только свои
  let filteredBookings = isManagerOrDeveloper(currentUser)
    ? bookings
    : bookings.filter((b) => b.bookedBy === currentUser.name);

  // Применяем фильтры
  if (filterBookedBy) {
    filteredBookings = filteredBookings.filter((b) =>
      b.bookedBy.toLowerCase().includes(filterBookedBy.toLowerCase())
    );
  }
  if (filterRoomNumber) {
    filteredBookings = filteredBookings.filter((b) =>
      b.roomNumber?.toLowerCase().includes(filterRoomNumber.toLowerCase())
    );
  }
  if (filterDateFrom) {
    filteredBookings = filteredBookings.filter(
      (b) => new Date(b.checkIn) >= new Date(filterDateFrom)
    );
  }
  if (filterDateTo) {
    filteredBookings = filteredBookings.filter(
      (b) => new Date(b.checkIn) <= new Date(filterDateTo)
    );
  }

  // Применяем сортировку
  filteredBookings.sort((a, b) => {
    let comparison = 0;
    switch (bookingsSortBy) {
      case "checkIn":
        comparison =
          new Date(a.checkIn).getTime() - new Date(b.checkIn).getTime();
        break;
      case "checkOut":
        comparison =
          new Date(a.checkOut).getTime() - new Date(b.checkOut).getTime();
        break;
      case "bookedDate":
        comparison =
          new Date(a.bookedDate).getTime() - new Date(b.bookedDate).getTime();
        break;
      case "bookedBy":
        comparison = a.bookedBy.localeCompare(b.bookedBy);
        break;
      case "roomNumber":
        comparison = (a.roomNumber || "").localeCompare(b.roomNumber || "");
        break;
    }
    return bookingsSortDirection === "asc" ? comparison : -comparison;
  });

  const handleSort = (column: typeof bookingsSortBy) => {
    if (bookingsSortBy === column) {
      setBookingsSortDirection(
        bookingsSortDirection === "asc" ? "desc" : "asc"
      );
    } else {
      setBookingsSortBy(column);
      setBookingsSortDirection("asc");
    }
  };

  const resetFilters = () => {
    setFilterBookedBy("");
    setFilterRoomNumber("");
    setFilterDateFrom("");
    setFilterDateTo("");
  };

  const hasActiveFilters =
    filterBookedBy || filterRoomNumber || filterDateFrom || filterDateTo;

  // Состояние для редактирования
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedBookingForEdit, setSelectedBookingForEdit] = useState<(BookingInfo & { roomNumber?: string; hotelName?: string }) | null>(null);
  
  // Открытое меню действий
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  
  // Состояние для подтверждения отмены бронирования
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<{ id: string; roomNumber?: string; bookedBy?: string } | null>(null);
  const [isCanceling, setIsCanceling] = useState(false);

  // Закрываем меню при нажатии Escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const handleEdit = (booking: BookingInfo & { roomNumber?: string; hotelName?: string }) => {
    setSelectedBookingForEdit(booking);
    setShowEditModal(true);
    setOpenMenuId(null);
  };

  const handleSaveEdit = async (data: BookingFormData) => {
    if (!selectedBookingForEdit?.id) return;
    
    try {
      // Обрабатываем флаг includeManager для менеджеров/разработчиков
      let finalGuests = [...data.guests];
      
      if ((currentUser?.role === 'manager' || currentUser?.role === 'developer') && data.includeManager !== undefined) {
        const managerInGuests = finalGuests.some(g => g.name === currentUser?.name);
        
        if (data.includeManager && !managerInGuests) {
          // Добавляем менеджера в список гостей
          finalGuests = [{
            name: currentUser?.name || '',
            email: currentUser?.email || '',
            phone: currentUser?.phone || '',
          }, ...finalGuests];
        } else if (!data.includeManager && managerInGuests) {
          // Убираем менеджера из списка гостей
          finalGuests = finalGuests.filter(g => g.name !== currentUser?.name);
        }
      }
      
      const { bookedBy, phone } = getBookedByAndPhoneFromFormData(data, currentUser);
      
      await api.updateBooking(selectedBookingForEdit.id, {
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        guests: finalGuests,
        email: data.email,
        phone,
        notes: data.notes,
        ...(bookedBy ? { bookedBy } : {}),
      });

      setShowEditModal(false);
      setSelectedBookingForEdit(null);
      await onUpdateBooking();
    } catch (error) {
      console.error('Error updating booking:', error);
      throw error;
    }
  };

  const handleConfirmCancel = async () => {
    if (!bookingToCancel?.id) return;
    
    setIsCanceling(true);
    try {
      await onCancelBooking(bookingToCancel.id);
      setShowCancelDialog(false);
      setBookingToCancel(null);
    } catch (error) {
      console.error('Error canceling booking:', error);
      alert('Ошибка при отмене бронирования');
    } finally {
      setIsCanceling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className={isManagerOrDeveloper(currentUser) ? "bg-white dark:bg-card rounded-lg border border-gray-200 dark:border-border p-4 sm:p-6" : "mx-auto max-w-5xl"}>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
          {isManagerOrDeveloper(currentUser) ? (
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-foreground flex items-center gap-2">
              <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
              Бронирования
            </h2>
          ) : (
            <h2 className="text-3xl font-semibold tracking-tight text-[#2a1d15] sm:text-4xl">
              Мои бронирования
            </h2>
          )}

          <div className={isManagerOrDeveloper(currentUser) ? "flex gap-2 w-full sm:w-auto" : "hidden"}>
            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 bg-white dark:bg-card text-gray-700 dark:text-foreground border border-gray-200 dark:border-border hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                <X className="w-3 h-3 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Сбросить</span>
              </button>
            )}
            <button
              onClick={() => setShowBookingsFilters(!showBookingsFilters)}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 ${
                showBookingsFilters
                  ? "bg-gray-900 text-white"
                  : "bg-white dark:bg-card text-gray-700 dark:text-foreground border border-gray-200 dark:border-border hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              <Filter className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Фильтры</span>
            </button>
          </div>
        </div>

        {/* Панель фильтров */}
        {isManagerOrDeveloper(currentUser) && showBookingsFilters && (
          <div className="mb-4 p-3 sm:p-4 bg-gray-50 rounded-lg border border-gray-200 dark:bg-gray-900">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {isManagerOrDeveloper(currentUser) && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Забронировано
                  </label>
                  <input
                    type="text"
                    value={filterBookedBy}
                    onChange={(e) => setFilterBookedBy(e.target.value)}
                    placeholder="Имя пользователя"
                    className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Номер комнаты
                </label>
                <input
                  type="text"
                  value={filterRoomNumber}
                  onChange={(e) => setFilterRoomNumber(e.target.value)}
                  placeholder="Номер комнаты"
                  className="w-full px-2 py-1.5 rounded text-xs border border-gray-300 bg-white dark:bg-gray-900 text-gray-700 dark:text-foreground focus:outline-none focus:border-gray-900 dark:focus:border-gray-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Заезд с
                </label>
                <DatePicker
                  date={filterDateFrom ? new Date(filterDateFrom) : undefined}
                  onSelect={(date) => setFilterDateFrom(date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : "")}
                  placeholder="С даты"
                  maxDate={filterDateTo ? new Date(filterDateTo) : undefined}
                  className="w-full text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Заезд до
                </label>
                <DatePicker
                  date={filterDateTo ? new Date(filterDateTo) : undefined}
                  onSelect={(date) => setFilterDateTo(date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : "")}
                  placeholder="До даты"
                  minDate={filterDateFrom ? new Date(filterDateFrom) : undefined}
                  className="w-full text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {bookingsLoading ? (
          <ListSkeleton />
        ) : filteredBookings.length === 0 ? (
          <div className="text-center py-12">
            <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">Бронирования не найдены</p>
          </div>
        ) : !isManagerOrDeveloper(currentUser) ? (
          <div className="space-y-5">
            {filteredBookings.map((booking) => {
              const nights = Math.ceil(
                (new Date(booking.checkOut).getTime() - new Date(booking.checkIn).getTime()) /
                  (1000 * 60 * 60 * 24)
              );
              const room = rooms.find((r) => r.id === booking.roomId);
              const hotel = hotels.find((h) => h.id === room?.hotelId);
              let totalPrice: number;
              if (booking.amount) {
                totalPrice = booking.amount;
              } else if (room?.pricePerPerson && booking.guests) {
                totalPrice = nights * (room?.price || 0) * (Array.isArray(booking.guests) ? booking.guests.length : 0);
              } else {
                totalPrice = nights * (room?.price || 0);
              }
              return (
                <div
                  key={booking.id}
                  className="overflow-hidden rounded-3xl border border-[#eadfd3] bg-white shadow-[0_1px_8px_rgba(107,74,54,0.06)]"
                >
                  <div className="flex flex-col sm:flex-row">
                    <div className="h-24 w-full shrink-0 bg-[#f1e4d6] sm:h-auto sm:w-60">
                      {hotel?.image && typeof hotel.image === "string" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={hotel.image} alt={hotel.name} className="h-full w-full object-cover" />
                      ) : null}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                      <div className="min-w-0 flex-1">
                        <p className="mb-0.5 text-base text-[#8a7566] sm:text-lg">{hotel?.name || booking.hotelName}</p>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-2xl font-semibold text-[#2a1d15] sm:text-3xl">
                            Комната {booking.roomNumber || "N/A"}
                          </span>
                        </div>
                        <p className="mt-2 text-lg text-[#2a1d15] sm:text-xl">
                          {new Date(booking.checkIn).toLocaleDateString("ru-RU")} — {new Date(booking.checkOut).toLocaleDateString("ru-RU")}
                          <span className="ml-2 text-lg text-[#8a7566]">
                            {nights} {nights === 1 ? "ночь" : nights < 5 ? "ночи" : "ночей"}
                          </span>
                        </p>
                        {booking.guests && booking.guests.length > 0 && (
                          <p className="mt-1 text-base text-[#6f5a4c] sm:text-lg">
                            {booking.guests.map((g) => g.name).join(", ")}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-col gap-3 sm:w-56 sm:items-end">
                        <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
                          {totalPrice > 0 && (
                            <div className="text-2xl font-semibold text-[#2a1d15]">{totalPrice.toFixed(0)} €</div>
                          )}
                          <div className="text-right text-base leading-snug">
                            <div className={booking.isConfirmed ? "text-[#2f6b3a]" : "text-[#8a5a00]"}>
                              {booking.isConfirmed ? "Подтверждено" : "Ждёт подтверждения"}
                            </div>
                            <div className={booking.isPaid ? "text-[#2f6b3a]" : "text-[#a8431f]"}>
                              {booking.isPaid ? "Оплачено" : "Не оплачено"}
                            </div>
                          </div>
                        </div>
                        {booking.id && (
                          <div className="flex gap-2 max-sm:justify-between">
                            <button
                              onClick={() => handleEdit(booking)}
                              className="h-12 rounded-full border border-[#d8cabb] px-6 text-lg font-medium text-[#5a3b28] transition-colors hover:bg-[#f1e4d6]"
                            >
                              Изменить
                            </button>
                            <button
                              onClick={() => {
                                setBookingToCancel({
                                  id: booking.id!,
                                  roomNumber: booking.roomNumber,
                                  bookedBy: booking.bookedBy,
                                });
                                setShowCancelDialog(true);
                              }}
                              className="h-12 rounded-full px-4 text-lg font-medium text-[#a8431f] transition-colors hover:bg-[#fde9da]"
                            >
                              Отменить
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[800px]">
              <TableHeader>
                <TableRow className="bg-gray-50 hover:bg-gray-50">
                  <TableHead
                    className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() => handleSort("roomNumber")}
                  >
                    <div className="flex items-center gap-1">
                      Комната
                      {bookingsSortBy === "roomNumber" &&
                        (bookingsSortDirection === "asc" ? (
                          <ArrowUp className="w-3 h-3" />
                        ) : (
                          <ArrowDown className="w-3 h-3" />
                        ))}
                      {bookingsSortBy !== "roomNumber" && (
                        <ArrowUpDown className="w-3 h-3 text-gray-400" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead
                    className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() => handleSort("checkIn")}
                  >
                    <div className="flex items-center gap-1">
                      Заезд
                      {bookingsSortBy === "checkIn" &&
                        (bookingsSortDirection === "asc" ? (
                          <ArrowUp className="w-3 h-3" />
                        ) : (
                          <ArrowDown className="w-3 h-3" />
                        ))}
                      {bookingsSortBy !== "checkIn" && (
                        <ArrowUpDown className="w-3 h-3 text-gray-400" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead
                    className="text-xs font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() => handleSort("checkOut")}
                  >
                    <div className="flex items-center gap-1">
                      Выезд
                      {bookingsSortBy === "checkOut" &&
                        (bookingsSortDirection === "asc" ? (
                          <ArrowUp className="w-3 h-3" />
                        ) : (
                          <ArrowDown className="w-3 h-3" />
                        ))}
                      {bookingsSortBy !== "checkOut" && (
                        <ArrowUpDown className="w-3 h-3 text-gray-400" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700">
                    Гости
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-gray-700 sticky right-0 bg-white z-10">
                    Действия
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBookings.map((booking) => {
                  const nights = Math.ceil(
                    (new Date(booking.checkOut).getTime() -
                      new Date(booking.checkIn).getTime()) /
                      (1000 * 60 * 60 * 24)
                  );
                  const room = rooms.find((r) => r.id === booking.roomId);
                  const canCancel =
                    isManagerOrDeveloper(currentUser) ||
                    booking.bookedBy === currentUser.name;

                  return (
                    <TableRow
                      key={booking.id}
                      className={`${
                        booking.bookedBy === currentUser.name
                          ? "bg-blue-50/50 hover:bg-blue-50"
                          : ""
                      }`}
                    >
                      <TableCell className="py-2.5">
                        <div className="font-semibold text-gray-900 dark:text-foreground">
                          #{booking.roomNumber || "N/A"}
                        </div>
                        {room && (
                          <div className="text-xs text-gray-500">
                            {room.type}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {new Date(booking.checkIn).toLocaleDateString("ru-RU")}
                      </TableCell>
                      <TableCell className="py-2.5 text-sm text-gray-700">
                        {new Date(booking.checkOut).toLocaleDateString("ru-RU")}
                        <div className="text-xs text-gray-500">
                          {nights}{" "}
                          {nights === 1
                            ? "ночь"
                            : nights < 5
                            ? "ночи"
                            : "ночей"}
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <div className="text-xs text-gray-700 dark:text-foreground">
                          {booking.guests && booking.guests.length > 0 ? (
                            <div>
                              <div className="font-semibold mb-1">
                                {booking.guests.length}{" "}
                                {booking.guests.length === 1
                                  ? "гость"
                                  : "гостей"}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {booking.guests.slice(0, 3).map((g, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center gap-1.5"
                                  >
                                    {g.image ? (
                                      <img
                                        src={g.image}
                                        alt={g.name}
                                        className="w-6 h-6 rounded-full object-cover border border-gray-300"
                                      />
                                    ) : (
                                      <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center border border-gray-300">
                                        <span className="text-xs text-gray-500">
                                          {g.name.charAt(0).toUpperCase()}
                                        </span>
                                      </div>
                                    )}
                                    <span className="text-gray-700 text-xs dark:text-foreground">
                                      {g.name}
                                    </span>
                                  </div>
                                ))}
                                {booking.guests.length > 3 && (
                                  <div className="text-gray-400 text-xs">
                                    +{booking.guests.length - 3} еще
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-gray-400">Нет гостей</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5 sticky right-0 bg-white z-10 dark:bg-muted" onClick={(e) => e.stopPropagation()}>
                        <div className="relative z-10">
                          {booking.bookedBy === currentUser.name && booking.id && (
                            <>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!showEditModal) {
                                    setOpenMenuId(openMenuId === booking.id ? null : booking.id || null);
                                  }
                                }}
                                disabled={showEditModal}
                                className={`p-1.5 hover:bg-gray-100 dark:hover:bg-accent rounded transition-colors z-11 ${showEditModal ? 'opacity-50 pointer-events-none' : ''}`}
                                title="Действия"
                              >
                                <MoreVertical className="w-4 h-4 text-gray-600 dark:text-muted-foreground z-12" />
                              </button>
                              
                              {openMenuId === booking.id && !showEditModal && (
                                <>
                                  <div 
                                    className="fixed inset-0 z-5" 
                                    onClick={() => setOpenMenuId(null)}
                                  />
                                  <div className="absolute right-25 -top-5 bg-white dark:bg-card border border-gray-200 dark:border-border rounded-lg shadow-xl z-[9999] min-w-[180px]">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenMenuId(null);
                                        handleEdit(booking);
                                      }}
                                      className="w-full px-3 py-2 text-left text-xs text-gray-700 dark:text-foreground hover:bg-gray-50 dark:hover:bg-accent flex items-center gap-2 transition-colors"
                                    >
                                      <Edit className="w-3 h-3" />
                                      Редактировать
                                    </button>
                                    {canCancel && booking.id && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setOpenMenuId(null);
                                          setBookingToCancel({ 
                                            id: booking.id!, 
                                            roomNumber: booking.roomNumber,
                                            bookedBy: booking.bookedBy
                                          });
                                          setShowCancelDialog(true);
                                        }}
                                        className="w-full px-3 py-2 text-left text-xs text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2 transition-colors"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        Отменить
                                      </button>
                                    )}
                                  </div>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Модальное окно редактирования */}
      {showEditModal && selectedBookingForEdit && (() => {
        const bookingRoom = rooms.find(r => r.id === selectedBookingForEdit.roomId);
        const bookingHotel = bookingRoom ? hotels.find(h => h.id === bookingRoom.hotelId) : null;
        // Используем hotelName из бронирования, если отель не найден через bookingRoom
        // Игнорируем "N/A" как невалидное значение
        const hotelNameFromBooking = selectedBookingForEdit.hotelName && selectedBookingForEdit.hotelName !== "N/A" 
          ? selectedBookingForEdit.hotelName 
          : undefined;
        const hotelName = bookingHotel?.name || hotelNameFromBooking || undefined;
        return (
          <BookingFormModal
            isOpen={showEditModal}
            onClose={() => {
              setShowEditModal(false);
              setSelectedBookingForEdit(null);
            }}
            onSubmit={handleSaveEdit}
            initialData={{
              checkIn: selectedBookingForEdit.checkIn.split('T')[0],
              checkOut: selectedBookingForEdit.checkOut.split('T')[0],
              guests: selectedBookingForEdit.guests || [],
              email: selectedBookingForEdit.email || '',
              phone: selectedBookingForEdit.phone || '',
              notes: selectedBookingForEdit.notes || '',
              manualUserName: selectedBookingForEdit.bookedBy || '',
              manualUserPhone: selectedBookingForEdit.phone || '',
              includeManager: (currentUser?.role === 'manager' || currentUser?.role === 'developer') && 
                (selectedBookingForEdit.guests || []).some(g => g.name === currentUser?.name),
            }}
            room={bookingRoom || undefined}
            hotelName={hotelName}
            currentUser={currentUser}
            mode="edit"
            excludeBookingId={selectedBookingForEdit.id}
          />
        );
      })()}

      {/* Модальное окно подтверждения отмены бронирования */}
      <ConfirmCancelBookingDialog
        isOpen={showCancelDialog}
        onClose={() => {
          setShowCancelDialog(false);
          setBookingToCancel(null);
        }}
        onConfirm={handleConfirmCancel}
        roomNumber={bookingToCancel?.roomNumber}
        bookedBy={bookingToCancel?.bookedBy}
        isSubmitting={isCanceling}
      />
    </div>
  );
}
