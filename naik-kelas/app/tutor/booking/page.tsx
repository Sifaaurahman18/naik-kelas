"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { createClient } from "../../../lib/supabase/client";
import {
  ProgramIcon,
  type ProgramIconName,
} from "../../program/_components/ProgramIcon";

import BookingLifecycleActions from "../../component/booking/BookingLifecycleActions";
import BookingTimeline from "../../component/booking/BookingTimeline";

type BookingStatus =
  | "requested"
  | "pending"
  | "confirmed"
  | "paid"
  | "scheduled"
  | "ongoing"
  | "completed"
  | "cancelled"
  | "rejected"
  | "rescheduled"
  | "no_show"
  | "disputed"
  | "refunded";

type BookingMethod =
  | "online"
  | "offline"
  | "hybrid";

type PayoutStatus =
  | "held"
  | "eligible"
  | "released"
  | "refunded"
  | "partially_refunded"
  | string;

type Booking = {
  id: string;
  user_id: string;
  tutor_id: string;
  service_id: string;
  scheduled_start_at: string;
  scheduled_end_at: string;
  method: BookingMethod;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  status: BookingStatus;
  subtotal: number;
  platform_fee: number;
  discount: number;
  total_amount: number;
  tutor_earning: number;
  payout_status: PayoutStatus | null;
  payout_released_at: string | null;
  requested_at: string;
  confirmed_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string | null;
};

type TutorProfile = {
  id: string;
  user_id: string;
  headline: string | null;
  average_rating: number | null;
  total_reviews: number | null;
  total_completed_sessions: number | null;
};

type Profile = {
  id: string;
  full_name: string | null;
  university: string | null;
  study_program: string | null;
  avatar_url: string | null;
};

type TutorService = {
  id: string;
  title: string;
  duration_minutes: number | null;
  price: number | null;
};

type Dispute = {
  id: string;
  booking_id: string;
  reporter_id: string;
  reason: string;
  description: string | null;
  status:
    | "open"
    | "investigating"
    | "resolved"
    | "rejected";
  resolution:
    | "refund_learner"
    | "pay_tutor"
    | "partial_refund"
    | "no_action"
    | null;
  refund_amount: number | null;
  resolved_at: string | null;
  created_at: string;
};

type Conversation = {
  id: string;
  booking_id: string;
};

type BookingWithDetails = Booking & {
  learner: Profile | null;
  service: TutorService | null;
  dispute: Dispute | null;
  conversationId: string | null;
};

type TabKey =
  | "all"
  | "waiting"
  | "upcoming"
  | "history"
  | "protection";

type MessageState = {
  type: "success" | "error";
  text: string;
} | null;

const statusLabel: Record<
  BookingStatus,
  string
> = {
  requested: "Menunggu konfirmasi",
  pending: "Menunggu konfirmasi",
  confirmed: "Dikonfirmasi",
  paid: "Sudah dibayar",
  scheduled: "Terjadwal",
  ongoing: "Sedang berlangsung",
  completed: "Selesai",
  cancelled: "Dibatalkan",
  rejected: "Ditolak",
  rescheduled: "Dijadwalkan ulang",
  no_show: "Tidak hadir",
  disputed: "Sedang ditinjau",
  refunded: "Dana dikembalikan",
};

const methodLabel: Record<
  BookingMethod,
  string
