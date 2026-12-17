"use client";

import {
  FormEvent,
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useRouter,
  useSearchParams,
} from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type TutorProfile = {
  id: string;
  user_id: string;
  headline: string | null;
  teaching_bio: string | null;
  subjects: string[] | null;
  teaching_mode: string | null;
  hourly_rate: number | null;
  average_rating: number | null;
  total_reviews: number | null;
  total_sessions: number | null;
  verification_status: string;
  is_accepting_students: boolean;
};

type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  university: string | null;
  study_program: string | null;
  location_name: string | null;
};

type TutorService = {
  id: string;
  tutor_id: string;
  title: string;
  description: string | null;
  service_type: string;
  method: string;
  duration_minutes: number;
  price: number;
  max_participants: number | null;
  is_active: boolean;
};

type AvailabilityRow = {
  start_time: string;
  end_time: string;
};

type BookedSlot = {
  scheduled_start_at: string;
  scheduled_end_at: string;
};

type TimeSlot = {
  start: Date;
  end: Date;
  label: string;
};

const DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDateLong(date: Date) {
  return `${date.getDate()} ${
    MONTH_NAMES[date.getMonth()]
  } ${date.getFullYear()}`;
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function formatDateShort(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(
    date.getMonth() + 1,
  ).padStart(2, "0");
  const day = String(
    date.getDate(),
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function startOfDay(date: Date) {
  const result = new Date(date);

  result.setHours(0, 0, 0, 0);

  return result;
}

function isSameDay(
  first: Date,
  second: Date,
) {
  return (
    getDateKey(first) ===
    getDateKey(second)
  );
}

function combineDateAndTime(
  date: Date,
  time: string,
) {
  const [hours, minutes] = time
    .slice(0, 5)
    .split(":")
    .map(Number);

  const result = new Date(date);

  result.setHours(
    hours || 0,
    minutes || 0,
    0,
    0,
  );

  return result;
}

function parseTimeToMinutes(
  time: string,
) {
  const [hours, minutes] = time
    .slice(0, 5)
    .split(":")
    .map(Number);

  return hours * 60 + minutes;
}

function normalizeTime(value: string) {
  return value.slice(0, 5);
}

function isOverlapping(
  start: Date,
  end: Date,
  bookedStart: Date,
  bookedEnd: Date,
) {
  return (
    start < bookedEnd &&
    end > bookedStart
  );
}

function generateSlots(
  selectedDate: Date,
  durationMinutes: number,
  availability: AvailabilityRow[],
  bookedSlots: BookedSlot[],
) {
  const slots: TimeSlot[] = [];

  const now = new Date();

  for (const range of availability) {
    const startMinutes =
      parseTimeToMinutes(
        normalizeTime(
          range.start_time,
        ),
      );

    const endMinutes =
      parseTimeToMinutes(
        normalizeTime(
          range.end_time,
        ),
      );

    if (endMinutes <= startMinutes) {
      continue;
    }

    for (
      let minute = startMinutes;
      minute + durationMinutes <=
        endMinutes;
      minute += 30
    ) {
      const hours = Math.floor(
        minute / 60,
      );

      const minutes = minute % 60;

      const slotStart = new Date(
        selectedDate,
      );

      slotStart.setHours(
        hours,
        minutes,
        0,
        0,
      );

      const slotEnd = new Date(
        slotStart,
      );

      slotEnd.setMinutes(
        slotEnd.getMinutes() +
          durationMinutes,
      );

      if (slotStart <= now) {
        continue;
      }

      const availabilityStart =
        combineDateAndTime(
          selectedDate,
          range.start_time,
        );

      const availabilityEnd =
        combineDateAndTime(
          selectedDate,
          range.end_time,
        );

      if (
        slotStart <
          availabilityStart ||
        slotEnd > availabilityEnd
      ) {
        continue;
      }

      const hasConflict =
        bookedSlots.some(
          (booking) => {
            const bookedStart =
              new Date(
                booking.scheduled_start_at,
              );

            const bookedEnd =
              new Date(
                booking.scheduled_end_at,
              );

            return isOverlapping(
              slotStart,
              slotEnd,
              bookedStart,
              bookedEnd,
            );
          },
        );

      if (hasConflict) {
        continue;
      }

      slots.push({
        start: slotStart,
        end: slotEnd,
        label: `${formatTime(
          slotStart,
        )}–${formatTime(slotEnd)}`,
      });
    }
  }

  const uniqueSlots = Array.from(
    new Map(
      slots.map((slot) => [
        slot.start.getTime(),
        slot,
      ]),
    ).values(),
  );

  return uniqueSlots.sort(
    (a, b) =>
      a.start.getTime() -
      b.start.getTime(),
  );
}

function getCalendarDays(
  monthDate: Date,
) {
  const year =
    monthDate.getFullYear();

  const month =
    monthDate.getMonth();

  const firstDay = new Date(
    year,
    month,
    1,
  );

  const firstWeekday =
    firstDay.getDay();

  const daysInMonth =
    new Date(
      year,
      month + 1,
      0,
    ).getDate();

  const totalCells =
    Math.ceil(
      (firstWeekday +
        daysInMonth) /
        7,
    ) * 7;

  const days: Date[] = [];

  for (
    let index = 0;
    index < totalCells;
    index++
  ) {
    days.push(
      new Date(
        year,
        month,
        index -
          firstWeekday +
          1,
      ),
    );
  }

  return days;
}

function getLocalDateRange(
  date: Date,
) {
  const start = new Date(date);

  start.setHours(
    0,
    0,
    0,
    0,
  );

  const end = new Date(date);

  end.setHours(
    23,
    59,
    59,
    999,
  );

  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

function getMethodLabel(
  method: string,
) {
  switch (method) {
    case "online":
      return "Online";

    case "offline":
      return "Luring";

    case "hybrid":
      return "Online / Luring";

    default:
      return method;
  }
}

function getMethodDescription(
  method: string,
) {
  switch (method) {
    case "online":
      return "Belajar melalui platform online.";

    case "offline":
      return "Bertemu langsung di lokasi yang disepakati.";

    case "hybrid":
      return "Pilih online atau bertemu langsung.";

    default:
      return "";
  }
}

function isMethodAvailable(
  serviceMethod: string,
  selectedMethod: string,
) {
  if (serviceMethod === "hybrid") {
    return (
      selectedMethod ===
        "online" ||
      selectedMethod ===
        "offline"
    );
  }

  return (
    serviceMethod ===
    selectedMethod
  );
}

function CalendarIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect
        x="3"
        y="4"
        width="18"
        height="17"
        rx="2"
      />
      <line
        x1="16"
        y1="2"
        x2="16"
        y2="6"
      />
      <line
        x1="8"
        y1="2"
        x2="8"
        y2="6"
      />
      <line
        x1="3"
        y1="10"
        x2="21"
        y2="10"
      />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
      />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle
        cx="12"
        cy="10"
        r="2.5"
      />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path d="m12 2 3.09 6.26 6.91 1-5 4.87L18.18 21 12 17.77 5.82 21 7 14.13l-5-4.87 6.91-1L12 2Z" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
      />
      <line
        x1="12"
        y1="11"
        x2="12"
        y2="16"
      />
      <line
        x1="12"
        y1="8"
        x2="12.01"
        y2="8"
      />
    </svg>
  );
}

function BookingContent() {
  const router = useRouter();

  const searchParams =
    useSearchParams();

  const supabase = useMemo(
    () => createClient(),
    [],
  );

  const tutorId =
    searchParams.get("tutor");

  const serviceId =
    searchParams.get("service");

  const [loading, setLoading] =
    useState(true);

  const [loadingSlots, setLoadingSlots] =
    useState(false);

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState("");

  const [slotError, setSlotError] =
    useState("");

  const [tutor, setTutor] =
    useState<TutorProfile | null>(
      null,
    );

  const [profile, setProfile] =
    useState<Profile | null>(
      null,
    );

  const [services, setServices] =
    useState<TutorService[]>([]);

  const [
    selectedServiceId,
    setSelectedServiceId,
  ] = useState(
    serviceId || "",
  );

  const [selectedDate, setSelectedDate] =
    useState<Date>(() => {
      const today = new Date();

      today.setHours(
        0,
        0,
        0,
        0,
      );

      return today;
    });

  const [
    calendarMonth,
    setCalendarMonth,
  ] = useState<Date>(() => {
    const today = new Date();

    return new Date(
      today.getFullYear(),
      today.getMonth(),
      1,
    );
  });

  const [
    availability,
    setAvailability,
  ] = useState<
    AvailabilityRow[]
  >([]);

  const [
    bookedSlots,
    setBookedSlots,
  ] = useState<BookedSlot[]>(
    [],
  );

  const [
    selectedSlot,
    setSelectedSlot,
  ] = useState<TimeSlot | null>(
    null,
  );

  const [method, setMethod] =
    useState<
      "online" | "offline"
    >("online");

  const [
    locationName,
    setLocationName,
  ] = useState("");

  const [notes, setNotes] =
    useState("");

  const selectedService = useMemo(
    () =>
      services.find(
        (service) =>
          service.id ===
          selectedServiceId,
      ) || null,
    [
      services,
      selectedServiceId,
    ],
  );

  const calendarDays = useMemo(
    () =>
      getCalendarDays(
        calendarMonth,
      ),
    [calendarMonth],
  );

  const availableSlots = useMemo(
    () => {
      if (!selectedService) {
        return [];
      }

      return generateSlots(
        selectedDate,
        selectedService.duration_minutes,
        availability,
        bookedSlots,
      );
    },
    [
      selectedDate,
      selectedService,
      availability,
      bookedSlots,
    ],
  );

  const isToday = isSameDay(
    selectedDate,
    new Date(),
  );

  const canGoPreviousMonth =
    useMemo(() => {
      const now = new Date();

      return (
        calendarMonth.getFullYear() >
          now.getFullYear() ||
        (calendarMonth.getFullYear() ===
          now.getFullYear() &&
          calendarMonth.getMonth() >
            now.getMonth())
      );
    }, [calendarMonth]);

  useEffect(() => {
    if (!tutorId) {
      setError(
        "Tutor belum dipilih.",
      );

      setLoading(false);

      return;
    }

    loadBookingData();
  }, [tutorId]);

  useEffect(() => {
    if (
      !tutorId ||
      !selectedService ||
      !selectedDate
    ) {
      return;
    }

    loadSlots();
  }, [
    tutorId,
    selectedDate,
    selectedService?.id,
    selectedService?.duration_minutes,
  ]);

  useEffect(() => {
    if (!selectedService) {
      return;
    }

    if (
      selectedService.method ===
      "offline"
    ) {
      setMethod("offline");
      return;
    }

    setMethod("online");
  }, [selectedService]);

  useEffect(() => {
    if (
      selectedSlot &&
      !availableSlots.some(
        (slot) =>
          slot.start.getTime() ===
          selectedSlot.start.getTime(),
      )
    ) {
      setSelectedSlot(null);
    }
  }, [
    availableSlots,
    selectedSlot,
  ]);

  async function loadBookingData() {
    if (!tutorId) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      if (!user) {
        router.push(
          `/login?redirectTo=${encodeURIComponent(
            `/booking?tutor=${tutorId}${
              serviceId
                ? `&service=${serviceId}`
                : ""
            }`,
          )}`,
        );

        return;
      }

      const {
        data: tutorRows,
        error: tutorError,
      } = await supabase
        .from("tutor_profiles")
        .select(
          `
            id,
            user_id,
            headline,
            teaching_bio,
            subjects,
            teaching_mode,
            hourly_rate,
            average_rating,
            total_reviews,
            total_sessions,
            verification_status,
            is_accepting_students
          `,
        )
        .eq("id", tutorId)
        .eq(
          "verification_status",
          "approved",
        )
        .eq(
          "is_accepting_students",
          true,
        )
        .limit(1);

      if (tutorError) {
        throw tutorError;
      }

      const tutorData =
        tutorRows?.[0] ?? null;

      if (!tutorData) {
        throw new Error(
          "Tutor tidak ditemukan atau sedang tidak menerima siswa.",
        );
      }

      if (
        tutorData.user_id ===
        user.id
      ) {
        throw new Error(
          "Kamu tidak dapat melakukan booking dengan akunmu sendiri.",
        );
      }

      setTutor(tutorData);

      const {
        data: profileRows,
        error: profileError,
      } = await supabase
        .from("profiles")
        .select(
          `
            id,
            full_name,
            avatar_url,
            university,
            study_program,
            location_name
          `,
        )
        .eq(
          "id",
          tutorData.user_id,
        )
        .limit(1);

      if (profileError) {
        throw profileError;
      }

      setProfile(
        profileRows?.[0] ??
          null,
      );

      const {
        data: serviceData,
        error: serviceError,
      } = await supabase
        .from("tutor_services")
        .select(
          `
            id,
            tutor_id,
            title,
            description,
            service_type,
            method,
            duration_minutes,
            price,
            max_participants,
            is_active
          `,
        )
        .eq(
          "tutor_id",
          tutorId,
        )
        .eq(
          "is_active",
          true,
        )
        .order("price", {
          ascending: true,
        });

      if (serviceError) {
        throw serviceError;
      }

      const activeServices =
        (serviceData ||
          []) as TutorService[];

      setServices(
        activeServices,
      );

      if (
        serviceId &&
        activeServices.some(
          (service) =>
            service.id ===
            serviceId,
        )
      ) {
        setSelectedServiceId(
          serviceId,
        );
      } else if (
        activeServices.length >
        0
      ) {
        setSelectedServiceId(
          activeServices[0].id,
        );
      }
    } catch (err) {
      console.error(
        "BOOKING DATA ERROR:",
        err,
      );

      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memuat data booking.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadSlots() {
    if (
      !tutorId ||
      !selectedService
    ) {
      return;
    }

    setLoadingSlots(true);
    setSlotError("");
    setSelectedSlot(null);

    try {
      /*
       * DATABASE:
       *
       * get_tutor_availability(
       *   p_tutor_id uuid,
       *   p_day_of_week smallint
       * )
       *
       * return:
       *   start_time time
       *   end_time time
       */
      const dayOfWeek =
        selectedDate.getDay();

      const {
        data: availabilityData,
        error: availabilityError,
      } =
        await supabase.rpc(
          "get_tutor_availability",
          {
            p_tutor_id:
              tutorId,
            p_day_of_week:
              dayOfWeek,
          },
        );

      if (availabilityError) {
        throw availabilityError;
      }

      const normalizedAvailability =
        (availabilityData ||
          []) as AvailabilityRow[];

      setAvailability(
        normalizedAvailability,
      );

      /*
       * DATABASE:
       *
       * get_tutor_booked_slots(
       *   p_tutor_id uuid,
       *   p_day_start timestamptz,
       *   p_day_end timestamptz
       * )
       *
       * Bukan p_start_at / p_end_at.
       */
      const dateRange =
        getLocalDateRange(
          selectedDate,
        );

      const {
        data: bookedData,
        error: bookedError,
      } =
        await supabase.rpc(
          "get_tutor_booked_slots",
          {
            p_tutor_id:
              tutorId,
            p_day_start:
              dateRange.start,
            p_day_end:
              dateRange.end,
          },
        );

      if (bookedError) {
        throw bookedError;
      }

      setBookedSlots(
        (bookedData ||
          []) as BookedSlot[],
      );
    } catch (err: any) {
      console.error(
        "BOOKING SLOT ERROR:",
        {
          message: err?.message,
          details: err?.details,
          hint: err?.hint,
          code: err?.code,
          error: err,
        },
      );

      setAvailability([]);
      setBookedSlots([]);

      setSlotError(
        err?.message ||
          err?.details ||
          err?.hint ||
          "Jadwal tutor gagal dimuat.",
      );
    } finally {
      setLoadingSlots(false);
    }
  }

  function handlePreviousMonth() {
    if (
      !canGoPreviousMonth
    ) {
      return;
    }

    setCalendarMonth(
      (current) =>
        new Date(
          current.getFullYear(),
          current.getMonth() -
            1,
          1,
        ),
    );
  }

  function handleNextMonth() {
    setCalendarMonth(
      (current) =>
        new Date(
          current.getFullYear(),
          current.getMonth() +
            1,
          1,
        ),
    );
  }

  function handleDateSelect(
    date: Date,
  ) {
    const today =
      startOfDay(new Date());

    if (date < today) {
      return;
    }

    setSelectedDate(
      startOfDay(date),
    );
  }

  function handleServiceChange(
    service: TutorService,
  ) {
    setSelectedServiceId(
      service.id,
    );

    setSelectedSlot(null);
  }

  function handleMethodChange(
    value:
      | "online"
      | "offline",
  ) {
    setMethod(value);

    if (value === "online") {
      setLocationName("");
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError("");

    if (
      !tutor ||
      !selectedService
    ) {
      setError(
        "Tutor atau paket belajar belum dipilih.",
      );

      return;
    }

    if (!selectedSlot) {
      setError(
        "Pilih tanggal dan jam belajar terlebih dahulu.",
      );

      return;
    }

    if (
      !isMethodAvailable(
        selectedService.method,
        method,
      )
    ) {
      setError(
        "Metode belajar yang dipilih tidak tersedia untuk paket ini.",
      );

      return;
    }

    if (
      method === "offline" &&
      !locationName.trim()
    ) {
      setError(
        "Masukkan lokasi pertemuan untuk sesi luring.",
      );

      return;
    }

    setSubmitting(true);

    try {
      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      if (!user) {
        router.push(
          `/login?redirectTo=${encodeURIComponent(
            window.location.pathname +
              window.location.search,
          )}`,
        );

        return;
      }

      const {
        data,
        error: rpcError,
      } =
        await supabase.rpc(
          "create_booking",
          {
            p_tutor_id:
              tutor.id,

            p_service_id:
              selectedService.id,

            p_scheduled_start_at:
              selectedSlot.start.toISOString(),

            p_scheduled_end_at:
              selectedSlot.end.toISOString(),

            p_method: method,

            p_location_name:
              method ===
              "offline"
                ? locationName.trim()
                : null,

            p_latitude: null,

            p_longitude: null,

            p_notes:
              notes.trim() ||
              null,

            p_time_zone:
              Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
        );

      if (rpcError) {
        throw rpcError;
      }

      if (!data) {
        throw new Error(
          "Booking gagal dibuat.",
        );
      }

      router.push(
        `/booking/${data}`,
      );
    } catch (err) {
      console.error(
        "CREATE BOOKING ERROR:",
        err,
      );

      setError(
        err instanceof Error
          ? err.message
          : "Booking gagal dibuat. Silakan coba lagi.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#11110f] text-[#f3f0e8]">
        <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-6">
          <div className="text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-[#d6c7a1]" />

            <p className="text-sm text-white/50">
              Menyiapkan halaman booking...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (
    error &&
    !tutor
  ) {
    return (
      <main className="min-h-screen bg-[#11110f] text-[#f3f0e8]">
        <div className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-6">
          <div className="w-full border border-white/10 bg-[#171714] p-8">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#c9b98c]">
              Booking
            </p>

            <h1 className="font-serif text-3xl">
              Tidak bisa melanjutkan booking
            </h1>

            <p className="mt-3 text-sm leading-6 text-white/55">
              {error}
            </p>

            <button
              type="button"
              onClick={() =>
                router.back()
              }
              className="mt-7 inline-flex items-center gap-2 border border-white/15 px-5 py-3 text-sm font-medium text-white transition hover:border-white/30 hover:bg-white/[0.04]"
            >
              <ArrowLeftIcon />
              Kembali
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (
    !tutor ||
    !selectedService
  ) {
    return (
      <main className="min-h-screen bg-[#11110f] text-[#f3f0e8]">
        <div className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-6">
          <div className="w-full border border-white/10 bg-[#171714] p-8">
            <h1 className="font-serif text-3xl">
              Paket belajar belum tersedia
            </h1>

            <p className="mt-3 text-sm leading-6 text-white/55">
              Tutor ini belum memiliki paket
              belajar aktif yang dapat
              dibooking.
            </p>

            <button
              type="button"
              onClick={() =>
                router.back()
              }
              className="mt-7 inline-flex items-center gap-2 border border-white/15 px-5 py-3 text-sm font-medium text-white transition hover:border-white/30 hover:bg-white/[0.04]"
            >
              <ArrowLeftIcon />
              Kembali
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#11110f] text-[#f3f0e8]">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <div className="mb-8">
          <button
            type="button"
            onClick={() =>
              router.back()
            }
            className="mb-7 inline-flex items-center gap-2 text-sm text-white/45 transition hover:text-white"
          >
            <ArrowLeftIcon />
            Kembali ke profil tutor
          </button>

          <div className="max-w-3xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#c9b98c]">
              Booking sesi belajar
            </p>

            <h1 className="font-serif text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">
              Tentukan waktu belajar
              <span className="text-white/35">
                {" "}
                yang cocok.
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/50 sm:text-base">
              Pilih paket, tanggal, dan slot
              yang masih tersedia. Setelah
              diajukan, tutor akan menerima
              permintaan booking kamu.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex gap-3 border border-red-400/20 bg-red-400/[0.06] px-4 py-4 text-sm text-red-100">
            <InfoIcon />

            <p className="leading-6">
              {error}
            </p>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <form
            id="booking-form"
            onSubmit={handleSubmit}
            className="min-w-0"
          >
            <section className="border border-white/10 bg-[#171714]">
              <div className="border-b border-white/10 px-6 py-6 sm:px-8">
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">
                      01
                    </p>

                    <h2 className="mt-2 font-serif text-2xl">
                      Paket belajar
                    </h2>
                  </div>

                  <span className="border border-[#c9b98c]/25 bg-[#c9b98c]/[0.06] px-3 py-1.5 text-xs text-[#d8cca9]">
                    {services.length}{" "}
                    paket
                  </span>
                </div>
              </div>

              <div className="space-y-3 p-6 sm:p-8">
                {services.map(
                  (service) => {
                    const selected =
                      selectedServiceId ===
                      service.id;

                    return (
                      <button
                        key={
                          service.id
                        }
                        type="button"
                        onClick={() =>
                          handleServiceChange(
                            service,
                          )
                        }
                        className={`w-full border p-5 text-left transition ${
                          selected
                            ? "border-[#c9b98c]/70 bg-[#c9b98c]/[0.07]"
                            : "border-white/10 bg-white/[0.015] hover:border-white/20 hover:bg-white/[0.025]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-5">
                          <div className="min-w-0">
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center border ${
                                  selected
                                    ? "border-[#c9b98c] bg-[#c9b98c] text-[#11110f]"
                                    : "border-white/20"
                                }`}
                              >
                                {selected && (
                                  <CheckIcon />
                                )}
                              </span>

                              <h3 className="font-medium text-white">
                                {
                                  service.title
                                }
                              </h3>
                            </div>

                            {service.description && (
                              <p className="mt-3 pl-8 text-sm leading-6 text-white/45">
                                {
                                  service.description
                                }
                              </p>
                            )}

                            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 pl-8 text-xs text-white/40">
                              <span>
                                {
                                  service.duration_minutes
                                }{" "}
                                menit
                              </span>

                              <span>
                                {getMethodLabel(
                                  service.method,
                                )}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="text-lg font-semibold text-[#e3d8b8]">
                              {formatRupiah(
                                service.price,
                              )}
                            </p>

                            <p className="mt-1 text-xs text-white/35">
                              per sesi
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  },
                )}
              </div>
            </section>

            <section className="mt-6 border border-white/10 bg-[#171714]">
              <div className="border-b border-white/10 px-6 py-6 sm:px-8">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">
                  02
                </p>

                <h2 className="mt-2 font-serif text-2xl">
                  Pilih tanggal
                </h2>

                <p className="mt-2 text-sm text-white/45">
                  Pilih hari yang sesuai
                  dengan jadwal mengajar tutor.
                </p>
              </div>

              <div className="p-6 sm:p-8">
                <div className="mb-5 flex items-center justify-between">
                  <p className="font-serif text-xl">
                    {
                      MONTH_NAMES[
                        calendarMonth.getMonth()
                      ]
                    }{" "}
                    {calendarMonth.getFullYear()}
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={
                        handlePreviousMonth
                      }
                      disabled={
                        !canGoPreviousMonth
                      }
                      className="flex h-9 w-9 items-center justify-center border border-white/10 text-white/60 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-20"
                      aria-label="Bulan sebelumnya"
                    >
                      <ChevronLeftIcon />
                    </button>

                    <button
                      type="button"
                      onClick={
                        handleNextMonth
                      }
                      className="flex h-9 w-9 items-center justify-center border border-white/10 text-white/60 transition hover:border-white/25 hover:text-white"
                      aria-label="Bulan berikutnya"
                    >
                      <ChevronRightIcon />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 border-l border-t border-white/10">
                  {[
                    "Min",
                    "Sen",
                    "Sel",
                    "Rab",
                    "Kam",
                    "Jum",
                    "Sab",
                  ].map(
                    (day) => (
                      <div
                        key={day}
                        className="border-b border-r border-white/10 px-2 py-3 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-white/30"
                      >
                        {day}
                      </div>
                    ),
                  )}

                  {calendarDays.map(
                    (date) => {
                      const currentMonth =
                        date.getMonth() ===
                        calendarMonth.getMonth();

                      const today =
                        startOfDay(
                          new Date(),
                        );

                      const past =
                        date < today;

                      const selected =
                        isSameDay(
                          date,
                          selectedDate,
                        );

                      const todayDate =
                        isSameDay(
                          date,
                          new Date(),
                        );

                      return (
                        <button
                          key={getDateKey(
                            date,
                          )}
                          type="button"
                          disabled={
                            past ||
                            !currentMonth
                          }
                          onClick={() =>
                            handleDateSelect(
                              date,
                            )
                          }
                          className={`relative min-h-[58px] border-b border-r border-white/10 p-2 text-left transition ${
                            !currentMonth
                              ? "cursor-default bg-white/[0.008] text-white/10"
                              : past
                                ? "cursor-not-allowed text-white/15"
                                : selected
                                  ? "bg-[#c9b98c] text-[#11110f]"
                                  : "text-white/65 hover:bg-white/[0.04] hover:text-white"
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 items-center justify-center text-sm ${
                              selected
                                ? "font-semibold"
                                : ""
                            }`}
                          >
                            {date.getDate()}
                          </span>

                          {todayDate &&
                            currentMonth &&
                            !selected && (
                              <span className="absolute bottom-2 left-2 h-1 w-1 rounded-full bg-[#c9b98c]" />
                            )}
                        </button>
                      );
                    },
                  )}
                </div>

                <div className="mt-5 flex items-center gap-3 text-xs text-white/40">
                  <CalendarIcon />

                  <span>
                    Dipilih:{" "}
                    <span className="text-white/75">
                      {formatDateLong(
                        selectedDate,
                      )}
                    </span>
                  </span>

                  {isToday && (
                    <span className="border border-[#c9b98c]/20 bg-[#c9b98c]/[0.05] px-2 py-1 text-[10px] uppercase tracking-[0.1em] text-[#c9b98c]">
                      Hari ini
                    </span>
                  )}
                </div>
              </div>
            </section>

            <section className="mt-6 border border-white/10 bg-[#171714]">
              <div className="border-b border-white/10 px-6 py-6 sm:px-8">
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">
                      03
                    </p>

                    <h2 className="mt-2 font-serif text-2xl">
                      Pilih jam
                    </h2>

                    <p className="mt-2 text-sm text-white/45">
                      Hanya slot yang berada
                      dalam jadwal tutor dan
                      belum terisi yang
                      ditampilkan.
                    </p>
                  </div>

                  {selectedService && (
                    <div className="hidden border border-white/10 px-3 py-2 text-right sm:block">
                      <p className="text-[10px] uppercase tracking-[0.12em] text-white/30">
                        Durasi
                      </p>

                      <p className="mt-1 text-sm text-white/70">
                        {
                          selectedService.duration_minutes
                        }{" "}
                        menit
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-6 sm:p-8">
                {loadingSlots ? (
                  <div className="flex min-h-[180px] items-center justify-center">
                    <div className="text-center">
                      <div className="mx-auto mb-4 h-7 w-7 animate-spin rounded-full border-2 border-white/10 border-t-[#c9b98c]" />

                      <p className="text-sm text-white/45">
                        Mengecek jadwal
                        tutor...
                      </p>
                    </div>
                  </div>
                ) : slotError ? (
                  <div className="border border-red-400/20 bg-red-400/[0.04] p-5">
                    <p className="text-sm leading-6 text-red-100">
                      {slotError}
                    </p>
                  </div>
                ) : availability.length ===
                  0 ? (
                  <div className="border border-white/10 bg-white/[0.015] p-7 text-center">
                    <div className="flex justify-center text-white/30">
                      <ClockIcon />
                    </div>

                    <h3 className="mt-4 font-serif text-xl">
                      Tidak ada jadwal mengajar
                    </h3>

                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/40">
                      Tutor belum membuka
                      jadwal pada{" "}
                      {
                        DAY_NAMES[
                          selectedDate.getDay()
                        ]
                      }{" "}
                      ini.
                    </p>
                  </div>
                ) : availableSlots.length ===
                  0 ? (
                  <div className="border border-white/10 bg-white/[0.015] p-7 text-center">
                    <div className="flex justify-center text-white/30">
                      <ClockIcon />
                    </div>

                    <h3 className="mt-4 font-serif text-xl">
                      Semua slot sudah
                      penuh
                    </h3>

                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/40">
                      Tidak ada slot yang
                      bisa digunakan pada
                      tanggal ini. Silakan
                      pilih tanggal lain.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mb-5 flex items-center justify-between">
                      <p className="text-sm text-white/50">
                        {
                          availableSlots.length
                        }{" "}
                        slot tersedia
                      </p>

                      <p className="text-xs text-white/30">
                        {formatDateShort(
                          selectedDate,
                        )}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                      {availableSlots.map(
                        (slot) => {
                          const selected =
                            selectedSlot?.start.getTime() ===
                            slot.start.getTime();

                          return (
                            <button
                              key={slot.start.toISOString()}
                              type="button"
                              onClick={() =>
                                setSelectedSlot(
                                  slot,
                                )
                              }
                              className={`border px-4 py-4 text-center text-sm transition ${
                                selected
                                  ? "border-[#c9b98c] bg-[#c9b98c] text-[#11110f]"
                                  : "border-white/10 bg-white/[0.015] text-white/70 hover:border-white/25 hover:bg-white/[0.04] hover:text-white"
                              }`}
                            >
                              {
                                slot.label
                              }
                            </button>
                          );
                        },
                      )}
                    </div>
                  </>
                )}
              </div>
            </section>

            <section className="mt-6 border border-white/10 bg-[#171714]">
              <div className="border-b border-white/10 px-6 py-6 sm:px-8">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">
                  04
                </p>

                <h2 className="mt-2 font-serif text-2xl">
                  Metode belajar
                </h2>
              </div>

              <div className="space-y-3 p-6 sm:p-8">
                {(
                  [
                    "online",
                    "offline",
                  ] as const
                ).map(
                  (option) => {
                    const enabled =
                      isMethodAvailable(
                        selectedService.method,
                        option,
                      );

                    const selected =
                      method === option;

                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={
                          !enabled
                        }
                        onClick={() =>
                          handleMethodChange(
                            option,
                          )
                        }
                        className={`w-full border p-5 text-left transition ${
                          !enabled
                            ? "cursor-not-allowed border-white/5 opacity-30"
                            : selected
                              ? "border-[#c9b98c]/60 bg-[#c9b98c]/[0.06]"
                              : "border-white/10 hover:border-white/20 hover:bg-white/[0.02]"
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              selected
                                ? "border-[#c9b98c] bg-[#c9b98c]"
                                : "border-white/20"
                            }`}
                          >
                            {selected && (
                              <span className="h-2 w-2 rounded-full bg-[#11110f]" />
                            )}
                          </span>

                          <div>
                            <h3 className="font-medium text-white">
                              {getMethodLabel(
                                option,
                              )}
                            </h3>

                            <p className="mt-1 text-sm leading-6 text-white/40">
                              {getMethodDescription(
                                option,
                              )}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  },
                )}
              </div>
            </section>

            {method ===
              "offline" && (
              <section className="mt-6 border border-white/10 bg-[#171714]">
                <div className="border-b border-white/10 px-6 py-6 sm:px-8">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">
                    Lokasi
                  </p>

                  <h2 className="mt-2 font-serif text-2xl">
                    Tentukan tempat
                    bertemu
                  </h2>
                </div>

                <div className="p-6 sm:p-8">
                  <label
                    htmlFor="location"
                    className="mb-3 block text-sm font-medium text-white/80"
                  >
                    Lokasi pertemuan
                  </label>

                  <div className="relative">
                    <div className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/35">
                      <MapPinIcon />
                    </div>

                    <input
                      id="location"
                      type="text"
                      value={
                        locationName
                      }
                      onChange={(
                        event,
                      ) =>
                        setLocationName(
                          event.target
                            .value,
                        )
                      }
                      placeholder="Contoh: Perpustakaan kampus"
                      className="w-full border border-white/10 bg-white/[0.02] px-12 py-3.5 text-sm text-white outline-none placeholder:text-white/25 focus:border-[#c9b98c]/50"
                    />
                  </div>

                  <div className="mt-4 flex gap-3 border border-[#c9b98c]/15 bg-[#c9b98c]/[0.04] p-4">
                    <div className="shrink-0 text-[#c9b98c]">
                      <InfoIcon />
                    </div>

                    <p className="text-xs leading-5 text-white/45">
                      Demi keamanan,
                      gunakan lokasi
                      umum seperti
                      perpustakaan,
                      area kampus,
                      coworking space,
                      atau tempat
                      publik lainnya.
                      Hindari
                      membagikan alamat
                      rumah pribadi.
                    </p>
                  </div>
                </div>
              </section>
            )}

            <section className="mt-6 border border-white/10 bg-[#171714]">
              <div className="border-b border-white/10 px-6 py-6 sm:px-8">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">
                  Catatan
                </p>

                <h2 className="mt-2 font-serif text-2xl">
                  Ada yang ingin
                  disampaikan?
                </h2>
              </div>

              <div className="p-6 sm:p-8">
                <label
                  htmlFor="notes"
                  className="mb-3 block text-sm font-medium text-white/80"
                >
                  Catatan untuk tutor{" "}
                  <span className="font-normal text-white/30">
                    (opsional)
                  </span>
                </label>

                <textarea
                  id="notes"
                  value={notes}
                  onChange={(event) =>
                    setNotes(
                      event.target.value,
                    )
                  }
                  rows={5}
                  maxLength={1000}
                  placeholder="Contoh: Saya ingin fokus memahami materi regresi linear sebelum ujian."
                  className="w-full resize-none border border-white/10 bg-white/[0.02] px-4 py-3.5 text-sm leading-6 text-white outline-none placeholder:text-white/25 focus:border-[#c9b98c]/50"
                />

                <div className="mt-2 text-right text-[11px] text-white/25">
                  {notes.length}/1000
                </div>
              </div>
            </section>
          </form>

          <aside className="lg:sticky lg:top-6 lg:h-fit">
            <div className="border border-white/10 bg-[#171714]">
              <div className="border-b border-white/10 p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/35">
                  Ringkasan booking
                </p>

                <div className="mt-5 flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#24241f]">
                    {profile?.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={
                          profile.avatar_url
                        }
                        alt={
                          profile.full_name ||
                          "Tutor"
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="font-serif text-lg text-[#c9b98c]">
                        {(
                          profile?.full_name ||
                          "T"
                        )
                          .charAt(
                            0,
                          )
                          .toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate font-medium text-white">
                      {profile?.full_name ||
                        "Tutor Naik Kelas"}
                    </h2>

                    <p className="mt-1 truncate text-xs text-white/40">
                      {profile?.university ||
                        "Peserta belajar"}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/45">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="text-[#c9b98c]">
                      <StarIcon />
                    </span>

                    {Number(
                      tutor.average_rating ||
                        0,
                    ).toFixed(1)}

                    <span className="text-white/25">
                      (
                      {tutor.total_reviews ||
                        0}
                      )
                    </span>
                  </span>

                  <span>
                    {tutor.total_sessions ||
                      0}{" "}
                    sesi
                  </span>
                </div>
              </div>

              <div className="space-y-5 p-6">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
                    Paket
                  </p>

                  <p className="mt-2 text-sm font-medium text-white/80">
                    {
                      selectedService.title
                    }
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="border border-white/10 bg-white/[0.015] p-4">
                    <div className="mb-2 text-white/30">
                      <CalendarIcon />
                    </div>

                    <p className="text-[10px] uppercase tracking-[0.1em] text-white/25">
                      Tanggal
                    </p>

                    <p className="mt-1 text-sm text-white/75">
                      {formatDateShort(
                        selectedDate,
                      )}
                    </p>
                  </div>

                  <div className="border border-white/10 bg-white/[0.015] p-4">
                    <div className="mb-2 text-white/30">
                      <ClockIcon />
                    </div>

                    <p className="text-[10px] uppercase tracking-[0.1em] text-white/25">
                      Jam
                    </p>

                    <p className="mt-1 text-sm text-white/75">
                      {selectedSlot
                        ? formatTime(
                            selectedSlot.start,
                          )
                        : "Belum dipilih"}
                    </p>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-white/40">
                      Harga sesi
                    </span>

                    <span className="text-white/75">
                      {formatRupiah(
                        selectedService.price,
                      )}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="text-white/40">
                      Biaya platform
                    </span>

                    <span className="text-white/50">
                      Rp0
                    </span>
                  </div>

                  <div className="mt-5 flex items-end justify-between border-t border-white/10 pt-5">
                    <span className="text-sm text-white/45">
                      Total
                    </span>

                    <span className="font-serif text-2xl text-[#e3d8b8]">
                      {formatRupiah(
                        selectedService.price,
                      )}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  form="booking-form"
                  disabled={
                    submitting ||
                    !selectedSlot ||
                    (method ===
                      "offline" &&
                      !locationName.trim())
                  }
                  className="flex w-full items-center justify-center gap-2 bg-[#d7c79e] px-5 py-4 text-sm font-semibold text-[#151511] transition hover:bg-[#e4d6b1] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {submitting ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#151511]/20 border-t-[#151511]" />
                      Mengajukan
                      booking...
                    </>
                  ) : (
                    "Ajukan booking"
                  )}
                </button>

                <p className="text-center text-[11px] leading-5 text-white/25">
                  Dengan mengajukan booking,
                  kamu mengirim permintaan
                  sesi kepada tutor. Jadwal
                  akan menunggu konfirmasi
                  tutor.
                </p>
              </div>
            </div>

            <div className="mt-4 border border-white/10 bg-[#171714] p-5">
              <div className="flex gap-3">
                <div className="mt-0.5 shrink-0 text-[#c9b98c]">
                  <InfoIcon />
                </div>

                <div>
                  <p className="text-sm font-medium text-white/75">
                    Belum final sampai
                    dikonfirmasi
                  </p>

                  <p className="mt-1 text-xs leading-5 text-white/35">
                    Setelah kamu mengajukan
                    booking, tutor akan
                    menerima permintaan ini.
                    Jangan melakukan pembayaran
                    di luar alur Naik Kelas.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#11110f] text-[#f3f0e8]">
          <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-6">
            <div className="text-center">
              <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-[#d6c7a1]" />

              <p className="text-sm text-white/50">
                Menyiapkan halaman booking...
              </p>
            </div>
          </div>
        </main>
      }
    >
      <BookingContent />
    </Suspense>
  );
}