"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase/client";

type DisputeStatus =
  | "open"
  | "investigating"
  | "resolved"
  | "rejected";

type Resolution =
  | "refund_learner"
  | "pay_tutor"
  | "partial_refund"
  | "no_action"
  | null;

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

type Booking = {
  id: string;
  user_id: string;
  tutor_id: string;
  service_id: string;
  scheduled_start_at: string;
  scheduled_end_at: string;
  method: "online" | "offline" | "hybrid";
  location_name: string | null;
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
  created_at: string;
};

type Profile = {
  id: string;
  full_name: string | null;
  university: string | null;
  study_program: string | null;
  semester: number | null;
};

type TutorProfile = {
  id: string;
  user_id: string;
  headline: string | null;
  average_rating: number | null;
  total_reviews: number | null;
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
  status: DisputeStatus;
  resolution: Resolution;
  refund_amount: number | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
};

type DisputeWithDetails = {
  dispute: Dispute;
  booking: Booking | null;
  learner: Profile | null;
  tutorProfile: TutorProfile | null;
  tutorUser: Profile | null;
  service: TutorService | null;
};

type FilterKey =
  | "open"
  | "resolved"
  | "all";

function formatRupiah(
  value: number | null | undefined,
) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value ?? 0);
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusLabel(
  status: DisputeStatus,
) {
  if (status === "open") {
    return "Laporan baru";
  }

  if (status === "investigating") {
    return "Sedang ditinjau";
  }

  if (status === "resolved") {
    return "Selesai";
  }

  return "Ditolak";
}

function resolutionLabel(
  resolution: Resolution,
) {
  if (resolution === "refund_learner") {
    return "Refund learner";
  }

  if (resolution === "pay_tutor") {
    return "Bayar tutor";
  }

  if (resolution === "partial_refund") {
    return "Partial refund";
  }

  if (resolution === "no_action") {
    return "Tidak ada tindakan";
  }

  return "Belum diputuskan";
}

function statusClass(
  status: DisputeStatus,
) {
  if (
    status === "open" ||
    status === "investigating"
  ) {
    return "border-orange-400/25 bg-orange-400/10 text-orange-200";
  }

  if (status === "resolved") {
    return "border-emerald-400/25 bg-emerald-400/10 text-emerald-200";
  }

  return "border-red-400/20 bg-red-400/10 text-red-200";
}