> = {
  online: "Online",
  offline: "Luring",
  hybrid: "Online / Luring",
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatRupiah(
  value: number | null | undefined,
) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function getStatusClass(
  status: BookingStatus,
) {
  switch (status) {
    case "requested":
    case "pending":
      return "border-amber-200/20 bg-amber-200/[0.08] text-amber-100";

    case "confirmed":
    case "paid":
    case "scheduled":
      return "border-emerald-300/20 bg-emerald-300/10 text-emerald-200";

    case "ongoing":
      return "border-sky-300/20 bg-sky-300/10 text-sky-200";

    case "completed":
      return "border-white/10 bg-white/[0.06] text-white/65";

    case "disputed":
      return "border-amber-300/20 bg-amber-300/10 text-amber-200";

    case "cancelled":
    case "rejected":
    case "no_show":
    case "refunded":
      return "border-red-300/20 bg-red-300/10 text-red-200";

    case "rescheduled":
      return "border-violet-300/20 bg-violet-300/10 text-violet-200";

    default:
      return "border-white/10 bg-white/[0.04] text-white/60";
  }
}

function isWaiting(status: BookingStatus) {
  return (
    status === "requested" ||
    status === "pending"
  );
}

function isUpcoming(status: BookingStatus) {
  return (
    status === "confirmed" ||
    status === "paid" ||
    status === "scheduled" ||
    status === "ongoing" ||
    status === "rescheduled"
  );
}

function isHistory(status: BookingStatus) {
  return (
    status === "completed" ||
    status === "cancelled" ||
    status === "rejected" ||
    status === "no_show" ||
    status === "refunded"
  );
}

function isProtection(status: BookingStatus) {
  return status === "disputed";
}

function canTutorChat(status: BookingStatus) {
  return (
    status === "confirmed" ||
    status === "paid" ||
    status === "scheduled" ||
    status === "ongoing" ||
    status === "completed" ||
    status === "rescheduled" ||
    status === "no_show" ||
    status === "disputed"
  );
}

export default function TutorBookingPage() {
  const router = useRouter();

  const supabase = useMemo(
    () => createClient(),
    [],
  );

  const [tutor, setTutor] =
    useState<TutorProfile | null>(null);

  const [bookings, setBookings] =
    useState<BookingWithDetails[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [currentTime, setCurrentTime] =
    useState<number | null>(null);

  const [activeTab, setActiveTab] =
    useState<TabKey>("waiting");

  const [message, setMessage] =
    useState<MessageState>(null);

  const [processingId, setProcessingId] =
    useState<string | null>(null);

  const loadBookings = useCallback(
    async (showLoading = true) => {
      if (showLoading) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      setMessage(null);

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) {
          throw userError;
        }

        if (!user) {
          router.replace("/login");
          return;
        }

        const {
          data: tutorData,
          error: tutorError,
        } = await supabase
          .from("tutor_profiles")
          .select(
            `
              id,
              user_id,
              headline,
              average_rating,
              total_reviews,
              total_completed_sessions
            `,
          )
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle();

        if (tutorError) {
          throw tutorError;
        }

        if (!tutorData) {
          setTutor(null);
          setBookings([]);
          return;
        }

        const tutorProfile =
          tutorData as TutorProfile;

        setTutor(tutorProfile);

        const {
          data: bookingData,
          error: bookingError,
        } = await supabase
          .from("bookings")
          .select(
            `
              id,
              user_id,
              tutor_id,
              service_id,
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
              payout_status,
              payout_released_at,
              requested_at,
              confirmed_at,
              completed_at,
              created_at,
              updated_at
            `,
          )
          .eq("tutor_id", tutorProfile.id)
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
          (bookingData || []) as Booking[];

        if (rawBookings.length === 0) {
          setBookings([]);
          return;
        }

        const learnerIds = Array.from(
          new Set(
            rawBookings
              .map(
                (booking) =>
                  booking.user_id,
              )
              .filter(Boolean),
          ),
        );

        const serviceIds = Array.from(
          new Set(
            rawBookings
              .map(
                (booking) =>
                  booking.service_id,
              )
              .filter(Boolean),
          ),
        );

        const bookingIds =
          rawBookings.map(
            (booking) => booking.id,
          );

        let learnerProfiles: Profile[] =
          [];

        let services: TutorService[] =
          [];

        let disputes: Dispute[] = [];

        let conversations: Conversation[] =
          [];

        if (learnerIds.length > 0) {
          const {
            data,
            error,
          } = await supabase
            .from("profiles")
            .select(
              `
                id,
                full_name,
                university,
                study_program,
                avatar_url
              `,
            )
            .in("id", learnerIds);

          if (error) {
            throw error;
          }

          learnerProfiles =
            (data || []) as Profile[];
        }

        if (serviceIds.length > 0) {
          const {
            data,
            error,
          } = await supabase
            .from("tutor_services")
            .select(
              `
                id,
                title,
                duration_minutes,
                price
              `,
            )
            .in("id", serviceIds);

          if (error) {
            throw error;
          }

          services =
            (data || []) as TutorService[];
        }

        if (bookingIds.length > 0) {
          const {
            data,
            error,
          } = await supabase
            .from("booking_disputes")
            .select(
              `
                id,
                booking_id,
                reporter_id,
                reason,
                description,
                status,
                resolution,
                refund_amount,
                resolved_at,
                created_at
              `,
            )
            .in(
              "booking_id",
              bookingIds,
            )
            .order("created_at", {
              ascending: false,
            });

          if (!error) {
            disputes =
              (data || []) as Dispute[];
          }
        }

        /*
         * Chat bersifat tambahan.
         * Kalau tabel conversations belum siap,
         * halaman booking tetap berjalan.
         */
        if (bookingIds.length > 0) {
          const {
            data,
            error,
          } = await supabase
            .from("conversations")
            .select(
              "id, booking_id",
            )
            .in(
              "booking_id",
              bookingIds,
            );

          if (!error) {
            conversations =
              (data || []) as Conversation[];
          } else {
            console.warn(
              "Conversation belum tersedia:",
              error.message,
            );
          }
        }

        const learnerMap = new Map<
          string,
          Profile
        >(
          learnerProfiles.map(
            (profile) => [
              profile.id,
              profile,
            ],
          ),
        );

        const serviceMap = new Map<
          string,
          TutorService
        >(
          services.map(
            (service) => [
              service.id,
              service,
            ],
          ),
        );

        const disputeMap = new Map<
          string,
          Dispute
        >();

        for (const dispute of disputes) {
          if (
            !disputeMap.has(
              dispute.booking_id,
            )
          ) {
            disputeMap.set(
              dispute.booking_id,
              dispute,
            );
          }
        }

        const conversationMap = new Map<
          string,
          string
        >();

        for (const conversation of conversations) {
          if (conversation.booking_id) {
            conversationMap.set(
              conversation.booking_id,
              conversation.id,
            );
          }
        }

        const enrichedBookings =
          rawBookings.map((booking) => ({
            ...booking,

            learner:
              learnerMap.get(
                booking.user_id,
              ) ?? null,

            service:
              serviceMap.get(
                booking.service_id,
              ) ?? null,

            dispute:
              disputeMap.get(
                booking.id,
              ) ?? null,

            conversationId:
              conversationMap.get(
                booking.id,
              ) ?? null,
          }));

        setBookings(enrichedBookings);
      } catch (error) {
        console.error(
          "Failed to load tutor bookings:",
          error,
        );

        setMessage({
          type: "error",
          text:
            error instanceof Error
              ? error.message
              : "Gagal memuat booking tutor.",
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router, supabase],
  );

  useEffect(() => {
    async function initBookings() {
      await loadBookings(true);
    }

    void initBookings();
  }, [loadBookings]);

  useEffect(() => {
    const updateCurrentTime = () => {
      setCurrentTime(Date.now());
    };

    updateCurrentTime();

    const interval = window.setInterval(
      updateCurrentTime,
      30_000,
    );

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const handleBookingResponse = async (
    bookingId: string,
    action: "accept" | "reject",
  ) => {
    const booking = bookings.find(
      (item) => item.id === bookingId,
    );

    if (!booking) {
      return;
    }

    const actionText =
      action === "accept"
        ? "menerima"
        : "menolak";

    const confirmed = window.confirm(
      `Yakin ingin ${actionText} booking ini?`,
    );

    if (!confirmed) {
      return;
    }

    setProcessingId(bookingId);
    setMessage(null);

    try {
      const { error } =
        await supabase.rpc(
          "respond_to_booking",
          {
            p_booking_id: bookingId,
            p_action: action,
          },
        );

      if (error) {
        throw error;
      }

      setMessage({
        type: "success",
        text:
          action === "accept"
            ? "Booking berhasil dikonfirmasi."
            : "Booking berhasil ditolak.",
      });

      await loadBookings(false);
    } catch (error) {
      console.error(
        "Failed to respond to booking:",
        error,
      );

      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal memperbarui booking.",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const waitingBookings = useMemo(
    () =>
      bookings.filter((booking) =>
        isWaiting(booking.status),
      ),
    [bookings],
  );

  const upcomingBookings = useMemo(
    () =>
      bookings.filter((booking) =>
        isUpcoming(booking.status),
      ),
    [bookings],
  );

  const historyBookings = useMemo(
    () =>
      bookings.filter((booking) =>
        isHistory(booking.status),
      ),
    [bookings],
  );

  const protectionBookings = useMemo(
    () =>
      bookings.filter((booking) =>
        isProtection(booking.status),
      ),
    [bookings],
  );

  const filteredBookings = useMemo(() => {
    switch (activeTab) {
      case "waiting":
        return waitingBookings;

      case "upcoming":
        return upcomingBookings;

      case "history":
        return historyBookings;

      case "protection":
        return protectionBookings;

      case "all":
      default:
        return bookings;
    }
  }, [
    activeTab,
    bookings,
    historyBookings,
    protectionBookings,
    upcomingBookings,
    waitingBookings,
  ]);

  const nextBooking = useMemo(() => {
    if (currentTime === null) {
      return null;
    }

    return (
      bookings
        .filter(
          (booking) =>
            isUpcoming(booking.status) &&
            new Date(
              booking.scheduled_start_at,
            ).getTime() >= currentTime,
        )
        .sort(
          (a, b) =>
            new Date(
              a.scheduled_start_at,
            ).getTime() -
            new Date(
              b.scheduled_start_at,
            ).getTime(),
        )[0] ?? null
    );
  }, [bookings, currentTime]);

  const completedCount = useMemo(
    () =>
      bookings.filter(
        (booking) =>
          booking.status === "completed",
      ).length,
    [bookings],
  );

  const totalEarnings = useMemo(
    () =>
      bookings
        .filter(
          (booking) =>
            booking.status === "completed" ||
            booking.payout_status === "released" ||
            booking.payout_status === "eligible",
        )
        .reduce(
          (total, booking) =>
            total +
            Number(
              booking.tutor_earning ?? 0,
            ),
          0,
        ),
    [bookings],
  );

  if (loading) {
    return (
      <main className="min-h-screen bg-[#080b11] px-5 py-10 text-white md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="h-4 w-32 animate-pulse rounded bg-blue-300/15" />

          <div className="mt-4 h-12 w-80 max-w-full animate-pulse rounded bg-white/[0.06]" />

          <div className="mt-3 h-5 w-[30rem] max-w-full animate-pulse rounded bg-white/[0.04]" />

          <div className="mt-10 grid gap-4 md:grid-cols-4">
            {[1, 2, 3, 4].map(
              (item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-2xl border border-white/[0.08] bg-[#111720]"
                />
              ),
            )}
          </div>

          <div className="mt-8 h-96 animate-pulse rounded-3xl border border-white/[0.08] bg-[#111720]" />
        </div>
      </main>
    );
  }

  if (!tutor) {
    return (
      <main className="min-h-screen bg-[#080b11] px-5 py-10 text-white md:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-[2rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-8 shadow-2xl shadow-black/20 md:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200/65">
              Area tutor
            </p>

            <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
              Profil tutor belum tersedia
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-7 text-white/50">
              Akun ini belum memiliki profil
              tutor. Pastikan akun sudah
              terdaftar sebagai tutor sebelum
              membuka halaman booking masuk.
            </p>

            <button
              type="button"
              onClick={() =>
                router.push("/dashboard")
              }
              className="mt-7 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/25 transition hover:bg-blue-500"
            >
              Kembali ke dashboard
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b11] px-5 py-8 text-white md:px-8 md:py-10">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_78%_8%,rgba(59,130,246,0.10),transparent_30%),radial-gradient(circle_at_10%_70%,rgba(34,211,238,0.05),transparent_28%)]" />
      <div className="relative mx-auto max-w-7xl">
        <header>
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="text-4xl font-black leading-tight tracking-tight md:text-5xl">
                Booking masuk
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-7 text-white/50">
                Kelola permintaan belajar,
                sesi mendatang, riwayat
                mengajar, dan perlindungan
                transaksi dari satu tempat.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  loadBookings(false)
                }
                disabled={refreshing}
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white/70 transition hover:border-blue-200/20 hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {refreshing
                  ? "Memuat..."
                  : "Refresh"}
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/tutor/jadwal",
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/25 transition hover:bg-blue-500"
              >
                <ProgramIcon name="calendar" className="h-4 w-4" />
                Atur jadwal
              </button>
            </div>
          </div>
        </header>

        {message && (
          <div
            className={`mt-6 flex items-start gap-3 rounded-2xl border px-4 py-4 text-sm ${
              message.type === "success"
                ? "border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-100"
                : "border-rose-300/20 bg-rose-300/[0.08] text-rose-100"
            }`}
          >
            <ProgramIcon
              name={message.type === "success" ? "check-circle" : "circle-info"}
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            {message.text}
          </div>
        )}

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Menunggu respons"
            value={String(
              waitingBookings.length,
            )}
            description="Permintaan baru"
            icon="clock"
          />

          <StatCard
            label="Sesi mendatang"
            value={String(
              upcomingBookings.length,
            )}
            description="Booking aktif"
            icon="calendar"
          />

          <StatCard
            label="Sesi selesai"
            value={String(completedCount)}
            description="Riwayat mengajar"
            icon="check-circle"
          />

          <StatCard
            label="Pendapatan tercatat"
            value={formatRupiah(
              totalEarnings,
            )}
            description="Estimasi dari booking"
            icon="wallet"
          />
        </section>

        {nextBooking && (
          <section className="mt-8 rounded-[1.75rem] border border-blue-200/15 bg-gradient-to-br from-[#17233a] via-[#141d2a] to-[#111720] p-6 shadow-xl shadow-blue-950/10 md:p-7">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/15 bg-blue-300/[0.08] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-blue-100">
                    <ProgramIcon name="calendar" className="h-3.5 w-3.5" />
                    Sesi berikutnya
                  </span>

                  <span className="text-xs text-white/45">
                    {formatShortDate(
                      nextBooking.scheduled_start_at,
                    )}
                  </span>
                </div>

                <h2 className="mt-3 text-xl font-black tracking-tight text-white sm:text-2xl">
                  {nextBooking.service?.title ??
                    "Sesi belajar"}
                </h2>

                <p className="mt-2 text-sm text-white/55">
                  {formatTime(
                    nextBooking.scheduled_start_at,
                  )}{" "}
                  —{" "}
                  {formatTime(
                    nextBooking.scheduled_end_at,
                  )}{" "}
                  ·{" "}
                  {nextBooking.learner
                    ?.full_name ??
                    "Pengguna Naik Kelas"}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/booking/${nextBooking.id}`,
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200/20 bg-blue-500/10 px-5 py-3 text-sm font-bold text-blue-100 transition hover:bg-blue-500/20"
              >
                Lihat detail
              </button>
            </div>
          </section>
        )}

        <section className="mt-8 border-b border-white/[0.08]">
          <div className="flex gap-6 overflow-x-auto">
            <TabButton
              active={
                activeTab === "waiting"
              }
              onClick={() =>
                setActiveTab("waiting")
              }
              label="Menunggu"
              count={
                waitingBookings.length
              }
            />

            <TabButton
              active={
                activeTab === "upcoming"
              }
              onClick={() =>
                setActiveTab("upcoming")
              }
              label="Mendatang"
              count={
                upcomingBookings.length
              }
            />

            <TabButton
              active={
                activeTab === "history"
              }
              onClick={() =>
                setActiveTab("history")
              }
              label="Riwayat"
              count={
                historyBookings.length
              }
            />

            <TabButton
              active={
                activeTab === "protection"
              }
              onClick={() =>
                setActiveTab("protection")
              }
              label="Perlindungan"
              count={
                protectionBookings.length
              }
            />

            <TabButton
              active={activeTab === "all"}
              onClick={() =>
                setActiveTab("all")
              }
              label="Semua"
              count={bookings.length}
            />
          </div>
        </section>

        <section className="mt-6">
          {filteredBookings.length === 0 ? (
            <EmptyState
              activeTab={activeTab}
              onSearch={() =>
                router.push(
                  "/cari-tutor",
                )
              }
            />
          ) : (
            <div className="space-y-5">
              {filteredBookings.map(
                (booking) => (
                  <TutorBookingCard
                    key={booking.id}
                    booking={booking}
                    tutorUserId={
                      tutor.user_id
                    }
                    processing={
                      processingId ===
                      booking.id
                    }
                    onAccept={() =>
                      handleBookingResponse(
                        booking.id,
                        "accept",
                      )
                    }
                    onReject={() =>
                      handleBookingResponse(
                        booking.id,
                        "reject",
                      )
                    }
                    onRefresh={() =>
                      loadBookings(false)
                    }
                    onDetail={() =>
                      router.push(
                        `/booking/${booking.id}`,
                      )
                    }
                  />
                ),
              )}
            </div>
          )}
        </section>

        <footer className="mt-10 border-t border-white/[0.08] pt-6">
          <p className="max-w-3xl text-xs leading-6 text-white/35">
            Untuk sesi luring, gunakan
            lokasi pertemuan yang aman dan
            umum. Jangan membagikan alamat
            rumah pribadi kepada learner
            melalui detail booking.
          </p>
        </footer>
      </div>
    </main>
  );
}

function StatCard({
  label,
  value,
  description,
  icon,
}: {
  label: string;
  value: string;
  description: string;
  icon: ProgramIconName;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] p-5 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/40">
            {label}
          </p>
          <p className="mt-3 break-words text-2xl font-black tracking-tight text-white">
            {value}
          </p>
          <p className="mt-2 text-xs text-white/40">
            {description}
          </p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-200/15 bg-blue-300/[0.07] text-blue-200">
          <ProgramIcon name={icon} className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

function TabButton({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative whitespace-nowrap pb-4 text-sm transition ${
        active
          ? "font-semibold text-blue-100"
          : "text-white/40 hover:text-white/75"
      }`}
    >
      <span>{label}</span>

      <span
        className={`ml-2 text-xs ${
          active
            ? "text-blue-200"
            : "text-white/30"
        }`}
      >
        {count}
      </span>

      {active && (
        <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-400" />
      )}
    </button>
  );
}

function EmptyState({
  activeTab,
  onSearch,
}: {
  activeTab: TabKey;
  onSearch: () => void;
}) {
  const content: Record<
    TabKey,
    {
      title: string;
      description: string;
    }
  > = {
    waiting: {
      title:
        "Belum ada permintaan baru",
      description:
        "Booking yang menunggu responsmu akan muncul di sini.",
    },

    upcoming: {
      title:
        "Belum ada sesi mendatang",
      description:
        "Booking yang sudah kamu terima akan muncul di bagian ini.",
    },

    history: {
      title: "Belum ada riwayat",
      description:
        "Sesi yang sudah selesai atau tidak dilanjutkan akan muncul di sini.",
    },

    protection: {
      title:
        "Tidak ada laporan masalah",
      description:
        "Booking yang masuk pemeriksaan perlindungan akan muncul di sini.",
    },

    all: {
      title: "Belum ada booking",
      description:
        "Saat learner mengajukan sesi belajar, booking akan muncul di halaman ini.",
    },
  };

  const current = content[activeTab];

  return (
    <div className="rounded-[1.75rem] border border-dashed border-blue-200/15 bg-gradient-to-br from-[#111720] to-[#0d1118] px-6 py-14 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200/15 bg-blue-300/[0.07] text-blue-200">
        <ProgramIcon
          name={activeTab === "waiting" ? "clock" : activeTab === "protection" ? "circle-info" : "calendar"}
          className="h-5 w-5"
        />
      </span>
      <p className="mt-5 text-xl font-black tracking-tight text-white">
        {current.title}
      </p>

      <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-white/45">
        {current.description}
      </p>

      {activeTab === "all" && (
        <button
          type="button"
          onClick={onSearch}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/25 transition hover:bg-blue-500"
        >
          <ProgramIcon name="search" className="h-4 w-4" />
          Lihat tutor
        </button>
      )}
    </div>
  );
}

function TutorBookingCard({
  booking,
  tutorUserId,
  processing,
  onAccept,
  onReject,
  onRefresh,
  onDetail,
}: {
  booking: BookingWithDetails;
  tutorUserId: string;
  processing: boolean;
  onAccept: () => void;
  onReject: () => void;
  onRefresh: () => void;
  onDetail: () => void;
}) {
  const learnerName =
    booking.learner?.full_name ??
    "Pengguna Naik Kelas";

  const learnerUniversity =
    booking.learner?.university ??
    null;

  const learnerProgram =
    booking.learner?.study_program ??
    null;

  const isWaitingBooking =
    isWaiting(booking.status);

  const isDispute =
    booking.dispute !== null ||
    booking.status === "disputed";

  return (
    <article className="overflow-hidden rounded-[1.75rem] border border-white/[0.08] bg-gradient-to-br from-[#141a24] to-[#101318] shadow-xl shadow-black/10">
      <div className="p-5 md:p-7">
        <div className="flex flex-col gap-6 xl:flex-row xl:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${getStatusClass(
                  booking.status,
                )}`}
              >
                {statusLabel[
                  booking.status
                ]}
              </span>

              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-white/55">
                {
                  methodLabel[
                    booking.method
                  ]
                }
              </span>

              {booking.payout_status && (
                <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-white/45">
                  Dana:{" "}
                  {getPayoutLabel(
                    booking.payout_status,
                  )}
                </span>
              )}
            </div>

            <h2 className="mt-4 text-xl font-black tracking-tight text-white sm:text-2xl">
              {booking.service?.title ??
                "Sesi belajar"}
            </h2>

            <div className="mt-4 grid gap-4 rounded-2xl border border-white/[0.06] bg-black/10 p-4 text-sm text-white/55 md:grid-cols-2">
              <InfoItem
                label="Learner"
                value={learnerName}
              />

              <InfoItem
                label="Jadwal"
                value={formatDateTime(
                  booking.scheduled_start_at,
                )}
              />

              <InfoItem
                label="Durasi"
                value={getDurationLabel(
                  booking.scheduled_start_at,
                  booking.scheduled_end_at,
                  booking.service
                    ?.duration_minutes,
                )}
              />

              <InfoItem
                label="Pendapatan tutor"
                value={formatRupiah(
                  booking.tutor_earning,
                )}
              />
            </div>

            {(learnerUniversity ||
              learnerProgram) && (
              <div className="mt-5 border-l-2 border-blue-300/25 pl-4">
                {learnerUniversity && (
                  <p className="text-sm text-white/65">
                    {learnerUniversity}
                  </p>
                )}

                {learnerProgram && (
                  <p className="mt-1 text-xs text-white/40">
                    {learnerProgram}
                  </p>
                )}
              </div>
            )}

            {booking.method !== "online" &&
              booking.location_name && (
                <div className="mt-5 rounded-2xl border border-white/[0.07] bg-black/10 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-blue-200/60">
                    Lokasi
                  </p>

                  <p className="mt-2 text-sm text-white/70">
                    {booking.location_name}
                  </p>

                  <p className="mt-2 text-xs leading-5 text-white/40">
                    Pastikan lokasi
                    pertemuan merupakan
                    area yang aman dan umum.
                    Hindari membagikan alamat
                    rumah pribadi.
                  </p>
                </div>
              )}

            {booking.notes && (
              <div className="mt-5 rounded-2xl border border-white/[0.07] bg-black/10 p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-blue-200/60">
                  Catatan learner
                </p>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/60">
                  {booking.notes}
                </p>
              </div>
            )}
          </div>

          <div className="w-full shrink-0 xl:w-56">
            <div className="rounded-2xl border border-white/[0.07] bg-black/15 p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-white/40">
                Total booking
              </p>

              <p className="mt-2 text-2xl font-black tracking-tight text-white">
                {formatRupiah(
                  booking.total_amount,
                )}
              </p>

              <div className="mt-4 space-y-2 border-t border-white/[0.08] pt-4 text-xs">
                <div className="flex justify-between gap-3 text-white/35">
                  <span>Subtotal</span>

                  <span className="text-white/60">
                    {formatRupiah(
                      booking.subtotal,
                    )}
                  </span>
                </div>

                <div className="flex justify-between gap-3 text-white/35">
                  <span>
                    Biaya platform
                  </span>

                  <span className="text-white/60">
                    {formatRupiah(
                      booking.platform_fee,
                    )}
                  </span>
                </div>

                {booking.discount > 0 && (
                  <div className="flex justify-between gap-3 text-white/35">
                    <span>Diskon</span>

                    <span className="text-white/60">
                      -{" "}
                      {formatRupiah(
                        booking.discount,
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {isWaitingBooking && (
              <div className="mt-3 grid gap-2">
                <button
                  type="button"
                  onClick={onAccept}
                  disabled={processing}
                  className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/25 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {processing
                    ? "Memproses..."
                    : "Terima booking"}
                </button>

                <button
                  type="button"
                  onClick={onReject}
                  disabled={processing}
                  className="w-full rounded-xl border border-rose-300/15 bg-rose-300/[0.04] px-4 py-3 text-sm font-semibold text-rose-100/70 transition hover:border-rose-300/30 hover:bg-rose-300/[0.08] hover:text-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Tolak
                </button>
              </div>
            )}

            {canTutorChat(
              booking.status,
            ) &&
              booking.conversationId && (
                <Link
                  href={`/chat?conversation=${booking.conversationId}`}
                  className="mt-3 flex w-full items-center justify-center rounded-xl border border-blue-200/15 bg-blue-500/[0.08] px-4 py-3 text-sm font-bold text-blue-100 transition hover:bg-blue-500/[0.16]"
                >
                  Chat dengan learner
                </Link>
              )}

            {canTutorChat(
              booking.status,
            ) &&
              !booking.conversationId && (
                <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-3 text-xs leading-5 text-white/40">
                  <p>
                    Chat sedang disiapkan...
                  </p>
                </div>
              )}

            <button
              type="button"
              onClick={onDetail}
              className="mt-3 w-full rounded-xl border border-white/[0.08] bg-white/[0.025] px-4 py-3 text-sm font-semibold text-white/65 transition hover:border-blue-200/20 hover:bg-white/[0.06] hover:text-white"
            >
              Lihat detail
            </button>
          </div>
        </div>
      </div>

      {isDispute && (
        <div className="border-t border-amber-300/10 bg-amber-300/[0.035] p-5 md:p-7">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-amber-200/70">
                Perlindungan booking
              </p>

              <h3 className="mt-2 text-xl font-black tracking-tight text-white">
                Booking sedang diperiksa
              </h3>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
                Learner melaporkan masalah
                pada booking ini. Dana tetap
                ditahan sampai proses
                pemeriksaan selesai.
              </p>
            </div>

            {booking.dispute && (
              <div className="shrink-0 rounded-xl border border-amber-300/10 bg-black/15 px-4 py-3">
                <p className="text-xs text-white/40">
                  Status laporan
                </p>

                <p className="mt-1 text-sm text-amber-100">
                  {getDisputeStatusLabel(
                    booking.dispute.status,
                  )}
                </p>
              </div>
            )}
          </div>

          {booking.dispute && (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-100/45">
                  Alasan
                </p>

                <p className="mt-2 text-sm text-white/65">
                  {booking.dispute.reason}
                </p>
              </div>

              {booking.dispute.description && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-100/45">
                    Kronologi
                  </p>

                  <p className="mt-2 text-sm leading-6 text-white/55">
                    {
                      booking.dispute
                        .description
                    }
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!isDispute && (
        <div className="border-t border-white/[0.08] p-5 md:p-7">
          <BookingLifecycleActions
            bookingId={booking.id}
            bookingUserId={booking.user_id}
            tutorUserId={tutorUserId}
            status={booking.status}
            scheduledStartAt={
              booking.scheduled_start_at
            }
            scheduledEndAt={
              booking.scheduled_end_at
            }
            payoutStatus={
              booking.payout_status
            }
            onChanged={onRefresh}
          />
        </div>
      )}

      <div className="border-t border-white/[0.08] p-5 md:p-7">
        <BookingTimeline
          bookingId={booking.id}
        />
      </div>
    </article>
  );
}

function InfoItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/35">
        {label}
      </p>

      <p className="mt-1 text-sm leading-6 text-white/70">
        {value}
      </p>
    </div>
  );
}

function getDurationLabel(
  start: string,
  end: string,
  serviceDuration?: number | null,
) {
  if (serviceDuration) {
    return `${serviceDuration} menit`;
  }

  const difference =
    new Date(end).getTime() -
    new Date(start).getTime();

  const minutes = Math.max(
    0,
    Math.round(difference / 60000),
  );

  return `${minutes} menit`;
}

function getPayoutLabel(
  payoutStatus: string,
) {
  switch (payoutStatus) {
    case "held":
      return "Ditahan";

    case "eligible":
      return "Siap diproses";

    case "released":
      return "Dilepas";

    case "refunded":
      return "Dikembalikan";

    case "partially_refunded":
      return "Sebagian dikembalikan";

    default:
      return payoutStatus;
  }
}

function getDisputeStatusLabel(
  status: Dispute["status"],
) {
  switch (status) {
    case "open":
      return "Menunggu pemeriksaan";

    case "investigating":
      return "Sedang diperiksa";

    case "resolved":
      return "Selesai";

    case "rejected":
      return "Ditolak";

    default:
      return status;
  }
}