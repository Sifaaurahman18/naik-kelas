"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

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

type Props = {
  bookingId: string;
  bookingUserId: string;
  tutorUserId: string;
  status: BookingStatus | string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  payoutStatus?: string | null;
  onChanged?: () => void;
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

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function getRoleLabel(role: "learner" | "tutor") {
  return role === "tutor" ? "Tutor" : "Learner";
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "Terjadi kesalahan. Silakan coba lagi.";
}

function getStatusLabel(status: string) {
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
      return "Sedang ditinjau";

    case "refunded":
      return "Dana dikembalikan";

    default:
      return status.replaceAll("_", " ");
  }
}

function getPayoutLabel(payoutStatus?: string | null) {
  switch (payoutStatus) {
    case "held":
      return "Dana ditahan";

    case "eligible":
      return "Siap diproses";

    case "released":
      return "Dana dilepas";

    case "refunded":
      return "Dana dikembalikan";

    case "partially_refunded":
      return "Sebagian dana dikembalikan";

    default:
      return payoutStatus || "Belum ditentukan";
  }
}

export default function BookingLifecycleActions({
  bookingId,
  bookingUserId,
  tutorUserId,
  status,
  scheduledStartAt,
  scheduledEndAt,
  payoutStatus,
  onChanged,
}: Props) {
  const supabase = useMemo(() => createClient(), []);

  const [currentUserId, setCurrentUserId] = useState<string | null>(
    null,
  );

  const [loadingUser, setLoadingUser] = useState(true);
  const [processing, setProcessing] = useState(false);

  const [showCancelModal, setShowCancelModal] =
    useState(false);

  const [showNoShowModal, setShowNoShowModal] =
    useState(false);

  const [reason, setReason] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [clock, setClock] = useState(() => Date.now());

  useEffect(() => {
    let active = true;

    async function loadUser() {
      setLoadingUser(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) {
        return;
      }

      setCurrentUserId(user?.id ?? null);
      setLoadingUser(false);
    }

    loadUser();

    return () => {
      active = false;
    };
  }, [supabase]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setClock(Date.now());
    }, 30_000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  const role = useMemo(() => {
    if (!currentUserId) {
      return null;
    }

    if (currentUserId === bookingUserId) {
      return "learner" as const;
    }

    if (currentUserId === tutorUserId) {
      return "tutor" as const;
    }

    return null;
  }, [
    currentUserId,
    bookingUserId,
    tutorUserId,
  ]);

  const sessionStart = new Date(
    scheduledStartAt,
  ).getTime();

  const sessionEnd = new Date(
    scheduledEndAt,
  ).getTime();

  const sessionStarted =
    clock >= sessionStart;

  const sessionEnded =
    clock >= sessionEnd;

  const canCancel =
    !!role &&
    !sessionStarted &&
    ![
      "completed",
      "cancelled",
      "rejected",
      "refunded",
      "disputed",
    ].includes(status);

  const canStartSession =
    role === "tutor" &&
    sessionStarted &&
    ![
      "ongoing",
      "completed",
      "cancelled",
      "rejected",
      "refunded",
      "disputed",
      "no_show",
    ].includes(status);

  const canCompleteSession =
    role === "tutor" &&
    status === "ongoing";

  const canReportNoShow =
    !!role &&
    sessionStarted &&
    ![
      "cancelled",
      "rejected",
      "completed",
      "refunded",
      "disputed",
    ].includes(status);

  async function handleStartSession() {
    if (!canStartSession) {
      return;
    }

    setProcessing(true);
    setError("");
    setSuccess("");

    try {
      const { error: rpcError } =
        await supabase.rpc(
          "start_booking_session",
          {
            p_booking_id: bookingId,
          },
        );

      if (rpcError) {
        throw rpcError;
      }

      setSuccess(
        "Sesi berhasil dimulai. Status booking sekarang sedang berlangsung.",
      );

      onChanged?.();
    } catch (err) {
      console.error(err);

      setError(
        getErrorMessage(err),
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleCompleteSession() {
    if (!canCompleteSession) {
      return;
    }

    setProcessing(true);
    setError("");
    setSuccess("");

    try {
      const { error: rpcError } =
        await supabase.rpc(
          "complete_booking_session",
          {
            p_booking_id: bookingId,
          },
        );

      if (rpcError) {
        throw rpcError;
      }

      setSuccess(
        "Sesi berhasil diselesaikan. Booking sekarang masuk proses payout dan learner dapat memberikan review.",
      );

      onChanged?.();
    } catch (err) {
      console.error(err);

      setError(
        getErrorMessage(err),
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleCancel() {
    if (!role || !canCancel) {
      return;
    }

    setProcessing(true);
    setError("");
    setSuccess("");

    try {
      const { error: rpcError } =
        await supabase.rpc(
          "cancel_booking",
          {
            p_booking_id: bookingId,
            p_reason:
              reason.trim() || null,
          },
        );

      if (rpcError) {
        throw rpcError;
      }

      setShowCancelModal(false);
      setReason("");

      setSuccess(
        role === "tutor"
          ? "Booking berhasil dibatalkan. Learner akan melihat status terbaru."
          : "Booking berhasil dibatalkan. Status transaksi sudah diperbarui.",
      );

      onChanged?.();
    } catch (err) {
      console.error(err);

      setError(
        getErrorMessage(err),
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleNoShow() {
    if (!role || !canReportNoShow) {
      return;
    }

    setProcessing(true);
    setError("");
    setSuccess("");

    try {
      const { error: rpcError } =
        await supabase.rpc(
          "report_booking_no_show",
          {
            p_booking_id: bookingId,
            p_reason:
              reason.trim() || null,
          },
        );

      if (rpcError) {
        throw rpcError;
      }

      setShowNoShowModal(false);
      setReason("");

      setSuccess(
        "Laporan sudah dibuat. Dana tetap ditahan sampai pemeriksaan selesai.",
      );

      onChanged?.();
    } catch (err) {
      console.error(err);

      setError(
        getErrorMessage(err),
      );
    } finally {
      setProcessing(false);
    }
  }

  if (loadingUser) {
    return null;
  }

  if (!role) {
    return null;
  }

  return (
    <>
      <section className="border border-white/10 bg-[#171714]">
        <div className="border-b border-white/10 px-6 py-5 sm:px-7">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/30">
            Perlindungan sesi
          </p>

          <h2 className="mt-2 font-serif text-2xl text-white">
            Status dan tindakan booking
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
            Status sesi dikontrol melalui sistem Naik Kelas agar
            perubahan booking tetap tercatat dan aman.
          </p>
        </div>

        <div className="space-y-5 p-6 sm:p-7">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="border border-white/10 bg-white/[0.025] p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-white/30">
                Peran kamu
              </p>

              <p className="mt-2 text-sm font-medium text-white/80">
                {getRoleLabel(role)}
              </p>
            </div>

            <div className="border border-white/10 bg-white/[0.025] p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-white/30">
                Status sesi
              </p>

              <p className="mt-2 text-sm font-medium text-white/80">
                {getStatusLabel(status)}
              </p>
            </div>

            <div className="border border-white/10 bg-white/[0.025] p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-white/30">
                Perlindungan dana
              </p>

              <p className="mt-2 text-sm font-medium text-[#d7c79e]">
                {getPayoutLabel(
                  payoutStatus,
                )}
              </p>
            </div>
          </div>

          {status === "scheduled" &&
            !sessionStarted && (
              <div className="border border-emerald-300/15 bg-emerald-300/[0.04] p-4">
                <p className="text-sm font-medium text-emerald-100">
                  Sesi belum dimulai
                </p>

                <p className="mt-1 text-xs leading-5 text-white/40">
                  Tombol mulai sesi akan aktif ketika
                  waktu booking sudah tiba.
                </p>
              </div>
            )}

          {sessionStarted &&
            !sessionEnded &&
            status === "ongoing" && (
              <div className="border border-sky-300/20 bg-sky-300/[0.05] p-4">
                <p className="text-sm font-medium text-sky-100">
                  Sesi sedang berlangsung
                </p>

                <p className="mt-1 text-xs leading-5 text-white/40">
                  Jika sesi sudah selesai, tutor dapat
                  menekan tombol Selesaikan Sesi.
                </p>
              </div>
            )}

          {sessionEnded &&
            status === "ongoing" && (
              <div className="border border-[#d7c79e]/20 bg-[#d7c79e]/[0.05] p-4">
                <p className="text-sm font-medium text-[#e4d9b9]">
                  Waktu jadwal sesi sudah berakhir
                </p>

                <p className="mt-1 text-xs leading-5 text-white/40">
                  Tutor tetap dapat menyelesaikan sesi
                  setelah sesi berakhir.
                </p>
              </div>
            )}

          {status === "completed" && (
            <div className="border border-emerald-300/20 bg-emerald-300/[0.05] p-4">
              <p className="text-sm font-medium text-emerald-100">
                Sesi selesai
              </p>

              <p className="mt-1 text-xs leading-5 text-white/40">
                Sesi sudah selesai dan dana tutor masuk
                status siap diproses.
              </p>
            </div>
          )}

          {success && (
            <div className="border border-emerald-400/20 bg-emerald-400/[0.06] p-4">
              <p className="text-sm font-medium text-emerald-100">
                {success}
              </p>
            </div>
          )}

          {error && (
            <div className="border border-red-400/20 bg-red-400/[0.06] p-4">
              <p className="text-sm font-medium text-red-100">
                {error}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {canStartSession && (
              <button
                type="button"
                onClick={handleStartSession}
                disabled={processing}
                className="bg-[#eee8dc] px-5 py-3 text-sm font-semibold text-[#171714] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {processing
                  ? "Memulai..."
                  : "Mulai Sesi"}
              </button>
            )}

            {canCompleteSession && (
              <button
                type="button"
                onClick={handleCompleteSession}
                disabled={processing}
                className="bg-emerald-200 px-5 py-3 text-sm font-semibold text-[#171714] transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {processing
                  ? "Menyelesaikan..."
                  : "Selesaikan Sesi"}
              </button>
            )}

            {canCancel && (
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setSuccess("");
                  setReason("");
                  setShowCancelModal(true);
                }}
                disabled={processing}
                className="border border-red-300/20 bg-red-400/[0.04] px-5 py-3 text-sm font-medium text-red-100 transition hover:border-red-300/35 hover:bg-red-400/[0.08] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Batalkan booking
              </button>
            )}

            {canReportNoShow && (
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setSuccess("");
                  setReason("");
                  setShowNoShowModal(true);
                }}
                disabled={processing}
                className="border border-[#d7c79e]/25 bg-[#d7c79e]/[0.06] px-5 py-3 text-sm font-medium text-[#e4d9b9] transition hover:border-[#d7c79e]/40 hover:bg-[#d7c79e]/[0.1] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Laporkan tidak hadir
              </button>
            )}

            {!canStartSession &&
              !canCompleteSession &&
              !canCancel &&
              !canReportNoShow && (
                <p className="text-xs leading-5 text-white/30">
                  Tidak ada tindakan yang tersedia
                  untuk status booking saat ini.
                </p>
              )}
          </div>

          <div className="border-t border-white/10 pt-5">
            <p className="text-xs leading-5 text-white/30">
              Jadwal sesi:{" "}
              <span className="text-white/50">
                {formatDateTime(
                  scheduledStartAt,
                )}
              </span>
              {" – "}
              <span className="text-white/50">
                {formatTime(
                  scheduledEndAt,
                )}
              </span>
            </p>
          </div>
        </div>
      </section>

      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5">
          <div className="w-full max-w-lg border border-white/10 bg-[#181815] shadow-2xl">
            <div className="border-b border-white/10 px-6 py-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-red-200/50">
                Batalkan booking
              </p>

              <h3 className="mt-2 font-serif text-2xl text-white">
                Yakin ingin membatalkan?
              </h3>

              <p className="mt-2 text-sm leading-6 text-white/45">
                Tindakan ini akan mengubah status booking
                menjadi dibatalkan dan dicatat dalam
                riwayat.
              </p>
            </div>

            <div className="space-y-5 p-6">
              <div>
                <label
                  htmlFor="cancel-reason"
                  className="text-xs font-medium text-white/55"
                >
                  Alasan pembatalan
                </label>

                <textarea
                  id="cancel-reason"
                  value={reason}
                  onChange={(event) =>
                    setReason(
                      event.target.value,
                    )
                  }
                  rows={4}
                  placeholder="Contoh: Ada perubahan jadwal kuliah."
                  className="mt-2 w-full resize-none border border-white/10 bg-white/[0.025] px-4 py-3 text-sm text-white outline-none placeholder:text-white/20 focus:border-white/25"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowCancelModal(
                      false,
                    );
                    setReason("");
                  }}
                  disabled={processing}
                  className="border border-white/10 px-5 py-3 text-sm text-white/55 transition hover:bg-white/[0.04] hover:text-white"
                >
                  Kembali
                </button>

                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={processing}
                  className="bg-red-200 px-5 py-3 text-sm font-semibold text-[#171714] transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {processing
                    ? "Membatalkan..."
                    : "Ya, batalkan booking"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showNoShowModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5">
          <div className="w-full max-w-lg border border-white/10 bg-[#181815] shadow-2xl">
            <div className="border-b border-white/10 px-6 py-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d7c79e]/50">
                Laporan ketidakhadiran
              </p>

              <h3 className="mt-2 font-serif text-2xl text-white">
                Laporkan pihak lain tidak hadir
              </h3>

              <p className="mt-2 text-sm leading-6 text-white/45">
                Laporan akan masuk ke pemeriksaan admin.
                Dana tetap ditahan selama sengketa diperiksa.
              </p>
            </div>

            <div className="space-y-5 p-6">
              <div className="border border-[#d7c79e]/15 bg-[#d7c79e]/[0.04] p-4">
                <p className="text-sm font-medium text-[#e4d9b9]">
                  Pastikan sesi memang tidak berlangsung.
                </p>

                <p className="mt-1 text-xs leading-5 text-white/40">
                  Laporan ini akan tercatat sebagai bagian
                  dari riwayat booking dan dapat diperiksa
                  admin.
                </p>
              </div>

              <div>
                <label
                  htmlFor="no-show-reason"
                  className="text-xs font-medium text-white/55"
                >
                  Keterangan
                </label>

                <textarea
                  id="no-show-reason"
                  value={reason}
                  onChange={(event) =>
                    setReason(
                      event.target.value,
                    )
                  }
                  rows={4}
                  placeholder="Contoh: Tutor tidak hadir setelah menunggu 20 menit."
                  className="mt-2 w-full resize-none border border-white/10 bg-white/[0.025] px-4 py-3 text-sm text-white outline-none placeholder:text-white/20 focus:border-white/25"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowNoShowModal(
                      false,
                    );
                    setReason("");
                  }}
                  disabled={processing}
                  className="border border-white/10 px-5 py-3 text-sm text-white/55 transition hover:bg-white/[0.04] hover:text-white"
                >
                  Kembali
                </button>

                <button
                  type="button"
                  onClick={handleNoShow}
                  disabled={processing}
                  className="bg-[#d7c79e] px-5 py-3 text-sm font-semibold text-[#171714] transition hover:bg-[#e4d9b9] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {processing
                    ? "Mengirim..."
                    : "Kirim laporan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}