export default function AdminDisputePage() {
  const router = useRouter();
  const supabase = createClient();

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [disputes, setDisputes] =
    useState<DisputeWithDetails[]>([]);

  const [filter, setFilter] =
    useState<FilterKey>("open");

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [processingId, setProcessingId] =
    useState<string | null>(null);

  const [message, setMessage] =
    useState<{
      type: "success" | "error";
      text: string;
    } | null>(null);

  const loadDisputes =
    useCallback(
      async (showLoader = true) => {
        if (showLoader) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }

        setMessage(null);

        try {
          const {
            data: { user },
            error: authError,
          } =
            await supabase.auth.getUser();

          if (authError || !user) {
            router.replace("/login");
            return;
          }

          const { data: profile, error: profileError } =
            await supabase
              .from("profiles")
              .select(
                "id, full_name, is_admin, account_status",
              )
              .eq("id", user.id)
              .limit(1)
              .maybeSingle();

          if (profileError) {
            throw profileError;
          }

          if (
            !profile?.is_admin ||
            profile.account_status !==
              "active"
          ) {
            router.replace("/dashboard");
            return;
          }

          const {
            data: disputeRows,
            error: disputeError,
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
                resolved_by,
                resolved_at,
                created_at
              `,
            )
            .order("created_at", {
              ascending: false,
            });

          if (disputeError) {
            throw disputeError;
          }

          const rows =
            (disputeRows ?? []) as Dispute[];

          if (rows.length === 0) {
            setDisputes([]);
            return;
          }

          const bookingIds = Array.from(
            new Set(
              rows.map(
                (dispute) =>
                  dispute.booking_id,
              ),
            ),
          );

          const reporterIds = Array.from(
            new Set(
              rows.map(
                (dispute) =>
                  dispute.reporter_id,
              ),
            ),
          );

          const [
            bookingsResult,
            profilesResult,
          ] = await Promise.all([
            supabase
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
                  notes,
                  status,
                  subtotal,
                  platform_fee,
                  discount,
                  total_amount,
                  tutor_earning,
                  payout_status,
                  payout_released_at,
                  created_at
                `,
              )
              .in("id", bookingIds),

            supabase
              .from("profiles")
              .select(
                `
                  id,
                  full_name,
                  university,
                  study_program,
                  semester
                `,
              )
              .in(
                "id",
                reporterIds,
              ),
          ]);

          if (bookingsResult.error) {
            throw bookingsResult.error;
          }

          if (profilesResult.error) {
            throw profilesResult.error;
          }

          const bookings =
            (bookingsResult.data ??
              []) as Booking[];

          const learners =
            (profilesResult.data ??
              []) as Profile[];

          const bookingMap = new Map<
            string,
            Booking
          >();

          for (const booking of bookings) {
            bookingMap.set(
              booking.id,
              booking,
            );
          }

          const profileMap = new Map<
            string,
            Profile
          >();

          for (const profile of learners) {
            profileMap.set(
              profile.id,
              profile,
            );
          }

          const tutorIds = Array.from(
            new Set(
              bookings.map(
                (booking) =>
                  booking.tutor_id,
              ),
            ),
          );

          const serviceIds = Array.from(
            new Set(
              bookings.map(
                (booking) =>
                  booking.service_id,
              ),
            ),
          );

          let tutorProfiles: TutorProfile[] =
            [];

          let services: TutorService[] =
            [];

          if (tutorIds.length > 0) {
            const result =
              await supabase
                .from("tutor_profiles")
                .select(
                  `
                    id,
                    user_id,
                    headline,
                    average_rating,
                    total_reviews
                  `,
                )
                .in(
                  "id",
                  tutorIds,
                );

            if (result.error) {
              throw result.error;
            }

            tutorProfiles =
              (result.data ??
                []) as TutorProfile[];
          }

          if (serviceIds.length > 0) {
            const result =
              await supabase
                .from("tutor_services")
                .select(
                  `
                    id,
                    title,
                    duration_minutes,
                    price
                  `,
                )
                .in(
                  "id",
                  serviceIds,
                );

            if (result.error) {
              throw result.error;
            }

            services =
              (result.data ??
                []) as TutorService[];
          }

          const tutorMap = new Map<
            string,
            TutorProfile
          >();

          for (const tutor of tutorProfiles) {
            tutorMap.set(
              tutor.id,
              tutor,
            );
          }

          const serviceMap = new Map<
            string,
            TutorService
          >();

          for (const service of services) {
            serviceMap.set(
              service.id,
              service,
            );
          }

          const tutorUserIds =
            Array.from(
              new Set(
                tutorProfiles.map(
                  (tutor) =>
                    tutor.user_id,
                ),
              ),
            );

          let tutorUsers: Profile[] =
            [];

          if (tutorUserIds.length > 0) {
            const result =
              await supabase
                .from("profiles")
                .select(
                  `
                    id,
                    full_name,
                    university,
                    study_program,
                    semester
                  `,
                )
                .in(
                  "id",
                  tutorUserIds,
                );

            if (result.error) {
              throw result.error;
            }

            tutorUsers =
              (result.data ??
                []) as Profile[];
          }

          const tutorUserMap = new Map<
            string,
            Profile
          >();

          for (const profile of tutorUsers) {
            tutorUserMap.set(
              profile.id,
              profile,
            );
          }

          const enriched =
            rows.map(
              (dispute) => {
                const booking =
                  bookingMap.get(
                    dispute.booking_id,
                  ) ?? null;

                const tutorProfile =
                  booking
                    ? tutorMap.get(
                        booking.tutor_id,
                      ) ?? null
                    : null;

                const tutorUser =
                  tutorProfile
                    ? tutorUserMap.get(
                        tutorProfile.user_id,
                      ) ?? null
                    : null;

                return {
                  dispute,
                  booking,
                  learner:
                    profileMap.get(
                      dispute.reporter_id,
                    ) ?? null,
                  tutorProfile,
                  tutorUser,
                  service: booking
                    ? serviceMap.get(
                        booking.service_id,
                      ) ?? null
                    : null,
                };
              },
            );

          setDisputes(enriched);
        } catch (error) {
          console.error(
            "Failed to load disputes:",
            error,
          );

          setMessage({
            type: "error",
            text:
              error instanceof Error
                ? error.message
                : "Gagal memuat dispute.",
          });
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      [router, supabase],
    );

  useEffect(() => {
    loadDisputes();
  }, [loadDisputes]);

  const openDisputes = useMemo(
    () =>
      disputes.filter(
        (item) =>
          item.dispute.status ===
            "open" ||
          item.dispute.status ===
            "investigating",
      ),
    [disputes],
  );

  const resolvedDisputes = useMemo(
    () =>
      disputes.filter(
        (item) =>
          item.dispute.status ===
          "resolved",
      ),
    [disputes],
  );

  const visibleDisputes = useMemo(() => {
    if (filter === "open") {
      return openDisputes;
    }

    if (filter === "resolved") {
      return resolvedDisputes;
    }

    return disputes;
  }, [
    disputes,
    filter,
    openDisputes,
    resolvedDisputes,
  ]);

  const selected = useMemo(
    () =>
      disputes.find(
        (item) =>
          item.dispute.id ===
          selectedId,
      ) ?? null,
    [disputes, selectedId],
  );

  const handleResolve = async (
    item: DisputeWithDetails,
    resolution:
      | "refund_learner"
      | "pay_tutor",
  ) => {
    const learnerName =
      item.learner?.full_name ||
      "learner";

    const tutorName =
      item.tutorUser?.full_name ||
      "tutor";

    const confirmation =
      resolution === "refund_learner"
        ? `Refund booking untuk ${learnerName}? Tutor ${tutorName} tidak akan menerima payout dari booking ini.`
        : `Nyatakan tutor ${tutorName} berhak menerima pembayaran dan lanjutkan booking ke payout eligible?`;

    if (
      !window.confirm(
        confirmation,
      )
    ) {
      return;
    }

    setProcessingId(
      item.dispute.id,
    );

    setMessage(null);

    try {
      const { error } =
        await supabase.rpc(
          "resolve_booking_dispute",
          {
            p_dispute_id:
              item.dispute.id,
            p_resolution:
              resolution,
            p_refund_amount:
              resolution ===
              "refund_learner"
                ? Number(
                    item.booking
                      ?.total_amount ??
                      0,
                  )
                : null,
          },
        );

      if (error) {
        throw error;
      }

      setMessage({
        type: "success",
        text:
          resolution ===
          "refund_learner"
            ? "Dispute selesai. Booking ditandai refunded dan dana tutor tetap tidak dilepas."
            : "Dispute selesai. Booking dinyatakan layak masuk proses payout tutor.",
      });

      setSelectedId(null);

      await loadDisputes(false);
    } catch (error) {
      console.error(
        "Failed to resolve dispute:",
        error,
      );

      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal memproses dispute.",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handlePartialRefund = async (
    item: DisputeWithDetails,
  ) => {
    const total =
      Number(
        item.booking?.total_amount ??
          0,
      );

    const raw =
      window.prompt(
        `Masukkan nominal refund sebagian.\nTotal booking: ${formatRupiah(total)}`,
      );

    if (raw === null) {
      return;
    }

    const amount = Number(
      raw.replace(/[^\d]/g, ""),
    );

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount >= total
    ) {
      setMessage({
        type: "error",
        text:
          "Nominal partial refund harus lebih dari Rp0 dan lebih kecil dari total booking.",
      });

      return;
    }

    if (
      !window.confirm(
        `Refund sebagian sebesar ${formatRupiah(
          amount,
        )}?`,
      )
    ) {
      return;
    }

    setProcessingId(
      item.dispute.id,
    );

    setMessage(null);

    try {
      const { error } =
        await supabase.rpc(
          "resolve_booking_dispute",
          {
            p_dispute_id:
              item.dispute.id,
            p_resolution:
              "partial_refund",
            p_refund_amount:
              amount,
          },
        );

      if (error) {
        throw error;
      }

      setMessage({
        type: "success",
        text:
          `Partial refund ${formatRupiah(
            amount,
          )} dicatat. Booking sekarang selesai diproses.`,
      });

      setSelectedId(null);

      await loadDisputes(false);
    } catch (error) {
      console.error(
        "Failed to partial refund:",
        error,
      );

      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Gagal memproses partial refund.",
      });
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#11110f] px-6 py-10 text-[#eee8dc]">
        <div className="mx-auto max-w-6xl">
          <div className="h-5 w-32 animate-pulse rounded bg-white/10" />

          <div className="mt-5 h-12 w-80 animate-pulse rounded bg-white/10" />

          <div className="mt-10 h-96 animate-pulse rounded-3xl border border-white/10 bg-[#181815]" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#11110f] px-5 py-8 text-[#eee8dc] md:px-8 md:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-5 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <button
              type="button"
              onClick={() =>
                router.push("/admin")
              }
              className="text-sm text-[#77736b] transition hover:text-[#eee8dc]"
            >
              ← Kembali ke admin
            </button>

            <p className="mt-6 text-xs uppercase tracking-[0.25em] text-[#aaa398]">
              Naik Kelas Admin
            </p>

            <h1 className="mt-3 font-serif text-4xl leading-tight md:text-5xl">
              Dispute Center
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-7 text-[#aaa398]">
              Tinjau laporan masalah antara learner dan
              tutor sebelum menentukan status dana dan
              kelanjutan payout.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              loadDisputes(false)
            }
            disabled={refreshing}
            className="w-fit rounded-full border border-white/15 px-5 py-2.5 text-sm text-[#eee8dc] transition hover:border-white/30 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {refreshing
              ? "Memuat..."
              : "Refresh"}
          </button>
        </header>

        {message && (
          <div
            className={`mt-6 rounded-2xl border px-5 py-4 text-sm ${
              message.type === "success"
                ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
                : "border-red-400/20 bg-red-400/10 text-red-100"
            }`}
          >
            {message.text}
          </div>
        )}

        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Perlu ditinjau"
            value={openDisputes.length}
            description="Laporan yang belum selesai"
          />

          <StatCard
            label="Selesai"
            value={resolvedDisputes.length}
            description="Dispute yang sudah diputuskan"
          />

          <StatCard
            label="Total kasus"
            value={disputes.length}
            description="Seluruh laporan"
          />
        </section>

        <section className="mt-10">
          <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4">
            <FilterButton
              active={filter === "open"}
              onClick={() =>
                setFilter("open")
              }
              label="Perlu ditinjau"
              count={
                openDisputes.length
              }
            />

            <FilterButton
              active={
                filter === "resolved"
              }
              onClick={() =>
                setFilter("resolved")
              }
              label="Selesai"
              count={
                resolvedDisputes.length
              }
            />

            <FilterButton
              active={filter === "all"}
              onClick={() =>
                setFilter("all")
              }
              label="Semua"
              count={disputes.length}
            />
          </div>

          {visibleDisputes.length ===
          0 ? (
            <div className="mt-6 rounded-3xl border border-dashed border-white/10 bg-[#151512] px-6 py-16 text-center">
              <p className="font-serif text-2xl">
                Tidak ada dispute
              </p>

              <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[#77736b]">
                Belum ada laporan yang sesuai
                dengan filter ini.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid gap-4">
              {visibleDisputes.map(
                (item) => (
                  <DisputeCard
                    key={
                      item.dispute.id
                    }
                    item={item}
                    selected={
                      selectedId ===
                      item.dispute.id
                    }
                    processing={
                      processingId ===
                      item.dispute.id
                    }
                    onOpen={() =>
                      setSelectedId(
                        item.dispute.id,
                      )
                    }
                  />
                ),
              )}
            </div>
          )}
        </section>

        {selected && (
          <DisputeDetail
            item={selected}
            processing={
              processingId ===
              selected.dispute.id
            }
            onClose={() =>
              setSelectedId(null)
            }
            onRefund={() =>
              handleResolve(
                selected,
                "refund_learner",
              )
            }
            onPayTutor={() =>
              handleResolve(
                selected,
                "pay_tutor",
              )
            }
            onPartialRefund={() =>
              handlePartialRefund(
                selected,
              )
            }
          />
        )}
      </div>
    </main>
  );
}

