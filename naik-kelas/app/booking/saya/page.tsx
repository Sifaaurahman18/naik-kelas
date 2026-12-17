"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Booking = {
  id: string;
  user_id: string;
  tutor_id: string;
  service_id: string;
  learning_request_id: string | null;
  scheduled_start_at: string;
  scheduled_end_at: string;
  method: string;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  status: string;
  subtotal: number;
  platform_fee: number;
  discount: number;
  total_amount: number;
  tutor_earning: number;
  requested_at: string;
  confirmed_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

type TutorProfile = {
  id: string;
  user_id: string;
  headline: string | null;
  teaching_bio: string | null;
  subjects: string[] | null;
  teaching_mode: string | null;
  hourly_rate: number | null;
  verification_status: string | null;
  years_experience: number | null;
  average_rating: number | null;
  total_reviews: number | null;
  rating: number | null;
  total_sessions: number | null;
  is_accepting_students: boolean | null;
};

type TutorUserProfile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  university: string | null;
  study_program: string | null;
  location_name: string | null;
};

type TutorService = {
  id: string;
  title: string;
  description: string | null;
  service_type: string;
  method: string;
  duration_minutes: number;
  price: number;
};

type BookingWithDetails =
  Booking & {
    tutor: TutorProfile | null;
    tutorUser: TutorUserProfile | null;
    service: TutorService | null;
  };

type TabKey =
  | "waiting"
  | "upcoming"
  | "history";

function formatRupiah(
  value: number,
) {
  return new Intl.NumberFormat(
    "id-ID",
    {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    },
  ).format(value || 0);
}

function formatDate(
  value: string,
) {
  const date = new Date(value);

  return new Intl.DateTimeFormat(
    "id-ID",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  ).format(date);
}

function formatDateShort(
  value: string,
) {
  const date = new Date(value);

  return new Intl.DateTimeFormat(
    "id-ID",
    {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    },
  ).format(date);
}

function formatTime(
  value: string,
) {
  const date = new Date(value);

  return new Intl.DateTimeFormat(
    "id-ID",
    {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    },
  ).format(date);
}

function getDurationMinutes(
  start: string,
  end: string,
) {
  const startTime =
    new Date(start).getTime();

  const endTime =
    new Date(end).getTime();

  return Math.max(
    0,
    Math.round(
      (endTime - startTime) /
        60000,
    ),
  );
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
      return "Hybrid";

    default:
      return method || "-";
  }
}

function getStatusLabel(
  status: string,
) {
  switch (status) {
    case "requested":
      return "Menunggu konfirmasi";

    case "pending":
      return "Menunggu konfirmasi";

    case "confirmed":
      return "Dikonfirmasi";

    case "paid":
      return "Sudah dibayar";

    case "scheduled":
      return "Terjadwal";

    case "ongoing":
      return "Sedang berlangsung";

    case "completed":
      return "Selesai";

    case "cancelled":
      return "Dibatalkan";

    case "rejected":
      return "Ditolak";

    case "rescheduled":
      return "Dijadwalkan ulang";

    case "no_show":
      return "Tidak hadir";

    case "disputed":
      return "Sengketa";

    case "refunded":
      return "Dikembalikan";

    default:
      return status;
  }
}

function getStatusClass(
  status: string,
) {
  switch (status) {
    case "requested":
    case "pending":
      return "border-[#c9b98c]/30 bg-[#c9b98c]/[0.07] text-[#d8cca9]";

    case "confirmed":
    case "paid":
    case "scheduled":
      return "border-blue-300/20 bg-blue-300/[0.05] text-blue-200";

    case "ongoing":
      return "border-emerald-300/20 bg-emerald-300/[0.05] text-emerald-200";

    case "completed":
      return "border-emerald-300/20 bg-emerald-300/[0.05] text-emerald-200";

    case "rejected":
    case "cancelled":
    case "no_show":
      return "border-red-300/20 bg-red-300/[0.04] text-red-200";

    case "disputed":
      return "border-orange-300/20 bg-orange-300/[0.04] text-orange-200";

    default:
      return "border-white/10 bg-white/[0.03] text-white/50";
  }
}

