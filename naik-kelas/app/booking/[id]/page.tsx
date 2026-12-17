"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { createClient } from "../../../lib/supabase/client";

import BookingReviewForm from "../../component/booking/BookingReviewForm";
import BookingLifecycleActions from "../../component/booking/BookingLifecycleActions";
import BookingTimeline from "../../component/booking/BookingTimeline";
import BookingPaymentButton from "../../component/booking/BookingPaymentButton";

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
  payout_status:
    | "held"
    | "eligible"
    | "released"
    | "refunded"
    | "partially_refunded";
  payout_released_at: string | null;
  requested_at: string;
  confirmed_at: string | null;
  completed_at: string | null;
  created_at: string;
};

type Profile = {
  id: string;
  full_name: string | null;
  university: string | null;
  study_program: string | null;
  semester: number | null;
  avatar_url: string | null;
};

type TutorProfile = {
  id: string;
  user_id: string;
  headline: string | null;
  teaching_bio: string | null;
  average_rating: number | null;
  total_reviews: number | null;
  verification_status: string | null;
};

type TutorService = {
  id: string;
  title: string;
  service_type: string | null;
  method: string | null;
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
  resolved_at: string | null;
  created_at: string;
};

type BookingReview = {
  id: string;
  booking_id: string;
  learner_id: string;
  tutor_id: string;
  rating: number;
  review_text: string | null;
  created_at: string;
};

type BookingConversation = {
  id: string;
  booking_id: string;
};

type BookingData = {
  booking: Booking;
  tutor: TutorProfile | null;
  tutorProfile: Profile | null;
  service: TutorService | null;
  dispute: Dispute | null;
  conversationId: string | null;
};

const statusLabel: Record<BookingStatus, string> = {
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

const methodLabel: Record<BookingMethod, string> = {
  online: "Online",
  offline: "Luring",
  hybrid: "Hybrid",
};

function formatRupiah(
  value: number | null | undefined,
) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value ?? 0);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function getStatusClass(
  status: BookingStatus,
) {
  if (
    status === "requested" ||
    status === "pending"
  ) {
    return "border-amber-400/25 bg-amber-400/10 text-amber-200";
  }

  if (
    status === "confirmed" ||
    status === "paid" ||
    status === "scheduled"
  ) {
    return "border-emerald-400/25 bg-emerald-400/10 text-emerald-200";
  }

  if (status === "ongoing") {
    return "border-sky-400/25 bg-sky-400/10 text-sky-200";
  }

  if (status === "completed") {
    return "border-cyan-400/25 bg-cyan-400/10 text-cyan-200";
  }

  if (status === "disputed") {
    return "border-orange-400/25 bg-orange-400/10 text-orange-200";
  }

  if (
    status === "rejected" ||
    status === "cancelled" ||
    status === "no_show" ||
    status === "refunded"
  ) {
    return "border-red-400/20 bg-red-400/10 text-red-200";
  }

  return "border-white/10 bg-white/5 text-[#bdb7ac]";
}

function disputeStatusLabel(
  status: Dispute["status"],
) {
  if (status === "open") {
    return "Laporan diterima";
  }

  if (status === "investigating") {
    return "Sedang ditinjau";
  }

  if (status === "resolved") {
    return "Laporan selesai diproses";
  }

  return "Laporan ditolak";
}

function resolutionLabel(
  resolution: Dispute["resolution"],
) {
  if (resolution === "refund_learner") {
    return "Dana learner dikembalikan";
  }

  if (resolution === "pay_tutor") {
    return "Tutor dinyatakan berhak menerima pembayaran";
  }

  if (resolution === "partial_refund") {
    return "Sebagian dana dikembalikan";
  }

  if (resolution === "no_action") {
    return "Tidak ada tindakan lanjutan";
  }

  return null;
}

function canReportIssue(
  status: BookingStatus,
) {
  return (
    status !== "cancelled" &&
    status !== "rejected" &&
    status !== "refunded"
  );
}

/*
 * Chat baru tersedia setelah tutor menerima booking.
 *
 * requested / pending
 * -> belum bisa chat
 *
 * confirmed dan status setelahnya
 * -> bisa chat
 *
 * cancelled / rejected / refunded
 * -> chat ditutup
 */