function StatCard({
  label,
  value,
  description,
}: {
  label: string;
  value: number;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#181815] p-5">
      <p className="text-xs uppercase tracking-[0.16em] text-[#8f8a80]">
        {label}
      </p>

      <p className="mt-3 font-serif text-4xl">
        {value}
      </p>

      <p className="mt-2 text-xs text-[#77736b]">
        {description}
      </p>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-sm transition ${
        active
          ? "border-[#eee8dc] bg-[#eee8dc] text-[#11110f]"
          : "border-white/10 text-[#aaa398] hover:border-white/25 hover:text-[#eee8dc]"
      }`}
    >
      {label}

      <span className="ml-2 opacity-60">
        {count}
      </span>
    </button>
  );
}

function DisputeCard({
  item,
  selected,
  processing,
  onOpen,
}: {
  item: DisputeWithDetails;
  selected: boolean;
  processing: boolean;
  onOpen: () => void;
}) {
  const learner =
    item.learner?.full_name ||
    "Learner";

  const tutor =
    item.tutorUser?.full_name ||
    "Tutor";

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`w-full rounded-3xl border bg-[#181815] p-5 text-left transition md:p-6 ${
        selected
          ? "border-orange-300/30"
          : "border-white/10 hover:border-white/20"
      }`}
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs ${statusClass(
                item.dispute.status,
              )}`}
            >
              {statusLabel(
                item.dispute.status,
              )}
            </span>

            <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-[#8f8a80]">
              {resolutionLabel(
                item.dispute
                  .resolution,
              )}
            </span>
          </div>

          <h2 className="mt-4 font-serif text-2xl">
            {item.service?.title ||
              "Booking"}
          </h2>

          <p className="mt-2 text-sm text-[#aaa398]">
            {learner}{" "}
            <span className="text-[#55524c]">
              vs.
            </span>{" "}
            {tutor}
          </p>

          <p className="mt-3 text-sm text-orange-200">
            {item.dispute.reason}
          </p>
        </div>

        <div className="shrink-0 md:text-right">
          <p className="text-xs uppercase tracking-[0.15em] text-[#6f6b63]">
            Nilai booking
          </p>

          <p className="mt-2 font-serif text-2xl">
            {formatRupiah(
              item.booking
                ?.total_amount,
            )}
          </p>

          <p className="mt-1 text-xs text-[#77736b]">
            Dana:{" "}
            {item.booking
              ?.payout_status ||
              "unknown"}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 border-t border-white/10 pt-5 md:grid-cols-3">
        <InfoItem
          label="Dilaporkan"
          value={formatDateTime(
            item.dispute
              .created_at,
          )}
        />

        <InfoItem
          label="Jadwal"
          value={
            item.booking
              ? `${formatDateTime(
                  item.booking
                    .scheduled_start_at,
                )} – ${formatTime(
                  item.booking
                    .scheduled_end_at,
                )}`
              : "-"
          }
        />

        <InfoItem
          label="Metode"
          value={
            item.booking
              ? item.booking
                  .method
              : "-"
          }
        />
      </div>

      {processing && (
        <p className="mt-4 text-xs text-[#77736b]">
          Memproses keputusan...
        </p>
      )}
    </button>
  );
}