function getInitial(
  name: string | null | undefined,
) {
  if (!name) {
    return "T";
  }

  return name
    .trim()
    .charAt(0)
    .toUpperCase();
}

function CalendarIcon() {
  return (
    <svg
      width="17"
      height="17"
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
      width="17"
      height="17"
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

function UserIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle
        cx="12"
        cy="8"
        r="3.5"
      />

      <path d="M4.5 21c.8-4 3.2-6 7.5-6s6.7 2 7.5 6" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg
      width="17"
      height="17"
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

function RefreshIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 11a8.1 8.1 0 0 0-15.5-2" />

      <path d="M4 5v4h4" />

      <path d="M4 13a8.1 8.1 0 0 0 15.5 2" />

      <path d="M20 19v-4h-4" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="none"
    >
      <path d="m12 3 2.78 5.63 6.22.9-4.5 4.38 1.06 6.2L12 17.18 6.44 20.1l1.06-6.2L3 9.53l6.22-.9L12 3Z" />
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

function BookingCard({
  booking,
  onDetail,
}: {
  booking: BookingWithDetails;
  onDetail: (
    bookingId: string,
  ) => void;
}) {
  const tutor =
    booking.tutor;

  const tutorUser =
    booking.tutorUser;

  const service =
    booking.service;

  const canReview =
    booking.status ===
    "completed";

  return (
    <article className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#101318] shadow-xl shadow-black/10 transition hover:border-blue-500/20">
      <div className="border-b border-white/[0.08] px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#24241f]">
              {tutorUser?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={
                    tutorUser.avatar_url
                  }
                  alt={
                    tutorUser.full_name ||
                    "Tutor"
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-serif text-lg text-blue-300">
                  {getInitial(
                    tutorUser?.full_name,
                  )}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-medium text-white">
                  {tutorUser?.full_name ||
                    "Tutor Naik Kelas"}
                </h2>

                <span
                  className={`border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${getStatusClass(
                    booking.status,
                  )}`}
                >
                  {getStatusLabel(
                    booking.status,
                  )}
                </span>
              </div>

              <p className="mt-1 text-xs text-white/40">
                {tutorUser?.university ||
                  "Peserta belajar"}
              </p>

              {tutorUser?.study_program && (
                <p className="mt-1 text-xs text-white/30">
                  {
                    tutorUser.study_program
                  }
                </p>
              )}
            </div>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/25">
              Total
            </p>

            <p className="mt-1 font-serif text-xl text-white">
              {formatRupiah(
                Number(
                  booking.total_amount ||
                    booking.subtotal ||
                    0,
                ),
              )}
            </p>
          </div>
        </div>

        {tutor && (
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.06] pt-4">
            <div className="flex items-center gap-1.5 text-xs text-white/40">
              <span className="text-blue-400">
                <StarIcon />
              </span>

              <span>
                {Number(
                  tutor.average_rating ||
                    tutor.rating ||
                    0,
                ).toFixed(1)}
              </span>

              <span className="text-white/20">
                (
                {tutor.total_reviews ||
                  0}
                )
              </span>
            </div>

            <span className="h-3 w-px bg-white/10" />

            <span className="text-xs text-white/35">
              {tutor.total_sessions ||
                0}{" "}
              sesi
            </span>

            {tutor.years_experience !==
              null &&
              tutor.years_experience !==
                undefined && (
                <>
                  <span className="h-3 w-px bg-white/10" />

                  <span className="text-xs text-white/35">
                    {
                      tutor.years_experience
                    }{" "}
                    tahun pengalaman
                  </span>
                </>
              )}
          </div>
        )}
      </div>

      <div className="grid gap-px bg-white/[0.06] sm:grid-cols-2">
        <div className="bg-[#101318] p-5">
          <div className="flex gap-3">
            <div className="mt-0.5 shrink-0 text-white/30">
              <CalendarIcon />
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/25">
                Jadwal
              </p>

              <p className="mt-1 text-sm text-white/80">
                {formatDate(
                  booking.scheduled_start_at,
                )}
              </p>

              <p className="mt-1 text-xs text-white/40">
                {formatTime(
                  booking.scheduled_start_at,
                )}{" "}
                –{" "}
                {formatTime(
                  booking.scheduled_end_at,
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#101318] p-5">
          <div className="flex gap-3">
            <div className="mt-0.5 shrink-0 text-white/30">
              <ClockIcon />
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/25">
                Durasi & metode
              </p>

              <p className="mt-1 text-sm text-white/80">
                {getDurationMinutes(
                  booking.scheduled_start_at,
                  booking.scheduled_end_at,
                )}{" "}
                menit
              </p>

              <p className="mt-1 text-xs text-white/40">
                {getMethodLabel(
                  booking.method,
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 px-5 py-5 sm:px-6">
        <div className="flex gap-3">
          <div className="mt-0.5 shrink-0 text-white/30">
            <UserIcon />
          </div>

          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/25">
              Paket belajar
            </p>

            <p className="mt-1 text-sm text-white/75">
              {service?.title ||
                "Paket belajar"}
            </p>

            {service?.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-white/35">
                {
                  service.description
                }
              </p>
            )}
          </div>
        </div>
      </div>

      {booking.method ===
        "offline" &&
        booking.location_name && (
          <div className="border-t border-white/10 px-5 py-5 sm:px-6">
            <div className="flex gap-3">
              <div className="mt-0.5 shrink-0 text-white/30">
                <MapPinIcon />
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/25">
                  Lokasi
                </p>

                <p className="mt-1 text-sm text-white/70">
                  {
                    booking.location_name
                  }
                </p>
              </div>
            </div>
          </div>
        )}

      {booking.notes && (
        <div className="border-t border-white/10 px-5 py-5 sm:px-6">
          <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-white/25">
            Catatan untuk tutor
          </p>

          <p className="mt-2 text-sm leading-6 text-white/50">
            {booking.notes}
          </p>
        </div>
      )}

      {booking.status ===
        "rejected" && (
        <div className="border-t border-red-300/10 bg-red-300/[0.025] px-5 py-4 sm:px-6">
          <p className="text-xs leading-5 text-red-100/50">
            Tutor menolak permintaan
            booking ini. Kamu dapat memilih
            tutor atau jadwal lain.
          </p>
        </div>
      )}

      {booking.status ===
        "cancelled" && (
        <div className="border-t border-red-300/10 bg-red-300/[0.025] px-5 py-4 sm:px-6">
          <p className="text-xs leading-5 text-red-100/50">
            Booking ini telah dibatalkan.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-white/10 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="text-xs text-white/30">
          Diajukan{" "}
          {formatDateShort(
            booking.requested_at ||
              booking.created_at,
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          {canReview && (
            <button
              type="button"
              onClick={() =>
                onDetail(
                  booking.id,
                )
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#1d4ed8]"
            >
              Beri review
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              onDetail(
                booking.id,
              )
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs font-bold text-white transition hover:border-white/20 hover:bg-white/[0.07]"
          >
            Lihat detail
            <ChevronRightIcon />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function MyBookingsPage() {
  const router = useRouter();

  const supabase = useMemo(
    () => createClient(),
    [],
  );

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    bookings,
    setBookings,
  ] = useState<
    BookingWithDetails[]
  >([]);

  const [
    activeTab,
    setActiveTab,
  ] =
    useState<TabKey>(
      "waiting",
    );

  const loadBookings =
    useCallback(
      async (
        options?: {
          silent?: boolean;
        },
      ) => {
        const silent =
          options?.silent === true;

        if (silent) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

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
              "/login?redirectTo=/booking/saya",
            );

            return;
          }

          const {
            data: bookingData,
            error:
              bookingError,
          } = await supabase
            .from("bookings")
            .select(
              `
                id,
                user_id,
                tutor_id,
                service_id,
                learning_request_id,
                scheduled_start_at,
                scheduled_end_at,
                method,
                location_name,
                latitude,
                longitude,
                notes,
                status,
                subtotal,
                platform_fee,
                discount,
                total_amount,
                tutor_earning,
                requested_at,
                confirmed_at,
                completed_at,
                created_at,
                updated_at
              `,
            )
            .eq(
              "user_id",
              user.id,
            )
            .order(
              "scheduled_start_at",
              {
                ascending: false,
              },
            );

          if (bookingError) {
            throw bookingError;
          }

          const rawBookings =
            (bookingData ||
              []) as Booking[];

          if (
            rawBookings.length ===
            0
          ) {
            setBookings([]);

            return;
          }

          const tutorIds =
            Array.from(
              new Set(
                rawBookings.map(
                  (booking) =>
                    booking.tutor_id,
                ),
              ),
            );

          const serviceIds =
            Array.from(
              new Set(
                rawBookings.map(
                  (booking) =>
                    booking.service_id,
                ),
              ),
            );

          const [
            tutorResult,
            serviceResult,
          ] =
            await Promise.all([
              tutorIds.length > 0
                ? supabase
                    .from(
                      "tutor_profiles",
                    )
                    .select(
                      `
                        id,
                        user_id,
                        headline,
                        teaching_bio,
                        subjects,
                        teaching_mode,
                        hourly_rate,
                        verification_status,
                        years_experience,
                        average_rating,
                        total_reviews,
                        rating,
                        total_sessions,
                        is_accepting_students
                      `,
                    )
                    .in(
                      "id",
                      tutorIds,
                    )
                : Promise.resolve({
                    data: [],
                    error: null,
                  }),

              serviceIds.length > 0
                ? supabase
                    .from(
                      "tutor_services",
                    )
                    .select(
                      `
                        id,
                        title,
                        description,
                        service_type,
                        method,
                        duration_minutes,
                        price
                      `,
                    )
                    .in(
                      "id",
                      serviceIds,
                    )
                : Promise.resolve({
                    data: [],
                    error: null,
                  }),
            ]);

          if (
            tutorResult.error
          ) {
            throw tutorResult.error;
          }

          if (
            serviceResult.error
          ) {
            throw serviceResult.error;
          }

          const tutorRows =
            (tutorResult.data ||
              []) as TutorProfile[];

          const serviceRows =
            (serviceResult.data ||
              []) as TutorService[];

          const tutorMap =
            new Map<
              string,
              TutorProfile
            >();

          for (const tutor of
            tutorRows) {
            tutorMap.set(
              tutor.id,
              tutor,
            );
          }

          const serviceMap =
            new Map<
              string,
              TutorService
            >();

          for (const service of
            serviceRows) {
            serviceMap.set(
              service.id,
              service,
            );
          }

          const tutorUserIds =
            Array.from(
              new Set(
                tutorRows.map(
                  (tutor) =>
                    tutor.user_id,
                ),
              ),
            );

          let tutorUserRows:
            TutorUserProfile[] =
            [];

          if (
            tutorUserIds.length >
            0
          ) {
            const {
              data,
              error:
                profileError,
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
              .in(
                "id",
                tutorUserIds,
              );

            if (profileError) {
              throw profileError;
            }

            tutorUserRows =
              (data ||
                []) as TutorUserProfile[];
          }

          const tutorUserMap =
            new Map<
              string,
              TutorUserProfile
            >();

          for (const profile of
            tutorUserRows) {
            tutorUserMap.set(
              profile.id,
              profile,
            );
          }

          const enriched =
            rawBookings.map(
              (booking) => {
                const tutor =
                  tutorMap.get(
                    booking.tutor_id,
                  ) || null;

                const tutorUser =
                  tutor
                    ? tutorUserMap.get(
                        tutor.user_id,
                      ) || null
                    : null;

                const service =
                  serviceMap.get(
                    booking.service_id,
                  ) || null;

                return {
                  ...booking,
                  tutor,
                  tutorUser,
                  service,
                };
              },
            );

          setBookings(
            enriched,
          );
        } catch (err) {
          console.error(
            "MY BOOKINGS ERROR:",
            err,
          );

          setError(
            err instanceof Error
              ? err.message
              : "Booking saya gagal dimuat.",
          );
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      [router, supabase],
    );

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const waitingBookings =
    useMemo(
      () =>
        bookings
          .filter(
            (booking) =>
              booking.status ===
                "requested" ||
              booking.status ===
                "pending",
          )
          .sort(
            (a, b) =>
              new Date(
                a.scheduled_start_at,
              ).getTime() -
              new Date(
                b.scheduled_start_at,
              ).getTime(),
          ),
      [bookings],
    );

  const upcomingBookings =
    useMemo(
      () =>
        bookings
          .filter(
            (booking) =>
              booking.status ===
                "confirmed" ||
              booking.status ===
                "paid" ||
              booking.status ===
                "scheduled" ||
              booking.status ===
                "ongoing",
          )
          .sort(
            (a, b) =>
              new Date(
                a.scheduled_start_at,
              ).getTime() -
              new Date(
                b.scheduled_start_at,
              ).getTime(),
          ),
      [bookings],
    );

  const historyBookings =
    useMemo(
      () =>
        bookings
          .filter(
            (booking) =>
              booking.status ===
                "completed" ||
              booking.status ===
                "cancelled" ||
              booking.status ===
                "rejected" ||
              booking.status ===
                "rescheduled" ||
              booking.status ===
                "no_show" ||
              booking.status ===
                "disputed" ||
              booking.status ===
                "refunded",
          )
          .sort(
            (a, b) =>
              new Date(
                b.scheduled_start_at,
              ).getTime() -
              new Date(
                a.scheduled_start_at,
              ).getTime(),
          ),
      [bookings],
    );

  const activeBookings =
    activeTab === "waiting"
      ? waitingBookings
      : activeTab ===
          "upcoming"
        ? upcomingBookings
        : historyBookings;

  const completedCount =
    bookings.filter(
      (booking) =>
        booking.status ===
        "completed",
    ).length;

  function handleDetail(
    bookingId: string,
  ) {
    router.push(
      `/booking/${bookingId}`,
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#090b0f] text-white">
        <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-6">
          <div className="text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-blue-400" />

            <p className="text-sm text-white/45">
              Memuat booking kamu...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-[#090b0f] text-white">
        <div className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-6">
          <div className="w-full rounded-3xl border border-white/[0.08] bg-[#101318] p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">
              Booking saya
            </p>

            <h1 className="mt-3 font-serif text-3xl">
              Booking tidak dapat
              dimuat
            </h1>

            <p className="mt-3 text-sm leading-6 text-white/45">
              {error}
            </p>

            <div className="mt-7 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() =>
                  loadBookings()
                }
                className="inline-flex items-center justify-center rounded-xl bg-[#2563eb] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1d4ed8]"
              >
                Coba lagi
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard",
                  )
                }
                className="inline-flex items-center justify-center gap-2 border border-white/10 px-5 py-3 text-sm text-white/65 transition hover:border-white/25 hover:text-white"
              >
                <ArrowLeftIcon />
                Dashboard
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090b0f] text-white">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <div className="mb-8">
          <div className="mb-5 flex items-center justify-between">
            <Image
              src="/naik-kelas-logo-v2.png"
              alt="Naik Kelas"
              width={180}
              height={180}
              priority
              className="h-10 w-auto rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              router.push(
                "/dashboard",
              )
            }
            className="mb-7 inline-flex items-center gap-2 rounded-lg text-sm text-[#8e98a8] transition hover:text-white"
          >
            <ArrowLeftIcon />
            Kembali ke dashboard
          </button>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-400">
                Area learner
              </p>

              <h1 className="mt-3 text-4xl font-black tracking-[-0.04em] sm:text-5xl">
                Booking Saya
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-7 text-white/45 sm:text-base">
                Pantau permintaan belajar,
                sesi yang akan datang, dan
                riwayat bimbingan kamu di
                sini.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                loadBookings({
                  silent: true,
                })
              }
              disabled={refreshing}
              className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:opacity-40 lg:self-auto"
            >
              <span
                className={
                  refreshing
                    ? "animate-spin"
                    : ""
                }
              >
                <RefreshIcon />
              </span>

              Refresh
            </button>
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.08] bg-[#101318] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
              Menunggu
            </p>

            <p className="mt-3 font-serif text-3xl text-blue-300">
              {
                waitingBookings.length
              }
            </p>

            <p className="mt-1 text-xs text-white/30">
              Menunggu respons tutor
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#101318] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
              Mendatang
            </p>

            <p className="mt-3 font-serif text-3xl text-white">
              {
                upcomingBookings.length
              }
            </p>

            <p className="mt-1 text-xs text-white/30">
              Sesi yang sudah dikonfirmasi
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#101318] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
              Selesai
            </p>

            <p className="mt-3 font-serif text-3xl text-white">
              {completedCount}
            </p>

            <p className="mt-1 text-xs text-white/30">
              Sesi yang telah selesai
            </p>
          </div>
        </section>

        <section className="mt-8">
          <div className="border-b border-white/[0.08]">
            <div className="flex overflow-x-auto">
              <button
                type="button"
                onClick={() =>
                  setActiveTab(
                    "waiting",
                  )
                }
                className={`relative shrink-0 px-5 py-4 text-sm transition ${
                  activeTab ===
                  "waiting"
                    ? "bg-white/[0.05] text-white"
                      : "text-[#8e98a8] hover:text-white"
                }`}
              >
                Menunggu

                {waitingBookings.length >
                  0 && (
                  <span className="ml-2 rounded-md border border-blue-400/20 bg-blue-500/[0.08] px-1.5 py-0.5 text-[10px] text-blue-300">
                    {
                      waitingBookings.length
                    }
                  </span>
                )}

                {activeTab ===
                  "waiting" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-blue-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveTab(
                    "upcoming",
                  )
                }
                className={`relative shrink-0 px-5 py-4 text-sm transition ${
                  activeTab ===
                  "upcoming"
                    ? "text-white"
                    : "text-white/35 hover:text-white/70"
                }`}
              >
                Mendatang

                <span className="ml-2 text-xs text-white/25">
                  {
                    upcomingBookings.length
                  }
                </span>

                {activeTab ===
                  "upcoming" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-blue-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveTab(
                    "history",
                  )
                }
                className={`relative shrink-0 px-5 py-4 text-sm transition ${
                  activeTab ===
                  "history"
                    ? "text-white"
                    : "text-white/35 hover:text-white/70"
                }`}
              >
                Riwayat

                <span className="ml-2 text-xs text-white/25">
                  {
                    historyBookings.length
                  }
                </span>

                {activeTab ===
                  "history" && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-blue-500" />
                )}
              </button>
            </div>
          </div>

          <div className="mt-6">
            {activeBookings.length ===
            0 ? (
              <div className="rounded-3xl border border-white/[0.08] bg-[#101318] px-6 py-16 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/[0.02] text-white/30">
                  <CalendarIcon />
                </div>

                <h2 className="mt-5 font-serif text-2xl">
                  {activeTab ===
                  "waiting"
                    ? "Belum ada booking menunggu"
                    : activeTab ===
                        "upcoming"
                      ? "Belum ada sesi mendatang"
                      : "Belum ada riwayat booking"}
                </h2>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-white/35">
                  {activeTab ===
                  "waiting"
                    ? "Booking yang baru kamu ajukan akan muncul di sini sampai tutor memberikan respons."
                    : activeTab ===
                        "upcoming"
                      ? "Booking yang sudah diterima tutor akan muncul di sini."
                      : "Booking yang telah selesai, ditolak, atau dibatalkan akan muncul di sini."}
                </p>

                {activeTab ===
                  "waiting" && (
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        "/cari-tutor",
                      )
                    }
                    className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#2563eb] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1d4ed8]"
                  >
                    Cari pembelajaran
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {activeBookings.map(
                  (booking) => (
                    <BookingCard
                      key={
                        booking.id
                      }
                      booking={
                        booking
                      }
                      onDetail={
                        handleDetail
                      }
                    />
                  ),
                )}
              </div>
            )}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-blue-500/15 bg-blue-500/[0.05] p-5 sm:p-6">
          <div className="flex gap-3">
            <div className="mt-0.5 shrink-0 text-blue-400">
              <InfoIcon />
            </div>

            <div>
              <p className="text-sm font-medium text-white/75">
                Status booking
              </p>

              <p className="mt-1 max-w-3xl text-xs leading-6 text-white/35">
                Setelah kamu mengajukan booking,
                status akan menunggu konfirmasi
                tutor. Ketika tutor menerima,
                booking otomatis berpindah ke
                bagian Mendatang.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}