function canChatAfterTutorApproval(
  status: BookingStatus,
) {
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

function BookingDetailContent() {
  const router = useRouter();
  const params = useParams();

  const supabase = useMemo(
    () => createClient(),
    [],
  );

  const bookingId =
    typeof params?.id === "string"
      ? params.id
      : Array.isArray(params?.id)
        ? params.id[0]
        : null;

  const [data, setData] =
    useState<BookingData | null>(null);

  const [review, setReview] =
    useState<BookingReview | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [reporting, setReporting] =
    useState(false);

  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadBooking = useCallback(
    async () => {
      if (!bookingId) {
        return;
      }

      setLoading(true);
      setMessage(null);

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        const {
          data: bookingRow,
          error: bookingError,
        } = await supabase
          .from("bookings")
          .select(`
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
            created_at
          `)
          .eq("id", bookingId)
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle();

        if (bookingError) {
          throw bookingError;
        }

        if (!bookingRow) {
          setData(null);
          setReview(null);
          return;
        }

        const booking =
          bookingRow as Booking;

        const [
          tutorResult,
          serviceResult,
          disputeResult,
          reviewResult,
          conversationResult,
        ] = await Promise.all([
          supabase
            .from("tutor_profiles")
            .select(`
              id,
              user_id,
              headline,
              teaching_bio,
              average_rating,
              total_reviews,
              verification_status
            `)
            .eq("id", booking.tutor_id)
            .limit(1)
            .maybeSingle(),

          supabase
            .from("tutor_services")
            .select(`
              id,
              title,
              service_type,
              method,
              duration_minutes,
              price
            `)
            .eq("id", booking.service_id)
            .limit(1)
            .maybeSingle(),

          supabase
            .from("booking_disputes")
            .select(`
              id,
              booking_id,
              reporter_id,
              reason,
              description,
              status,
              resolution,
              resolved_at,
              created_at
            `)
            .eq("booking_id", booking.id)
            .limit(1)
            .maybeSingle(),

          supabase
            .from("booking_reviews")
            .select(`
              id,
              booking_id,
              learner_id,
              tutor_id,
              rating,
              review_text,
              created_at
            `)
            .eq("booking_id", booking.id)
            .limit(1)
            .maybeSingle(),

          /*
           * Conversation hanya dicari berdasarkan booking.
           *
           * Tidak membuat conversation dari halaman ini.
           * Conversation dibuat otomatis oleh trigger
           * ketika tutor menerima booking.
           */
          supabase
            .from("conversations")
            .select(`
              id,
              booking_id
            `)
            .eq("booking_id", booking.id)
            .limit(1)
            .maybeSingle(),
        ]);

        if (tutorResult.error) {
          throw tutorResult.error;
        }

        if (serviceResult.error) {
          throw serviceResult.error;
        }

        if (
          disputeResult.error &&
          disputeResult.error.code !==
            "PGRST116"
        ) {
          throw disputeResult.error;
        }

        if (
          reviewResult.error &&
          reviewResult.error.code !==
            "PGRST116"
        ) {
          throw reviewResult.error;
        }

        /*
         * Conversation belum tentu ada ketika booking
         * masih requested/pending.
         *
         * Karena itu PGRST116 tidak dianggap error.
         */
        if (
          conversationResult.error &&
          conversationResult.error.code !==
            "PGRST116"
        ) {
          console.warn(
            "Conversation belum tersedia:",
            conversationResult.error,
          );
        }

        const tutor =
          (tutorResult.data as
            | TutorProfile
            | null) ?? null;

        const service =
          (serviceResult.data as
            | TutorService
            | null) ?? null;

        const dispute =
          (disputeResult.data as
            | Dispute
            | null) ?? null;

        const existingReview =
          (reviewResult.data as
            | BookingReview
            | null) ?? null;

        const conversation =
          (conversationResult.data as
            | BookingConversation
            | null) ?? null;

        let tutorProfile: Profile | null =
          null;

        if (tutor) {
          const {
            data: profile,
            error: profileError,
          } = await supabase
            .from("profiles")
            .select(`
              id,
              full_name,
              university,
              study_program,
              semester,
              avatar_url
            `)
            .eq("id", tutor.user_id)
            .limit(1)
            .maybeSingle();

          if (profileError) {
            throw profileError;
          }

          tutorProfile =
            (profile as Profile | null) ??
            null;
        }

        setReview(existingReview);

        setData({
          booking,
          tutor,
          tutorProfile,
          service,
          dispute,
          conversationId:
            conversation?.id ?? null,
        });
      } catch (error) {
        console.error(
          "Failed to load booking:",
          error,
        );

        setMessage({
          type: "error",
          text:
            error instanceof Error
              ? error.message
              : "Gagal memuat detail booking.",
        });
      } finally {
        setLoading(false);
      }
    },
    [
      bookingId,
      router,
      supabase,
    ],
  );

  useEffect(() => {
    void loadBooking();
  }, [loadBooking]);

  const handleReportIssue =
    async () => {
      if (!data) {
        return;
      }

      if (data.dispute) {
        setMessage({
          type: "error",
          text:
            "Booking ini sudah memiliki laporan masalah.",
        });

        return;
      }

      if (
        !canReportIssue(
          data.booking.status,
        )
      ) {
        setMessage({
          type: "error",
          text:
            "Booking ini sudah tidak dapat dilaporkan.",
        });

        return;
      }

      const reason = window.prompt(
        "Apa yang terjadi?\n\nContoh:\n- Tutor tidak datang\n- Sesi tidak terlaksana\n- Tutor membatalkan\n- Masalah lainnya",
      );

      if (!reason?.trim()) {
        return;
      }

      const description =
        window.prompt(
          "Ceritakan kronologi secara singkat. Boleh dikosongkan.",
        );

      setReporting(true);
      setMessage(null);

      try {
        const { error } =
          await supabase.rpc(
            "report_booking_issue",
            {
              p_booking_id:
                data.booking.id,
              p_reason: reason.trim(),
              p_description:
                description?.trim() ||
                null,
            },
          );

        if (error) {
          throw error;
        }

        setMessage({
          type: "success",
          text:
            "Laporan berhasil dikirim. Booking sekarang masuk proses pemeriksaan dan dana tutor tetap ditahan.",
        });

        await loadBooking();
      } catch (error) {
        console.error(
          "Failed to report issue:",
          error,
        );

        setMessage({
          type: "error",
          text:
            error instanceof Error
              ? error.message
              : "Gagal mengirim laporan.",
        });
      } finally {
        setReporting(false);
      }
    };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#11110f] px-6 py-10 text-[#eee8dc]">
        <div className="mx-auto max-w-5xl">
          <div className="h-5 w-28 animate-pulse rounded bg-white/10" />

          <div className="mt-6 h-12 w-96 max-w-full animate-pulse rounded bg-white/10" />

          <div className="mt-4 h-5 w-[32rem] max-w-full animate-pulse rounded bg-white/5" />

          <div className="mt-10 h-96 animate-pulse rounded-3xl border border-white/10 bg-[#181815]" />
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="min-h-screen bg-[#11110f] px-6 py-12 text-[#eee8dc]">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-3xl border border-white/10 bg-[#181815] p-8">
            <p className="text-xs uppercase tracking-[0.24em] text-[#aaa398]">
              Naik Kelas
            </p>

            <h1 className="mt-4 font-serif text-4xl">
              Booking tidak ditemukan
            </h1>

            <p className="mt-4 text-sm leading-7 text-[#aaa398]">
              Booking ini tidak tersedia atau bukan
              milik akun yang sedang login.
            </p>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/booking/saya",
                )
              }
              className="mt-7 rounded-full bg-[#eee8dc] px-5 py-3 text-sm font-semibold text-[#11110f] transition hover:bg-white"
            >
              Kembali ke booking saya
            </button>
          </div>
        </div>
      </main>
    );
  }

  const {
    booking,
    tutor,
    tutorProfile,
    service,
    dispute,
    conversationId,
  } = data;

  const isCompleted =
    booking.status === "completed";

  const tutorUserId =
    tutor?.user_id ?? "";

  const showReportButton =
    canReportIssue(
      booking.status,
    ) && !dispute;

  /*
   * Chat hanya boleh tampil kalau:
   *
   * 1. Tutor sudah menerima booking.
   * 2. Conversation memang sudah dibuat oleh
   *    trigger booking.
   */
  const chatAvailable =
    canChatAfterTutorApproval(
      booking.status,
    ) && Boolean(conversationId);

  return (
    <main className="min-h-screen bg-[#11110f] px-5 py-8 text-[#eee8dc] md:px-8 md:py-10">
      <div className="mx-auto max-w-5xl">

        <button
          type="button"
          onClick={() =>
            router.push(
              "/booking/saya",
            )
          }
          className="text-sm text-[#77736b] transition hover:text-[#eee8dc]"
        >
          ← Kembali ke booking saya
        </button>

        <header className="mt-7 border-b border-white/10 pb-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-[#aaa398]">
                Detail booking
              </p>

              <h1 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">
                {service?.title ||
                  "Sesi bimbingan"}
              </h1>

              <p className="mt-3 text-sm text-[#aaa398]">
                dengan{" "}
                {tutorProfile?.full_name ||
                  "Tutor Naik Kelas"}
              </p>
            </div>

            <span
              className={`w-fit rounded-full border px-4 py-2 text-sm ${getStatusClass(
                booking.status,
              )}`}
            >
              {statusLabel[
                booking.status
              ]}
            </span>
          </div>
        </header>

        {message && (
          <div
            className={`mt-6 rounded-2xl border px-5 py-4 text-sm ${
              message.type ===
              "success"
                ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
                : "border-red-400/20 bg-red-400/10 text-red-100"
            }`}
          >
            {message.text}
          </div>
        )}

        {dispute && (
          <section className="mt-6 rounded-3xl border border-orange-400/20 bg-orange-400/[0.06] p-6">
            <p className="text-xs uppercase tracking-[0.2em] text-orange-200/60">
              Perlindungan booking
            </p>

            <h2 className="mt-3 font-serif text-2xl text-orange-100">
              {disputeStatusLabel(
                dispute.status,
              )}
            </h2>

            <p className="mt-3 max-w-2xl text-sm leading-7 text-orange-100/65">
              Laporan kamu sedang diproses oleh tim
              Naik Kelas. Dana tutor tetap ditahan sampai
              pemeriksaan selesai.
            </p>

            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-orange-200/10 bg-black/10 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[#6f6b63]">
                  Alasan
                </p>

                <p className="mt-2 text-sm text-[#aaa398]">
                  {dispute.reason}
                </p>
              </div>

              <div className="rounded-2xl border border-orange-200/10 bg-black/10 p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[#6f6b63]">
                  Status dana
                </p>

                <p className="mt-2 text-sm text-[#aaa398]">
                  {booking.payout_status ===
                  "held"
                    ? "Masih ditahan"
                    : booking.payout_status ===
                        "refunded"
                      ? "Dana dikembalikan"
                      : booking.payout_status ===
                          "partially_refunded"
                        ? "Sebagian dana dikembalikan"
                        : "Sedang diproses"}
                </p>
              </div>
            </div>

            {dispute.resolution && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-[#aaa398]">
                Keputusan:{" "}
                {resolutionLabel(
                  dispute.resolution,
                )}
              </div>
            )}
          </section>
        )}

        <div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">

          <div className="space-y-5">

            <section className="rounded-3xl border border-white/10 bg-[#181815] p-6">
              <SectionTitle>
                Jadwal sesi
              </SectionTitle>

              <div className="mt-5 grid gap-3 md:grid-cols-2">
                <InfoBox
                  label="Tanggal"
                  value={formatDate(
                    booking.scheduled_start_at,
                  )}
                />

                <InfoBox
                  label="Waktu"
                  value={`${formatTime(
                    booking.scheduled_start_at,
                  )} – ${formatTime(
                    booking.scheduled_end_at,
                  )}`}
                />

                <InfoBox
                  label="Durasi"
                  value={
                    service?.duration_minutes
                      ? `${service.duration_minutes} menit`
                      : `${Math.round(
                          (new Date(
                            booking.scheduled_end_at,
                          ).getTime() -
                            new Date(
                              booking.scheduled_start_at,
                            ).getTime()) /
                            60000,
                        )} menit`
                  }
                />

                <InfoBox
                  label="Metode"
                  value={
                    methodLabel[
                      booking.method
                    ]
                  }
                />
              </div>

              {booking.location_name && (
                <div className="mt-3">
                  <InfoBox
                    label="Lokasi"
                    value={
                      booking.location_name
                    }
                  />
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-white/10 bg-[#181815] p-6">
              <SectionTitle>
                Catatan belajar
              </SectionTitle>

              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#aaa398]">
                {booking.notes ||
                  "Tidak ada catatan tambahan."}
              </p>
            </section>

            <section className="rounded-3xl border border-white/10 bg-[#181815] p-6">
              <SectionTitle>
                Tutor
              </SectionTitle>

              <div className="mt-5">
                <h2 className="font-serif text-2xl">
                  {tutorProfile?.full_name ||
                    "Tutor Naik Kelas"}
                </h2>

                {tutorProfile?.university && (
                  <p className="mt-2 text-sm text-[#aaa398]">
                    {tutorProfile.university}

                    {tutorProfile.study_program
                      ? ` · ${tutorProfile.study_program}`
                      : ""}
                  </p>
                )}

                {tutor?.headline && (
                  <p className="mt-4 text-sm leading-7 text-[#aaa398]">
                    {tutor.headline}
                  </p>
                )}

                {tutor?.teaching_bio && (
                  <p className="mt-4 text-sm leading-7 text-[#77736b]">
                    {tutor.teaching_bio}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-[#aaa398]">
                    Rating{" "}
                    {Number(
                      tutor?.average_rating ??
                        0,
                    ).toFixed(1)}
                  </span>

                  <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-[#aaa398]">
                    {tutor?.total_reviews ??
                      0}{" "}
                    review
                  </span>
                </div>
              </div>
            </section>

          </div>

          <aside className="space-y-5">

            <section className="rounded-3xl border border-white/10 bg-[#181815] p-6">
              <SectionTitle>
                Ringkasan pembayaran
              </SectionTitle>

              <div className="mt-5 space-y-3 text-sm">
                <PriceRow
                  label="Harga sesi"
                  value={formatRupiah(
                    booking.subtotal,
                  )}
                />

                <PriceRow
                  label="Biaya platform"
                  value={formatRupiah(
                    booking.platform_fee,
                  )}
                />

                {booking.discount > 0 && (
                  <PriceRow
                    label="Diskon"
                    value={`- ${formatRupiah(
                      booking.discount,
                    )}`}
                  />
                )}

                <div className="border-t border-white/10 pt-4">
                  <PriceRow
                    label="Total"
                    value={formatRupiah(
                      booking.total_amount,
                    )}
                    strong
                  />
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-white/10 bg-[#131311] p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[#6f6b63]">
                  Status perlindungan dana
                </p>

                <p className="mt-2 text-sm text-[#aaa398]">
                  {booking.payout_status ===
                  "held"
                    ? "Dana masih ditahan sampai sesi aman."
                    : booking.payout_status ===
                        "eligible"
                      ? "Dana sudah memenuhi syarat payout."
                      : booking.payout_status ===
                          "released"
                        ? "Dana sudah diproses untuk tutor."
                        : booking.payout_status ===
                            "refunded"
                          ? "Dana telah dikembalikan."
                          : "Sebagian dana telah dikembalikan."}
                </p>
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-[#181815] p-6">
              <SectionTitle>
                Perlindungan kamu
              </SectionTitle>

              <p className="mt-4 text-sm leading-7 text-[#aaa398]">
                Kalau tutor tidak datang atau sesi
                tidak terlaksana, kamu dapat melaporkan
                masalah. Booking akan masuk pemeriksaan
                dan dana tutor tetap ditahan.
              </p>

              {showReportButton && (
                <button
                  type="button"
                  onClick={
                    handleReportIssue
                  }
                  disabled={reporting}
                  className="mt-5 w-full rounded-full border border-orange-400/25 px-5 py-3 text-sm text-orange-200 transition hover:bg-orange-400/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {reporting
                    ? "Mengirim laporan..."
                    : "Laporkan masalah"}
                </button>
              )}

              {dispute && (
                <div className="mt-5 rounded-2xl border border-orange-400/15 bg-orange-400/[0.05] p-4">
                  <p className="text-sm font-medium text-orange-100">
                    Laporan sudah dibuat
                  </p>

                  <p className="mt-2 text-xs leading-6 text-[#aaa398]">
                    Kamu tidak perlu membuat laporan
                    kedua untuk booking ini.
                  </p>
                </div>
              )}
            </section>

            {/*
             * =====================================================
             * CHAT DENGAN TUTOR
             * =====================================================
             *
             * Chat baru muncul setelah tutor menerima booking.
             *
             * ConversationId hanya tersedia setelah trigger
             * booking membuat conversation.
             */}
            {chatAvailable && (
              <section className="rounded-3xl border border-[#d8cbb8]/20 bg-[#181815] p-6">
                <p className="text-xs uppercase tracking-[0.2em] text-[#aaa398]">
                  Komunikasi
                </p>

                <h2 className="mt-3 font-serif text-2xl">
                  Hubungi tutor
                </h2>

                <p className="mt-3 text-sm leading-7 text-[#77736b]">
                  Booking kamu sudah diterima tutor.
                  Gunakan chat ini untuk koordinasi
                  pembelajaran, jadwal, atau persiapan
                  sesi.
                </p>

                <Link
                  href={`/chat?conversation=${conversationId}`}
                  className="mt-5 flex w-full items-center justify-center rounded-full bg-[#eee8dc] px-5 py-3 text-sm font-semibold text-[#11110f] transition hover:bg-white"
                >
                  Chat dengan tutor
                </Link>
              </section>
            )}

            {/*
             * Saat booking masih menunggu tutor,
             * beri informasi bahwa chat belum tersedia.
             */}
            {(booking.status ===
              "requested" ||
              booking.status ===
                "pending") && (
              <section className="rounded-3xl border border-amber-400/15 bg-amber-400/[0.04] p-6">
                <p className="text-xs uppercase tracking-[0.2em] text-amber-200/60">
                  Komunikasi
                </p>

                <h2 className="mt-3 font-serif text-2xl text-amber-100">
                  Menunggu tutor
                </h2>

                <p className="mt-3 text-sm leading-7 text-[#8e887e]">
                  Chat akan tersedia setelah tutor
                  menerima booking kamu.
                </p>
              </section>
            )}

          </aside>
        </div>

        <section className="mt-5 rounded-3xl border border-white/10 bg-[#181815] p-6">
          <SectionTitle>
            Pembayaran
          </SectionTitle>

          <div className="mt-5">
            <BookingPaymentButton
              bookingId={booking.id}
              status={booking.status}
              totalAmount={booking.total_amount}
              onPaid={loadBooking}
            />
          </div>
        </section>

        {!dispute && tutorUserId && (
          <section className="mt-5 rounded-3xl border border-white/10 bg-[#181815] p-6">
            <SectionTitle>
              Aksi booking
            </SectionTitle>

            <div className="mt-5">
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
                onChanged={loadBooking}
              />
            </div>
          </section>
        )}

        <section className="mt-5 rounded-3xl border border-white/10 bg-[#181815] p-6">
          <BookingTimeline
            bookingId={booking.id}
          />
        </section>

        {isCompleted && !dispute && (
          <div className="mt-5">
            <BookingReviewForm
              bookingId={booking.id}
              tutorName={
                tutorProfile?.full_name ||
                "Tutor Naik Kelas"
              }
              existingReview={review}
              onSubmitted={async () => {
                await loadBooking();
              }}
            />
          </div>
        )}

      </div>
    </main>
  );
}

function SectionTitle({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <h2 className="font-serif text-2xl text-[#eee8dc]">
      {children}
    </h2>
  );
}

function InfoBox({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#131311] p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-[#6f6b63]">
        {label}
      </p>

      <p className="mt-2 text-sm leading-6 text-[#aaa398]">
        {value}
      </p>
    </div>
  );
}

function PriceRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span
        className={
          strong
            ? "font-medium text-[#eee8dc]"
            : "text-[#77736b]"
        }
      >
        {label}
      </span>

      <span
        className={
          strong
            ? "font-serif text-xl text-[#eee8dc]"
            : "text-[#aaa398]"
        }
      >
        {value}
      </span>
    </div>
  );
}

export default function BookingDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#11110f] px-6 py-10 text-[#eee8dc]">
          <div className="mx-auto max-w-5xl">
            <div className="h-5 w-28 animate-pulse rounded bg-white/10" />

            <div className="mt-6 h-12 w-96 max-w-full animate-pulse rounded bg-white/10" />

            <div className="mt-10 h-96 animate-pulse rounded-3xl border border-white/10 bg-[#181815]" />
          </div>
        </main>
      }
    >
      <BookingDetailContent />
    </Suspense>
  );
}