function DisputeDetail({
  item,
  processing,
  onClose,
  onRefund,
  onPayTutor,
  onPartialRefund,
}: {
  item: DisputeWithDetails;
  processing: boolean;
  onClose: () => void;
  onRefund: () => void;
  onPayTutor: () => void;
  onPartialRefund: () => void;
}) {
  const learner =
    item.learner?.full_name ||
    "Learner";

  const tutor =
    item.tutorUser?.full_name ||
    "Tutor";

  const isOpen =
    item.dispute.status ===
      "open" ||
    item.dispute.status ===
      "investigating";

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 px-4 py-8 backdrop-blur-sm">
      <div className="mx-auto max-w-4xl">
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#181815] shadow-2xl">
          <div className="border-b border-white/10 p-6 md:p-7">
            <div className="flex items-start justify-between gap-5">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#aaa398]">
                  Pemeriksaan dispute
                </p>

                <h2 className="mt-3 font-serif text-3xl">
                  {item.service?.title ||
                    "Booking"}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-[#aaa398] hover:bg-white/5 hover:text-[#eee8dc]"
              >
                Tutup
              </button>
            </div>
          </div>

          <div className="space-y-5 p-6 md:p-7">
            <div className="grid gap-4 md:grid-cols-2">
              <PersonBox
                label="Learner"
                name={learner}
                profile={item.learner}
              />

              <PersonBox
                label="Tutor"
                name={tutor}
                profile={item.tutorUser}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <InfoItem
                label="Booking"
                value={
                  item.booking?.id ||
                  "-"
                }
              />

              <InfoItem
                label="Status booking"
                value={
                  item.booking
                    ?.status ||
                  "-"
                }
              />

              <InfoItem
                label="Status dana"
                value={
                  item.booking
                    ?.payout_status ||
                  "-"
                }
              />
            </div>

            <div className="rounded-2xl border border-orange-400/20 bg-orange-400/[0.05] p-5">
              <p className="text-xs uppercase tracking-[0.15em] text-orange-200/60">
                Alasan laporan
              </p>

              <p className="mt-3 text-lg text-orange-100">
                {item.dispute.reason}
              </p>

              {item.dispute
                .description && (
                <div className="mt-5 border-t border-orange-200/10 pt-5">
                  <p className="text-xs text-[#6f6b63]">
                    Kronologi learner
                  </p>

                  <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#aaa398]">
                    {
                      item
                        .dispute
                        .description
                    }
                  </p>
                </div>
              )}
            </div>

            {item.booking && (
              <div className="rounded-2xl border border-white/10 bg-[#131311] p-5">
                <p className="text-xs uppercase tracking-[0.15em] text-[#6f6b63]">
                  Detail sesi
                </p>

                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <InfoItem
                    label="Jadwal"
                    value={`${formatDateTime(
                      item.booking
                        .scheduled_start_at,
                    )} – ${formatTime(
                      item.booking
                        .scheduled_end_at,
                    )}`}
                  />

                  <InfoItem
                    label="Metode"
                    value={
                      item.booking
                        .method
                    }
                  />

                  <InfoItem
                    label="Lokasi"
                    value={
                      item.booking
                        .location_name ||
                      "Online / tidak dicantumkan"
                    }
                  />
                </div>

                {item.booking
                  .notes && (
                  <div className="mt-4">
                    <p className="text-xs text-[#6f6b63]">
                      Catatan learner
                    </p>

                    <p className="mt-2 text-sm leading-6 text-[#aaa398]">
                      {
                        item.booking
                          .notes
                      }
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="rounded-2xl border border-white/10 bg-[#131311] p-5">
              <div className="flex items-end justify-between gap-5">
                <div>
                  <p className="text-xs uppercase tracking-[0.15em] text-[#6f6b63]">
                    Nilai transaksi
                  </p>

                  <p className="mt-2 font-serif text-3xl">
                    {formatRupiah(
                      item.booking
                        ?.total_amount,
                    )}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-xs text-[#6f6b63]">
                    Pendapatan tutor
                  </p>

                  <p className="mt-1 text-sm text-[#aaa398]">
                    {formatRupiah(
                      item.booking
                        ?.tutor_earning,
                    )}
                  </p>
                </div>
              </div>
            </div>

            {item.dispute
              .resolution && (
              <div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.05] p-5">
                <p className="text-xs uppercase tracking-[0.15em] text-emerald-200/60">
                  Keputusan
                </p>

                <p className="mt-2 text-lg text-emerald-100">
                  {resolutionLabel(
                    item.dispute
                      .resolution,
                  )}
                </p>

                {item.dispute
                  .refund_amount !==
                  null && (
                  <p className="mt-2 text-sm text-[#aaa398]">
                    Nominal refund:{" "}
                    {formatRupiah(
                      item.dispute
                        .refund_amount,
                    )}
                  </p>
                )}
              </div>
            )}

            {isOpen && (
              <div className="border-t border-white/10 pt-6">
                <p className="text-sm font-medium text-[#eee8dc]">
                  Keputusan admin
                </p>

                <p className="mt-2 text-sm leading-6 text-[#77736b]">
                  Pastikan kronologi dan status sesi
                  sudah diperiksa sebelum memilih
                  keputusan.
                </p>

                <div className="mt-5 grid gap-3 md:grid-cols-3">
                  <button
                    type="button"
                    onClick={
                      onRefund
                    }
                    disabled={
                      processing
                    }
                    className="rounded-2xl border border-red-400/20 bg-red-400/[0.04] p-5 text-left transition hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <p className="font-medium text-red-100">
                      Refund learner
                    </p>

                    <p className="mt-2 text-xs leading-5 text-red-100/50">
                      Tutor tidak menerima
                      payout dari booking ini.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={
                      onPartialRefund
                    }
                    disabled={
                      processing
                    }
                    className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.04] p-5 text-left transition hover:bg-amber-400/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <p className="font-medium text-amber-100">
                      Partial refund
                    </p>

                    <p className="mt-2 text-xs leading-5 text-amber-100/50">
                      Kembalikan sebagian dana
                      dan proses sisa payout.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={
                      onPayTutor
                    }
                    disabled={
                      processing
                    }
                    className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.04] p-5 text-left transition hover:bg-emerald-400/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <p className="font-medium text-emerald-100">
                      Bayar tutor
                    </p>

                    <p className="mt-2 text-xs leading-5 text-emerald-100/50">
                      Tutor dinyatakan berhak
                      menerima payout.
                    </p>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PersonBox({
  label,
  name,
  profile,
}: {
  label: string;
  name: string;
  profile: Profile | null;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#131311] p-5">
      <p className="text-xs uppercase tracking-[0.15em] text-[#6f6b63]">
        {label}
      </p>

      <p className="mt-3 font-serif text-2xl">
        {name}
      </p>

      {profile?.university && (
        <p className="mt-2 text-sm text-[#aaa398]">
          {profile.university}
        </p>
      )}

      {profile?.study_program && (
        <p className="mt-1 text-xs text-[#6f6b63]">
          {profile.study_program}
          {profile.semester
            ? ` · Semester ${profile.semester}`
            : ""}
        </p>
      )}
    </div>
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
    <div className="rounded-2xl border border-white/10 bg-[#181815] p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-[#6f6b63]">
        {label}
      </p>

      <p className="mt-2 break-words text-sm leading-6 text-[#aaa398]">
        {value}
      </p>
    </div>
  );
}